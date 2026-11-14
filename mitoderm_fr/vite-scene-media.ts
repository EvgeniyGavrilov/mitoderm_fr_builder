import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Plugin } from 'vite';

/** Copy component-owned media without importing a glob into the live editor.
 * Adding a video must not trigger a full page reload and lose unsaved edits.
 */
export function sceneMedia(): Plugin {
  let root = '';
  return {
    name: 'component-scene-media', apply: 'build',
    configResolved(config) { root = config.root; },
    async generateBundle() {
      const components = path.join(root, 'src/app/components');
      for (const component of await readdir(components, { withFileTypes: true })) {
        if (!component.isDirectory()) continue;
        for (const version of await readdir(path.join(components, component.name), { withFileTypes: true })) {
          if (!version.isDirectory() || !/^v[1-9]\d*$/.test(version.name)) continue;
          const directory = path.join(components, component.name, version.name, 'media');
          let files;
          try { files = await readdir(directory, { withFileTypes: true }); }
          catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue; throw error; }
          for (const file of files) if (file.isFile() && /^[a-zA-Z0-9-]+\.(mp4|webm)$/.test(file.name)) {
            this.emitFile({ type: 'asset', fileName: `scene-media/${component.name}/${version.name}/${file.name}`, source: await readFile(path.join(directory, file.name)) });
          }
        }
      }
    },
  };
}
