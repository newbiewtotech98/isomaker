// /c/<library>/<component>: a shared component. Serves the world itself (the app opens that component's preview)
// with the component's own title, text and image in the head, so the link unfurls properly in chats and feeds.
// One function rather than a page per component: there are over 1,700 and each page is the whole app.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), SITE = 'https://www.isomaker.club';
const read = f => readFileSync(join(root, f), 'utf8');
const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');   // same as compSlug in isomaker.html

export function page(lib, name){
  let html = read('isomaker.html');
  const c = JSON.parse(read('components.json')).find(c => c.lib === lib && slug(c.name) === name);
  const p = JSON.parse(read('places/manifest.json')).find(p => p.slug === lib);
  if(!c || !p) return { found:false, html };
  const meta = (attr, key, value) => { html = html.replace(new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`), (_, a, b) => a + esc(value) + b); };
  const title = `${c.name} by ${p.name}`, text = `${c.desc ? c.desc.replace(/([^.!?…])$/, '$1.') + ' ' : ''}See it live on Isomaker.`, img = `${SITE}/places/${lib}/card-og.jpg`;
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(title)} | Isomaker</title>`)
    .replace(/<link rel="canonical" href="[^"]*" \/>/, () => `<link rel="canonical" href="${SITE}/place/${lib}" />`);   // search engines get the library's page
  meta('name','description',text); meta('property','og:url',`${SITE}/c/${lib}/${name}`); meta('property','og:title',title); meta('property','og:description',text);
  meta('property','og:image',img); meta('property','og:image:alt',`${p.name} on Isomaker`); meta('name','twitter:title',title); meta('name','twitter:description',text); meta('name','twitter:image',img);
  return { found:true, html };
}

export default function handler(req, res){
  const { lib = '', name = '' } = req.query;
  const { found, html } = page(String(lib).toLowerCase(), String(name).toLowerCase());
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.setHeader('cache-control', `public, max-age=0, s-maxage=${found ? 86400 : 300}`);   // cached at the edge until the next deploy
  res.status(found ? 200 : 404).send(html);
}
