// Trusted build worker. Imported modules are parsed and bundled, never executed here.
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function buildPreview(input) {
  const require = createRequire(path.join(input.frontendDir, 'package.json'));
  const esbuild = require('esbuild');
  const root = await fs.realpath(input.sourceRoot);
  const allowed = new Set(input.files);
  const dependencies = new Set();
  const diagnostics = new Set(['Стенд использует системный шрифт; глобальные стили и провайдеры проекта автоматически не подключаются']);
  let bytes = 0;
  const cache = new Map();
  const hostImports = new Set(['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom/client']);
  function fail(message) { throw new Error(message); }
  function logical(name) {
    const value = path.posix.normalize(name);
    if (value.startsWith('../') || value === '..' || value.startsWith('/') || value.includes('\\') || value.includes(':')) fail('Путь выходит за пределы импорта');
    return value;
  }
  async function read(name) {
    if (!allowed.has(name)) fail('Файл отсутствует в каталоге: ' + name);
    if (cache.has(name)) return cache.get(name);
    const real = await fs.realpath(path.join(root, name));
    const relative = path.relative(root, real);
    if (relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative)) fail('Ссылка выходит за пределы импорта');
    const file = await fs.open(real, 'r');
    try {
      const stat = await file.stat();
      if (!stat.isFile() || stat.size > 8 * 1024 ** 2 || bytes + stat.size > 24 * 1024 ** 2) fail('Зависимости preview превышают лимит 24 MiB (8 MiB на файл)');
      const data = Buffer.alloc(stat.size + 1);
      let length = 0;
      while (length < data.length) { const result = await file.read(data, length, data.length - length, null); if (!result.bytesRead) break; length += result.bytesRead; }
      if (length > stat.size) fail('Файл изменился во время сборки');
      bytes += length; dependencies.add(name); const result = data.subarray(0, length); cache.set(name, result); return result;
    } finally { await file.close(); }
  }
  let project = path.posix.dirname(input.entry);
  while (project !== '.' && !allowed.has(project + '/package.json')) project = path.posix.dirname(project);
  const projectPath = (suffix) => logical(project === '.' ? suffix : project + '/' + suffix);
  function resolveLocal(name) {
    const clean = logical(name);
    const found = [clean, ...['.tsx', '.ts', '.jsx', '.js', '.json', '/index.tsx', '/index.ts', '/index.jsx', '/index.js'].map(ext => clean + ext)].find(candidate => allowed.has(candidate));
    if (!found) fail('Локальная зависимость не найдена: ' + clean);
    return found;
  }
  async function asset(name) {
    if (!/\.(png|jpe?g|webp|gif|avif|svg|ico)$/i.test(name)) fail('Ожидалось локальное изображение');
    const data = await read(name);
    const ext = path.extname(name).toLowerCase();
    const mime = ({'.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.ico':'image/x-icon'})[ext] || 'image/' + ext.slice(1);
    return 'data:' + mime + ';base64,' + data.toString('base64');
  }
  const props = {...input.props};
  if (input.imagePath) props.image = await asset(input.imagePath);
  else if (typeof props.image === 'string' && props.image.startsWith('/') && !props.image.startsWith('//')) props.image = await asset(projectPath('public' + props.image));
  else if (props.image) fail('Для image выберите изображение из импорта или путь /… из public');

  const imageAdapter = `import React from 'react';
export default function Image({src,fill,priority,quality,loader,unoptimized,placeholder,blurDataURL,onLoadingComplete,style,...props}) {
 const value=typeof src==='string'?src:src?.src;
 if(value && !value.startsWith('data:image/')) throw new Error('Изображение должно быть локальным ресурсом preview');
 return <img {...props} src={value} loading={priority?'eager':'lazy'} style={{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...style}} onLoad={onLoadingComplete} />;
}`;
  const entry = `import React from 'react';
import {createRoot} from 'react-dom/client';
import * as component from 'preview-component';
const notify=(state,message)=>parent.postMessage({type:'figma-preview',previewId:${JSON.stringify(input.previewId)},state,message},'*');
class Boundary extends React.Component {
 constructor(props){super(props);this.state={error:null};}
 static getDerivedStateFromError(error){return {error:String(error?.message||error)};}
 componentDidCatch(error){notify('error',String(error?.message||error).slice(0,2000));}
 render(){return this.state.error?<pre role="alert">{this.state.error}</pre>:this.props.children;}
}
const Candidate=component[${JSON.stringify(input.exportName || 'default')}];
function Stand(){React.useEffect(()=>notify('ready',''),[]);if(!Candidate)throw new Error('Указанный экспорт компонента не найден');return <Candidate {...${JSON.stringify(props)}}/>;}
addEventListener('error',event=>notify('error',String(event.message).slice(0,2000)));
addEventListener('unhandledrejection',event=>notify('error',String(event.reason?.message||event.reason).slice(0,2000)));
createRoot(document.getElementById('preview-root')).render(<Boundary><Stand/></Boundary>);
`;
  const result = await esbuild.build({
    stdin:{contents:entry,loader:'jsx',sourcefile:'preview-entry.jsx'},
    absWorkingDir: input.frontendDir, outfile:'preview.js', write:false, bundle:true, format:'iife', platform:'browser', target:'es2022',
    jsx:'automatic', tsconfigRaw:{compilerOptions:{jsx:'react-jsx'}}, define:{'process.env.NODE_ENV':'"production"'},
    logLevel:'silent', minify:true, metafile:true,
    plugins:[{name:'confined-preview',setup(build){
      build.onResolve({filter:/.*/}, args => {
        if (args.namespace === 'file') return; // Only trusted host React modules reach this namespace.
        if (args.path === 'preview-component' && args.importer === 'preview-entry.jsx') return {path:input.entry,namespace:'source'};
        if (hostImports.has(args.path)) return {path:require.resolve(args.path),namespace:'file'};
        if (args.path === 'next/image') { diagnostics.add('next/image показан через локальный img-адаптер без оптимизации Next.js'); return {path:'next-image',namespace:'adapter'}; }
        if (args.path.startsWith('.')) return {path:resolveLocal(path.posix.join(path.posix.dirname(args.importer),args.path)),namespace:'source'};
        if (args.path.startsWith('@/')) return {path:resolveLocal(projectPath('src/'+args.path.slice(2))),namespace:'source'};
        if (args.path.startsWith('figma:asset/')) return {path:resolveLocal(projectPath('src/assets/'+args.path.slice(12))),namespace:'source'};
        fail('Неподдержанная зависимость preview: '+args.path.slice(0,200));
      });
      build.onLoad({filter:/.*/,namespace:'adapter'},()=>({contents:imageAdapter,loader:'jsx'}));
      build.onLoad({filter:/.*/,namespace:'source'},async args=>{
        const ext=path.posix.extname(args.path).toLowerCase();const data=await read(args.path);
        if (/^\.(png|jpe?g|webp|gif|avif|svg|ico|woff2?)$/.test(ext)) return {contents:data,loader:'dataurl'};
        if (ext==='.css'||ext==='.scss') {
          const text=data.toString('utf8');
          // The initial adapter accepts CSS syntax, not Sass evaluation or imports from disk.
          if (ext==='.scss' && /\$[\w-]|#\{|@(use|forward|mixin|include|extend|function|if|for|each|while|return)\b|\b(lighten|darken|adjust-color|scale-color|change-color|map-get|map-merge|nth|unquote|str-insert)\s*\(|\/\//.test(text)) fail('Нужен Sass-компилятор: '+args.path);
          if (ext==='.scss') diagnostics.add('SCSS обработан как CSS-совместимый синтаксис; Sass-функции не поддерживаются');
          return {contents:text,loader:args.path.includes('.module.')?'local-css':'css'};
        }
        const loader={'.tsx':'tsx','.ts':'ts','.jsx':'jsx','.js':'js','.mjs':'js','.json':'json'}[ext];
        if (!loader) fail('Неподдержанный тип файла: '+args.path);
        return {contents:data,loader};
      });
    }}],
  });
  for (const warning of result.warnings) diagnostics.add(warning.text.slice(0,500));
  const js=result.outputFiles.find(file=>file.path.endsWith('.js'))?.text;
  const css=result.outputFiles.find(file=>file.path.endsWith('.css'))?.text || '';
  if (!js) fail('Сборка не создала preview');
  return {js,css,dependencies:[...dependencies].sort(),diagnostics:[...diagnostics]};
}

// The Go process supplies only validated options on stdin. No archive config is loaded.
if (process.argv[1] === '--worker') {
  try {
    let body=''; for await (const chunk of process.stdin) {body+=chunk;if(body.length>8*1024**2)throw new Error('Слишком большой запрос preview');}
    const result=await buildPreview(JSON.parse(body));process.stdout.write(JSON.stringify(result));
  } catch(error) {
    const message=error.errors?.map(item=>item.text).join('\n') || error.message || 'Ошибка сборки preview';
    process.stdout.write(JSON.stringify({error:message.slice(0,2000)}));process.exitCode=1;
  }
}
