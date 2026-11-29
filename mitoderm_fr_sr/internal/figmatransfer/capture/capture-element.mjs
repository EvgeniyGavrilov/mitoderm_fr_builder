// Serialized into the BrowserCapture worker: keep all helpers inside this function.
export async function captureElement(selector, options = {}) {
  const limits = { nodes: 2000, htmlBytes: 8 * 1024 ** 2, resourceBytes: 5 * 1024 ** 2,
    totalBytes: 20 * 1024 ** 2, resources: 100, resourceMs: 5000, captureMs: 30000,
    dimension: 4096, ...options };
  const started = performance.now();
  const checkTime = () => { if (performance.now() - started > limits.captureMs) throw new Error('CAPTURE_TIMEOUT'); };
  let matches;
  try { matches = document.querySelectorAll(selector); } catch { throw new Error('SELECTOR_INVALID'); }
  if (matches.length !== 1) throw new Error(matches.length ? 'SELECTOR_AMBIGUOUS' : 'SELECTOR_MISSING');
  const root = matches[0];
  const rect = root.getBoundingClientRect();
  if (!rect.width || !rect.height) throw new Error('ELEMENT_NOT_VISIBLE');
  if (Math.max(rect.width, rect.height, innerWidth, innerHeight) > limits.dimension) throw new Error('DIMENSION_LIMIT');
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ALL);
  let nodes = 1;
  while (walker.nextNode()) if (++nodes > limits.nodes) throw new Error('NODE_LIMIT');
  const diagnostics = [];
  const warn = (code, message) => {
    if (diagnostics.length < 100 && !diagnostics.some(d => d.code === code && d.message === message)) {
      diagnostics.push({ code, message, severity: 'warning' });
    }
  };
  const resources = new Map();
  let totalBytes = 0;
  // A failed asset becomes an explicit warning and an inert placeholder. No remote URLs survive.
  async function resource(raw, base = document.baseURI) {
    checkTime();
    let url;
    try { url = new URL(raw, base); } catch { warn('RESOURCE_URL', 'Invalid resource URL'); return ''; }
    if (!['http:', 'https:', 'data:', 'blob:'].includes(url.protocol)) {
      warn('RESOURCE_SCHEME', 'Unsupported resource scheme'); return '';
    }
    if (resources.has(url.href)) return resources.get(url.href);
    if (resources.size >= limits.resources) throw new Error('RESOURCE_COUNT_LIMIT');
    const work = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.min(limits.resourceMs, limits.captureMs - (performance.now() - started)));
      try {
        const response = await fetch(url, { signal: controller.signal, credentials: 'same-origin', referrerPolicy: 'no-referrer' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const type = response.headers.get('content-type')?.split(';')[0] || '';
        if (!/^(image\/(png|jpeg|webp|gif|avif|svg\+xml)|font\/(woff2?|ttf|otf)|application\/(font-woff|x-font-ttf|octet-stream))$/.test(type)) {
          throw new Error('Unsupported resource MIME');
        }
        const reader = response.body.getReader();
        const chunks = [];
        let bytes = 0;
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            bytes += value.byteLength;
            totalBytes += value.byteLength;
            if (bytes > limits.resourceBytes || totalBytes > limits.totalBytes) throw new Error('RESOURCE_BYTES_LIMIT');
            chunks.push(value);
            checkTime();
          }
        } finally { await reader.cancel(); }
        return await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('RESOURCE_READ'));
          reader.readAsDataURL(new Blob(chunks, { type }));
        });
      } catch (error) {
        if (error.message?.endsWith('_LIMIT') || error.message === 'CAPTURE_TIMEOUT') throw error;
        warn('RESOURCE_UNAVAILABLE', `${url.protocol === 'data:' ? 'data resource' : url.pathname}: ${error.message}`);
        return '';
      } finally { clearTimeout(timer); }
    })();
    resources.set(url.href, work);
    return work;
  }
  // Basic CSS url() grammar only; complex escaped URLs are a documented spike limitation.
  async function cssURLs(value, base) {
    const pattern = /url\(\s*(?:"([^"\n]*)"|'([^'\n]*)'|([^\s)]*))\s*\)/gi;
    let result = '', end = 0;
    for (const match of value.matchAll(pattern)) {
      const raw = match[1] ?? match[2] ?? match[3];
      const data = raw.startsWith('#') ? '' : await resource(raw, base);
      if (raw.startsWith('#')) warn('SVG_REFERENCE', 'Local SVG paint references are not supported in this spike');
      result += value.slice(end, match.index) + (data ? `url("${data}")` : 'none');
      end = match.index + match[0].length;
    }
    result += value.slice(end);
    return result;
  }
  const out = document.implementation.createHTMLDocument('Element snapshot');
  const families = new Set();
  const pseudoRules = [];
  let serial = 0;
  async function copyStyles(computed, target) {
    for (const property of computed) {
      if (property.startsWith('--')) continue; // Used variables are already resolved by getComputedStyle.
      target.setProperty(property, await cssURLs(computed.getPropertyValue(property)));
    }
    target.setProperty('animation', 'none', 'important');
    target.setProperty('transition', 'none', 'important');
    target.setProperty('caret-color', 'transparent');
  }
  const tags = new Set('a abbr article aside b blockquote br button caption code col colgroup dd del details div dl dt em fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr i img input label legend li main mark nav ol optgroup option p picture pre s section select small span strong sub summary sup table tbody td textarea tfoot th thead time tr u ul'.split(' '));
  const attrs = new Set('id title alt dir lang colspan rowspan span scope open start reversed type min max step placeholder multiple size rows cols wrap'.split(' '));
  async function copy(node) {
    checkTime();
    if (node.nodeType === Node.TEXT_NODE) return out.createTextNode(node.textContent);
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = node.localName;
    if (!tags.has(tag) || node.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
      warn('UNSUPPORTED_ELEMENT', tag); return null;
    }
    if (tag === 'input' && ['password', 'file', 'hidden'].includes(node.type)) {
      warn('PRIVATE_INPUT_OMITTED', node.type); return null;
    }
    const computed = getComputedStyle(node);
    if (computed.display === 'none') return null;
    if (node.shadowRoot) warn('SHADOW_DOM', tag);
    if (['fixed', 'sticky'].includes(computed.position) || computed.transform !== 'none') warn('POSITION_CONTEXT', tag);
    families.add(computed.fontFamily);
    const clone = out.createElement(tag);
    for (const attr of node.attributes) if (attrs.has(attr.name) || attr.name.startsWith('aria-')) clone.setAttribute(attr.name, attr.value);
    clone.setAttribute('data-capture-node', String(++serial));
    await copyStyles(computed, clone.style);
    if (node === root) {
      clone.style.setProperty('margin', '0');
      clone.style.setProperty('position', 'relative');
      clone.style.setProperty('inset', 'auto');
      clone.style.setProperty('float', 'none');
    }
    for (const pseudo of ['::before', '::after']) {
      const style = getComputedStyle(node, pseudo);
      if (!['none', 'normal'].includes(style.content) && style.display !== 'none') {
        const holder = out.createElement('span');
        await copyStyles(style, holder.style);
        families.add(style.fontFamily);
        pseudoRules.push(`[data-capture-node="${clone.dataset.captureNode}"]${pseudo}{${holder.style.cssText}}`);
      }
    }
    if (tag === 'img') {
      const src = await resource(node.currentSrc || node.src);
      if (src) clone.setAttribute('src', src);
      clone.setAttribute('loading', 'eager');
    }
    if (['input', 'textarea', 'select', 'button'].includes(tag)) clone.setAttribute('disabled', '');
    if (tag === 'input') {
      clone.setAttribute('value', node.value);
      if (node.checked) clone.setAttribute('checked', '');
    }
    if (tag === 'option') {
      clone.removeAttribute('selected');
      if (node.selected) clone.setAttribute('selected', '');
    }
    if (tag === 'textarea') clone.textContent = node.value;
    else for (const child of node.childNodes) { const copied = await copy(child); if (copied) clone.append(copied); }
    return clone;
  }
  const cloned = await copy(root);
  if (!cloned) throw new Error('ROOT_UNSUPPORTED');
  const fontRules = [];
  const normalize = name => name.replace(/["']/g, '').trim().toLowerCase();
  const used = new Set([...families].flatMap(f => f.split(',').map(normalize)));
  async function fonts(rules, base) {
    for (const rule of rules) {
      if (rule.type === CSSRule.FONT_FACE_RULE && used.has(normalize(rule.style.fontFamily))) {
        const declarations = [];
        for (const property of rule.style) declarations.push(`${property}:${await cssURLs(rule.style.getPropertyValue(property), base)}`);
        fontRules.push(`@font-face{${declarations.join(';')}}`);
      } else if (rule.cssRules) await fonts(rule.cssRules, base);
      else if (rule.type === CSSRule.IMPORT_RULE) warn('FONT_IMPORT', 'Imported font stylesheet not traversed');
    }
  }
  for (const sheet of document.styleSheets) {
    try { await fonts(sheet.cssRules, sheet.href || document.baseURI); }
    catch (error) {
      if (error.name !== 'SecurityError') throw error;
      warn('FONT_STYLESHEET_UNAVAILABLE', 'Cross-origin stylesheet cannot be inspected');
    }
  }
  let backdrop = '';
  for (let ancestor = root.parentElement; ancestor; ancestor = ancestor.parentElement) {
    const style = getComputedStyle(ancestor);
    if (style.backgroundImage !== 'none') warn('ANCESTOR_BACKGROUND', 'Ancestor background image is not reproduced');
    const value = style.backgroundColor;
    if (value === 'transparent' || value === 'rgba(0, 0, 0, 0)') continue;
    if (!backdrop) backdrop = value;
    const alpha = value.startsWith('rgba(') ? Number(value.match(/,\s*([\d.]+)\)$/)?.[1]) : 1;
    if (alpha === 1) { backdrop = value; break; }
  }
  const charset = out.createElement('meta');
  charset.setAttribute('charset', 'utf-8');
  out.head.prepend(charset);
  const policy = out.createElement('meta');
  policy.httpEquiv = 'Content-Security-Policy';
  policy.content = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'";
  out.head.prepend(policy);
  out.documentElement.style.backgroundColor = backdrop || 'rgb(255, 255, 255)';
  out.body.style.backgroundColor = backdrop || 'rgb(255, 255, 255)';
  const css = out.createElement('style');
  css.textContent = ['html,body{margin:0;padding:0;background:transparent}', ...fontRules, ...pseudoRules].join('\n').replaceAll('<', '\\3c ');
  out.head.append(css);
  out.body.append(cloned);
  const html = '<!doctype html>\n' + out.documentElement.outerHTML;
  if (new TextEncoder().encode(html).length > limits.htmlBytes) throw new Error('HTML_BYTES_LIMIT');
  checkTime();
  return { html, page: { url: location.href, selector, capturedAt: new Date().toISOString() },
    viewport: { width: innerWidth, height: innerHeight, deviceScaleFactor: devicePixelRatio },
    bounds: { x: rect.x + scrollX, y: rect.y + scrollY, width: rect.width, height: rect.height },
    diagnostics, stats: { nodes, resources: resources.size, resourceBytes: totalBytes } };
}
