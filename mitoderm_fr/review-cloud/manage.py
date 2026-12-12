#!/usr/bin/env python3
"""Deploy, retrieve translations or download a complete editable frontend from AWS."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import tarfile
import tempfile
import time
from infrastructure import template

ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / '.review-local'

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['deploy', 'pull', 'download', 'status'])
    parser.add_argument('--profile', default='app-dev')
    parser.add_argument('--region', default='eu-north-1')
    parser.add_argument('--stack', default='mitoderm-text-review')
    parser.add_argument('--output', type=Path, help='New directory for download')
    args = parser.parse_args()
    LOCAL.mkdir(exist_ok=True, mode=0o700)

    def aws(*command, capture=True, check=True):
        result = subprocess.run(['aws', '--profile', args.profile, '--region', args.region, '--no-cli-pager',
                                 *map(str, command)], text=True, capture_output=capture, check=False)
        if check and result.returncode:
            raise RuntimeError(result.stderr if capture else f'AWS failed: {command[0]} {command[1]}')
        return result

    def outputs():
        result = aws('cloudformation', 'describe-stacks', '--stack-name', args.stack, '--output', 'json')
        stack = json.loads(result.stdout)['Stacks'][0]
        return {entry['OutputKey']: entry['OutputValue'] for entry in stack['Outputs']}

    if args.command == 'deploy':
        dist = ROOT / 'dist-review'
        if not (dist / 'index.html').is_file():
            raise RuntimeError('Run npm run build:review first')
        aws('sts', 'get-caller-identity')
        token_path = LOCAL / f'{args.stack}.token'
        if token_path.exists():
            token = token_path.read_text().strip()
        else:
            # Refuse to silently replace the token of a previously deployed stack.
            existing = aws('cloudformation', 'describe-stacks', '--stack-name', args.stack, check=False)
            if existing.returncode == 0:
                raise RuntimeError(f'Stack exists but {token_path} is missing. Restore the local token before redeploying.')
            if 'does not exist' not in existing.stderr:
                raise RuntimeError(existing.stderr)
            token = secrets.token_urlsafe(32)
            token_path.write_text(token)
            token_path.chmod(0o600)
        template_path = LOCAL / 'cloudformation.json'
        template_path.write_text(json.dumps(template(), indent=2))
        print('Deploying AWS infrastructure…', flush=True)
        aws('cloudformation', 'deploy', '--stack-name', args.stack, '--template-file', template_path,
            '--capabilities', 'CAPABILITY_IAM', '--parameter-overrides',
            'TokenHash=' + hashlib.sha256(token.encode()).hexdigest(), '--no-fail-on-empty-changeset', capture=False)
        state = outputs()
        (LOCAL / 'deployment.json').write_text(json.dumps(state, indent=2))
        (dist / 'review-config.json').write_text(json.dumps({'api': state['ApiUrl']}))
        bucket = state['Bucket']
        seed = ROOT / 'public/translation-overrides.json'
        if not seed.is_file():
            seed = LOCAL / 'empty-translations.json'
            seed.write_text(json.dumps({'format': 1, 'entries': {}}))
        seeded = aws('s3api', 'put-object', '--bucket', bucket, '--key', 'private/translations.json',
                     '--body', seed, '--content-type', 'application/json', '--if-none-match', '*', check=False)
        if seeded.returncode and 'PreconditionFailed' not in seeded.stderr:
            raise RuntimeError(seeded.stderr)
        print('Uploading review site…', flush=True)
        # Deliberately keep previous hashed assets so open tabs continue to work.
        aws('s3', 'sync', dist, f's3://{bucket}/site/', '--exclude', 'translation-overrides.json', '--cache-control',
            'max-age=60', '--only-show-errors', capture=False)
        print('Archiving editable source (without credentials, runtime or dependencies)…', flush=True)
        archive = LOCAL / 'source.tar.gz'
        directories = {'src', 'templates', 'integration', 'guidelines', 'review-cloud', 'public'}
        files = {'package.json', 'package-lock.json', 'pnpm-workspace.yaml', 'index.html', 'tsconfig.json',
                 'vite.config.ts', 'vite-env.d.ts', 'vite-scene-media.ts', 'vitest.config.ts',
                 'vitest.integration.config.ts', 'postcss.config.mjs', 'default_shadcn_theme.css',
                 'README.md', 'AGENTS.md', 'ATTRIBUTIONS.md', '.gitignore'}
        with tarfile.open(archive, 'w:gz', compresslevel=1) as bundle:
            for base, dirs, names in os.walk(ROOT):
                relative = Path(base).relative_to(ROOT)
                dirs[:] = sorted(d for d in dirs if not d.startswith('.') and d not in ('node_modules', '__pycache__')
                                 and not (Path(base) / d).is_symlink() and (relative != Path('.') or d in directories))
                for name in sorted(names):
                    path = Path(base) / name
                    if path.is_symlink() or name.startswith('.env') or name.endswith(('.pem', '.key', '.pyc')):
                        continue
                    if relative == Path('.') and name not in files:
                        continue
                    bundle.add(path, arcname=str(path.relative_to(ROOT)), recursive=False)
        aws('s3', 'cp', archive, f's3://{bucket}/private/source.tar.gz', '--only-show-errors', capture=False)
        invalidation = json.loads(aws('cloudfront', 'create-invalidation', '--distribution-id', state['Distribution'],
                                    '--paths', '/*', '--output', 'json').stdout)['Invalidation']['Id']
        aws('cloudfront', 'wait', 'invalidation-completed', '--distribution-id', state['Distribution'], '--id', invalidation)
        link_path = LOCAL / 'editor-link.txt'
        link_path.write_text(state['SiteUrl'] + '/#review=' + token + '\n')
        link_path.chmod(0o600)
        print(f"Published: {state['SiteUrl']}\nEditor link: {link_path}", flush=True)
        return

    state = outputs()
    if args.command == 'status':
        print(json.dumps(state, indent=2))
        return
    if args.command == 'download':
        if args.output is None:
            parser.error('download requires --output pointing to a new directory')
        destination = args.output.expanduser().resolve()
        if destination.exists():
            raise RuntimeError('Download destination already exists; choose a new directory')
    else:
        destination = ROOT
    with tempfile.TemporaryDirectory() as temporary:
        temporary = Path(temporary)
        translations = temporary / 'translation-overrides.json'
        aws('s3', 'cp', f"s3://{state['Bucket']}/private/translations.json", translations, '--only-show-errors')
        document = json.loads(translations.read_text())
        if document.get('format') != 1 or not isinstance(document.get('entries'), dict):
            raise RuntimeError('Invalid translations; local files were not changed')
        if args.command == 'download':
            archive = temporary / 'source.tar.gz'
            aws('s3', 'cp', f"s3://{state['Bucket']}/private/source.tar.gz", archive, '--only-show-errors', capture=False)
            destination.mkdir(parents=True)
            with tarfile.open(archive, 'r:gz') as bundle:
                # Compatible with macOS Python 3.9. Never extract links or paths
                # outside the newly-created destination.
                for member in bundle:
                    target = (destination / member.name).resolve()
                    if destination not in target.parents or not member.isfile():
                        raise RuntimeError('Unsafe member in source archive')
                    target.parent.mkdir(parents=True, exist_ok=True)
                    with bundle.extractfile(member) as source, target.open('wb') as output:
                        shutil.copyfileobj(source, output)
        target = destination / 'public/translation-overrides.json'
        target.parent.mkdir(exist_ok=True)
        if target.exists():
            backup = LOCAL / f'translations-before-pull-{time.time_ns()}.json'
            backup.write_bytes(target.read_bytes())
            print(f'Previous local translations: {backup}')
        pending = target.with_suffix('.json.tmp')
        pending.write_text(json.dumps(document, ensure_ascii=False, indent=2) + '\n')
        pending.replace(target)
        print(f'Saved: {target}')
        if args.command == 'download':
            print(f'Continue: cd {destination} && npm ci && npm run dev')

if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, subprocess.SubprocessError) as error:
        raise SystemExit(str(error))
