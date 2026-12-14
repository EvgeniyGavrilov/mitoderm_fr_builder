#!/usr/bin/env python3
"""Provision and export the full, persistent AWS development workspace."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import secrets
import shlex
import shutil
import subprocess
import tarfile
import tempfile
import time
from infrastructure import template

ROOT = Path(__file__).resolve().parents[2]
LOCAL = ROOT / '.cloud-local'

def private_json(path, value):
    path.write_text(json.dumps(value, indent=2))
    path.chmod(0o600)

def smtp_environment(required=False):
    path = LOCAL / 'mitocard-smtp.env'
    if not path.exists():
        if required:
            raise RuntimeError('Create .cloud-local/mitocard-smtp.env first; see cloud/workspace/README.md')
        return ''
    allowed = {'MITOCARD_SMTP_HOST', 'MITOCARD_SMTP_PORT', 'MITOCARD_SMTP_USERNAME', 'MITOCARD_SMTP_PASSWORD', 'MITOCARD_FORM_RECIPIENT'}
    values = {}
    for raw in path.read_text().splitlines():
        line = raw.strip()
        if not line or line.startswith('#'):
            continue
        if '=' not in line:
            raise RuntimeError('Invalid line in mitocard-smtp.env')
        key, value = map(str.strip, line.split('=', 1))
        if key not in allowed or key in values or '\x00' in value:
            raise RuntimeError('Invalid MitoCard SMTP setting: ' + key)
        values[key] = value
    missing = [key for key in ('MITOCARD_SMTP_USERNAME', 'MITOCARD_SMTP_PASSWORD', 'MITOCARD_FORM_RECIPIENT') if not values.get(key)]
    if missing:
        raise RuntimeError('Missing MitoCard SMTP settings: ' + ', '.join(missing))
    return ''.join(key + '=' + values[key] + '\n' for key in sorted(values))

def extract(archive, destination):
    if destination.exists():
        raise RuntimeError('Choose a new download directory; existing files are never replaced')
    destination.mkdir(parents=True)
    with tarfile.open(archive, 'r:gz') as bundle:
        for member in bundle:
            target = (destination / member.name).resolve()
            if target == destination and member.isdir():
                continue
            if destination not in target.parents:
                raise RuntimeError('Unsafe archive path')
            if member.isdir():
                target.mkdir(parents=True, exist_ok=True)
            elif member.isfile():
                target.parent.mkdir(parents=True, exist_ok=True)
                with bundle.extractfile(member) as source, target.open('wb') as output:
                    shutil.copyfileobj(source, output)
                target.chmod(member.mode & 0o777)
            elif member.issym():
                linked = (target.parent / member.linkname).resolve()
                if destination not in linked.parents:
                    raise RuntimeError('Unsafe archive symlink')
                target.parent.mkdir(parents=True, exist_ok=True)
                target.symlink_to(member.linkname)
            else:
                raise RuntimeError('Unsupported archive member')

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['provision', 'status', 'download', 'restart', 'stop', 'start', 'configure-email'])
    parser.add_argument('--profile', default='app-dev')
    parser.add_argument('--region', default='eu-north-1')
    parser.add_argument('--stack', default='mitoderm-workspace')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    LOCAL.mkdir(mode=0o700, exist_ok=True)

    def aws(*command, check=True, capture=True):
        result = subprocess.run(['aws', '--profile', args.profile, '--region', args.region, '--no-cli-pager', *map(str,command)],
                                text=True, capture_output=capture)
        if check and result.returncode:
            raise RuntimeError(result.stderr if capture else f'AWS command failed: {command[:2]}')
        return result

    def data(*command):
        return json.loads(aws(*command, '--output', 'json').stdout)

    def outputs():
        stack = data('cloudformation', 'describe-stacks', '--stack-name', args.stack)['Stacks'][0]
        if stack['StackStatus'] not in ('CREATE_COMPLETE', 'UPDATE_COMPLETE'):
            raise RuntimeError('Stack is not ready: ' + stack['StackStatus'])
        return {entry['OutputKey']: entry['OutputValue'] for entry in stack['Outputs']}

    def remote(state, commands, wait=True):
        parameters = LOCAL / 'ssm-parameters.json'
        private_json(parameters, {'commands': commands, 'executionTimeout': ['3600']})
        command = data('ssm', 'send-command', '--instance-ids', state['Instance'], '--document-name', 'AWS-RunShellScript',
                       '--parameters', 'file://' + str(parameters), '--timeout-seconds', '3600')['Command']['CommandId']
        print('SSM command:', command, flush=True)
        (LOCAL / 'last-command.txt').write_text(command)
        if not wait:
            return
        seen = ''
        deadline = time.monotonic() + 3600
        while time.monotonic() < deadline:
            result = aws('ssm', 'get-command-invocation', '--command-id', command, '--instance-id', state['Instance'], '--output', 'json', check=False)
            if result.returncode:
                if 'InvocationDoesNotExist' not in result.stderr:
                    raise RuntimeError(result.stderr)
                time.sleep(5)
                continue
            value = json.loads(result.stdout)
            status = value['Status']
            if status != seen:
                print('Remote:', status, flush=True); seen = status
            if status not in ('Pending', 'InProgress', 'Delayed'):
                print(value.get('StandardOutputContent', '')[-5000:], flush=True)
                if status != 'Success':
                    raise RuntimeError(value.get('StandardErrorContent', '')[-5000:] or status)
                return
            time.sleep(10)
        raise RuntimeError('Remote command timed out; inspect the SSM command before retrying')

    if args.command == 'provision':
        aws('sts', 'get-caller-identity')
        existing = aws('cloudformation', 'describe-stacks', '--stack-name', args.stack, check=False)
        credentials_file = LOCAL / 'access.json'
        if existing.returncode == 0 and not credentials_file.exists():
            raise RuntimeError('Existing workspace: restore .cloud-local/access.json first; credentials will not be rotated automatically')
        if existing.returncode and 'does not exist' not in existing.stderr:
            raise RuntimeError(existing.stderr)
        if credentials_file.exists():
            credentials = json.loads(credentials_file.read_text())
        else:
            credentials = {'access': secrets.token_urlsafe(32), 'origin': secrets.token_urlsafe(32)}
            private_json(credentials_file, credentials)
        if existing.returncode:
            subnets = data('ec2', 'describe-subnets', '--filters', 'Name=default-for-az,Values=true')['Subnets']
            if not subnets:
                raise RuntimeError('No default public subnet is available')
            subnet = sorted(subnets, key=lambda item: item['AvailabilityZone'])[0]
            prefix = data('ec2', 'describe-managed-prefix-lists', '--filters', 'Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing')['PrefixLists'][0]['PrefixListId']
            template_file = LOCAL / 'template.json'
            private_json(template_file, template())
            parameters_file = LOCAL / 'parameters.json'
            private_json(parameters_file, [{'ParameterKey': key, 'ParameterValue': value} for key,value in {
                'VpcId': subnet['VpcId'], 'SubnetId': subnet['SubnetId'], 'AvailabilityZone': subnet['AvailabilityZone'],
                'CloudFrontPrefixList': prefix, 'OriginSecret': credentials['origin']}.items()])
            aws('cloudformation', 'create-stack', '--stack-name', args.stack, '--template-body', 'file://' + str(template_file),
                '--parameters', 'file://' + str(parameters_file), '--capabilities', 'CAPABILITY_IAM')
            print('Creating EC2, persistent disk, private backups and HTTPS endpoint…', flush=True)
            aws('cloudformation', 'wait', 'stack-create-complete', '--stack-name', args.stack, capture=False)
        state = outputs()
        private_json(LOCAL / 'deployment.json', state)
        (LOCAL / 'workspace-link.txt').write_text(state['SiteUrl'] + '/#access=' + credentials['access'] + '\n')
        (LOCAL / 'workspace-link.txt').chmod(0o600)

        # Capture only source files, including new work; never upload workstation credentials.
        paths = subprocess.check_output(['git', 'ls-files', '--cached', '--others', '--exclude-standard', '-z'], cwd=ROOT).decode().split('\0')
        excluded = {'.git', '.codex', '.aws', '.agents', '.cloud-local', '.review-local', 'node_modules', 'agent-data', '__pycache__', '.agent-context'}
        merged = None
        review_state_path = ROOT / 'mitoderm_fr/.review-local/deployment.json'
        if review_state_path.exists():
            review_state = json.loads(review_state_path.read_text())
            reviewed = LOCAL / 'review-translations.json'
            aws('s3', 'cp', 's3://' + review_state['Bucket'] + '/private/translations.json', reviewed, '--only-show-errors')
            remote_document = json.loads(reviewed.read_text())
            local_path = ROOT / 'mitoderm_fr/public/translation-overrides.json'
            local_document = json.loads(local_path.read_text()) if local_path.exists() else {'format': 1, 'entries': {}}
            conflicts = [key for key, patch in remote_document['entries'].items() if key in local_document['entries'] and
                         any(lang in local_document['entries'][key] and local_document['entries'][key][lang] != text for lang,text in patch.items())]
            if conflicts:
                raise RuntimeError('Local and AWS translations conflict; both originals retained. Resolve .cloud-local/review-translations.json before initial migration.')
            merged = local_document
            for key, patch in remote_document['entries'].items():
                merged['entries'][key] = {**merged['entries'].get(key, {}), **patch}
        archive = LOCAL / 'source.tar.gz'
        with tarfile.open(archive, 'w:gz', compresslevel=1) as bundle:
            for name in sorted(set(paths)):
                if not name: continue
                relative = Path(name)
                path = ROOT / relative
                if any(part in excluded for part in relative.parts) or relative.name.startswith('.env') or relative.suffix in ('.pem', '.key', '.pyc'):
                    continue
                if not path.is_file() or path.is_symlink(): continue
                if name == 'mitoderm_fr/public/translation-overrides.json' and merged is not None: continue
                bundle.add(path, arcname=name, recursive=False)
            if merged is not None:
                body = (json.dumps(merged, ensure_ascii=False, indent=2) + '\n').encode()
                entry = tarfile.TarInfo('mitoderm_fr/public/translation-overrides.json'); entry.size = len(body); entry.mode = 0o644
                bundle.addfile(entry, io.BytesIO(body))
        environment = LOCAL / 'runtime.env'
        environment.write_text('WORKSPACE_PUBLIC_ORIGIN=' + state['SiteUrl'] + '\nWORKSPACE_ACCESS_HASH=' + hashlib.sha256(credentials['access'].encode()).hexdigest()
            + '\nWORKSPACE_ORIGIN_HASH=' + hashlib.sha256(credentials['origin'].encode()).hexdigest() + '\n' + smtp_environment())
        environment.chmod(0o600)
        for source, key in [(archive, 'source.tar.gz'), (environment, 'runtime.env'), (ROOT / 'cloud/workspace/install.sh', 'install.sh')]:
            aws('s3', 'cp', source, 's3://' + state['Bucket'] + '/provision/' + key, '--only-show-errors', capture=False)
        print('Waiting for AWS Systems Manager…', flush=True)
        deadline = time.monotonic() + 600
        while time.monotonic() < deadline:
            instances = data('ssm', 'describe-instance-information', '--filters', 'Key=InstanceIds,Values=' + state['Instance'])['InstanceInformationList']
            if instances and instances[0]['PingStatus'] == 'Online': break
            time.sleep(10)
        else: raise RuntimeError('Instance is not online in SSM; inspect EC2/cloud-init')
        bucket, region, volume = map(shlex.quote, [state['Bucket'], args.region, state['Volume']])
        remote(state, [f'aws s3 cp s3://{bucket}/provision/install.sh /tmp/mitoderm-install.sh --region {region} --only-show-errors',
                       f'bash /tmp/mitoderm-install.sh {bucket} {volume} {region}'])
        print('Workspace URL:', state['SiteUrl'])
        print('Private access link:', LOCAL / 'workspace-link.txt')
        print('Use status to verify application startup.')
        return

    state = outputs()
    if args.command == 'configure-email':
        smtp_environment(required=True)
        source = LOCAL / 'mitocard-smtp.env'
        aws('s3', 'cp', source, 's3://' + state['Bucket'] + '/provision/mitocard-smtp.env', '--only-show-errors', capture=False)
        merge = """from pathlib import Path
runtime = Path('/srv/mitoderm/runtime/runtime.env')
extra = Path('/srv/mitoderm/runtime/mitocard-smtp.env')
lines = [line for line in runtime.read_text().splitlines() if not line.startswith('MITOCARD_')]
lines += [line for line in extra.read_text().splitlines() if line.strip() and not line.lstrip().startswith('#')]
runtime.write_text('\\n'.join(lines) + '\\n')
runtime.chmod(0o600)
"""
        bucket, region = map(shlex.quote, [state['Bucket'], args.region])
        remote(state, [f'aws s3 cp s3://{bucket}/provision/mitocard-smtp.env /srv/mitoderm/runtime/mitocard-smtp.env --region {region} --only-show-errors',
                       'chmod 600 /srv/mitoderm/runtime/mitocard-smtp.env /srv/mitoderm/runtime/runtime.env',
                       'python3 -c ' + shlex.quote(merge), 'systemctl restart mitoderm-workspace'])
        print('MitoCard email settings installed; the workspace is restarting.')
        return
    if args.command in ('stop', 'start'):
        aws('ec2', args.command + '-instances', '--instance-ids', state['Instance'], capture=False)
    elif args.command == 'restart':
        remote(state, ['systemctl restart mitoderm-workspace'])
    elif args.command == 'status':
        print(json.dumps(state, indent=2))
        remote(state, ['systemctl is-active mitoderm-workspace; docker ps --format "{{.Names}} {{.Status}}"; docker logs --tail 35 mitoderm-workspace 2>&1'])
    elif args.command == 'download':
        if args.output is None: parser.error('download requires --output pointing to a new directory')
        destination = args.output.expanduser().resolve()
        if destination.exists(): raise RuntimeError('Download destination exists; choose a new directory')
        remote(state, [f'WORKSPACE_BUCKET={shlex.quote(state["Bucket"])} AWS_DEFAULT_REGION={shlex.quote(args.region)} /usr/local/bin/mitoderm-snapshot'])
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory) / 'workspace.tar.gz'
            aws('s3', 'cp', 's3://' + state['Bucket'] + '/exports/latest.tar.gz', archive, '--only-show-errors', capture=False)
            extract(archive, destination)
        print('Downloaded complete source workspace:', destination)

if __name__ == '__main__':
    try: main()
    except (RuntimeError, subprocess.SubprocessError) as error: raise SystemExit(str(error))
