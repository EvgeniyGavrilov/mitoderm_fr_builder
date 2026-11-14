import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { sceneMedia } from '../../vite-scene-media';

it('includes component-owned video assets in the production build with a portable relative path', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'scene-media-'));
  try {
    const dir = path.join(root, 'src/app/components/Renamed/v2/media'); await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'abcdef.mp4'), 'video'); await writeFile(path.join(dir, 'draft.tmp'), 'partial upload');
    const plugin = sceneMedia(), emitFile = vi.fn();
    (plugin.configResolved as Function)({ root }); await (plugin.generateBundle as Function).call({ emitFile });
    expect(emitFile).toHaveBeenCalledOnce(); expect(emitFile.mock.calls[0][0]).toMatchObject({ type: 'asset', fileName: 'scene-media/Renamed/v2/abcdef.mp4' });
  } finally { await rm(root, { recursive: true, force: true }); }
});
