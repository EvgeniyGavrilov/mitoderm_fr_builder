import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPreview } from './worker.mjs';
const frontendDir=fileURLToPath(new URL('../../../../mitoderm_fr/',import.meta.url));
const fixture=fileURLToPath(new URL('../testdata/next-project/',import.meta.url));
async function input(sourceRoot,entry,props={}) {
 const files=(await fs.readdir(sourceRoot,{recursive:true,withFileTypes:true})).filter(e=>!e.isDirectory()).map(e=>path.relative(sourceRoot,path.join(e.parentPath,e.name)));
 return {frontendDir,sourceRoot,files,entry,props,previewId:'p_test',exportName:'default'};
}
test('builds real ProductMedia with CSS modules, local image and a minimal dependency closure',async()=>{
 const options=await input(fixture,'src/components/Product/ProductMedia.tsx',{accent:'teal',alt:'Product'});
 options.imagePath='public/favicon/favicon-16x16.png';
 const result=await buildPreview(options);
 assert.ok(result.js.includes('data:image/png;base64,'));assert.ok(result.css.includes('color-mix'));
 assert.deepEqual(result.dependencies,['public/favicon/favicon-16x16.png','src/components/Product/ProductMedia.module.scss','src/components/Product/ProductMedia.tsx']);
 assert.ok(result.diagnostics.some(message=>message.includes('next/image')));assert.ok(result.diagnostics.some(message=>message.includes('SCSS')));
});
test('resolves shared imports and assets without executing imported JavaScript or config',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'preview-worker-'));
 try {
  await fs.mkdir(path.join(dir,'src'));
  await fs.writeFile(path.join(dir,'package.json'),JSON.stringify({scripts:{postinstall:'DO_NOT_EXECUTE'}}));
  await fs.writeFile(path.join(dir,'vite.config.ts'),`throw new Error('CONFIG WAS EXECUTED')`);
  await fs.writeFile(path.join(dir,'tsconfig.json'),'{ malformed archive config');
  await fs.writeFile(path.join(dir,'src/Card.tsx'),`import {label} from '@/shared'; import './style.css'; globalThis.__importExecuted=true; export default ()=> <div>{label}</div>`);
  await fs.writeFile(path.join(dir,'src/shared.ts'),'export const label="Shared title"');
  await fs.writeFile(path.join(dir,'src/style.css'),'.card { color: red }');
  const result=await buildPreview(await input(dir,'src/Card.tsx'));
  assert.equal(globalThis.__importExecuted,undefined);assert.ok(result.js.includes('Shared title'));
  assert.deepEqual(result.dependencies,['src/Card.tsx','src/shared.ts','src/style.css']);
 } finally {await fs.rm(dir,{recursive:true,force:true});}
});
test('rejects Sass evaluation, unsupported packages, remote assets and symlink escapes',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'preview-reject-'));
 const outside=await fs.mkdtemp(path.join(os.tmpdir(),'preview-outside-'));
 try {
  await fs.writeFile(path.join(outside,'private.ts'),'export default "PRIVATE"');
  await fs.symlink(path.join(outside,'private.ts'),path.join(dir,'secret.ts'));
  for(const [source,extra,pattern] of [
   [`import styles from './style.scss'; export default ()=> <div className={styles.card}/>`,true,/Sass/],
   [`import x from 'next/navigation'; export default ()=>x`,false,/Неподдержанная зависимость/],
   [`import x from './secret'; export default ()=>x`,false,/Ссылка выходит/],
   [`import x from '../outside'; export default ()=>x`,false,/Путь выходит/],
  ]) {
   await fs.writeFile(path.join(dir,'Card.tsx'),source);
   if(extra)await fs.writeFile(path.join(dir,'style.scss'),'$color:red;.card{color:$color}');
   await assert.rejects(buildPreview(await input(dir,'Card.tsx')),pattern);
  }
  await fs.writeFile(path.join(dir,'Card.tsx'),'export default ()=>null');
  await assert.rejects(buildPreview(await input(dir,'Card.tsx',{image:'https://example.com/image.png'})),/изображение из импорта/);
 } finally {await fs.rm(dir,{recursive:true,force:true});await fs.rm(outside,{recursive:true,force:true});}
});
