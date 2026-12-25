// Rebuilds components.json, the component search index, from the libraries' own public listings.
// Usage: npm run components   (then review the diff and commit it; deploys never fetch anything)
// To add a library: give it a place in places.json, then an entry here keyed by its slug.
//   url + sections   an llms.txt: "- [Name](link): description" lines under the ## headings that match
//   pages + registry a sitemap whose addresses match, described by the library's shadcn registry
//   only             keep links that match     link / name   tidy a link or a name
// How each library is previewed lives in isomaker.html (PREVIEW).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../components.json', import.meta.url));
const noMd = u => u.replace(/\.md$/, '');
const SMALL = /^(ai|ui|3d|otp|css|svg|qr|crt|vhs|cta|faq|kpi|ios|pdf|url|id|ascii|ar|vr|gpu)$/i;
const title = s => s.split('-').map((w, i) => SMALL.test(w) ? w.toUpperCase() : i ? w : w[0].toUpperCase() + w.slice(1)).join(' ');
const SOURCES = {
  'react-bits':      { url:'https://reactbits.dev/llms.txt', sections:/^(Text Animations|Animations|Components|Micro|Backgrounds)$/ },
  'bencho':          { url:'https://bencho.dev/llms.txt', sections:/^Blocks$/ },
  'libraries-dev':   { url:'https://libraries.dev/llms.txt', sections:/^(Libraries|Models)$/,
    name:n => n.replace(/ \((?!beta)[^)]*\)$/, ''), link:(u, d) => d.match(/(?:Playground|Page): (https:\S+)/)?.[1] || u },
  'transitions-dev': { url:'https://transitions.dev/llms.txt', sections:/^(Free|Pro) transitions/, link:u => u.replace(/\.md$/, '/') },
  'magic-ui':        { url:'https://magicui.design/llms.txt', sections:/^Components$/ },
  'aceternity-ui':   { url:'https://ui.aceternity.com/llms.txt', sections:/^(?!Pro |Getting|AI|Overview)/, only:/\/components\/(?!install-|add-utilities|cli)[^/]+$/ },
  'fancy-components':{ url:'https://fancycomponents.dev/llms.txt', sections:/^Components$/, only:/\/docs\/components\//, link:noMd },
  'cult-ui':         { url:'https://www.cult-ui.com/llms.txt', sections:/^Components$/, link:noMd },
  'kokonut-ui':      { url:'https://kokonutui.com/llms.txt', sections:/^(AI|Backgrounds|Cards|Navigation|Inputs|Media|Feedback|Texts|Buttons)$/, link:noMd, pro:d => /Part of Kokonut UI Pro/.test(d) },
  'animata':         { url:'https://animata.design/llms.txt', sections:/^(?!Guides)/, only:/\/docs\/[^/]+\/[^/]+$/, link:noMd },
  'eldora-ui':       { url:'https://eldoraui.site/llms.txt', sections:/^Components$/, link:u => u.replace('//eldoraui', '//www.eldoraui'), name:n => /[A-Z ]/.test(n) ? n : title(n) },
  'animate-ui':      { url:'https://animate-ui.com/llms.txt', sections:/./, only:/\/docs\/(backgrounds\/|components\/|primitives\/animate-ui\/)[^/]+/ },
  'smoothui':        { url:'https://smoothui.dev/llms.txt', sections:/^Components/, line:/^- ([a-z0-9-]+): (.*?)(?: \[[\w-]+\])? \(\w+\) — install/, base:'https://smoothui.dev/docs/components/' },
  '8bitcn':          { pages:['https://www.8bitcn.com/sitemap.xml', /\/docs\/components\/([a-z0-9-]+)$/], registry:'https://www.8bitcn.com/r/registry.json' },
  'prompt-kit':      { pages:['https://www.prompt-kit.com/sitemap.xml', /\/docs\/([a-z0-9-]+)$/], registry:'https://www.prompt-kit.com/c/registry.json' },
  'motion-primitives':{ pages:['https://motion-primitives.com/c/registry.json', null], base:'https://motion-primitives.com/docs/', registry:'https://motion-primitives.com/c/registry.json' },
};
const get = async u => { const r = await fetch(u, { signal:AbortSignal.timeout(20_000) }); if(!r.ok) throw new Error(`HTTP ${r.status} from ${u}`); return r; };
const clip = (s, n = 130) => { s = s.trim(); const first = s.match(/^.{30,}?[.!?](?= |$)/)?.[0] || s; if(first.length <= n) return first;
  const c = first.slice(0, n - 1); return c.slice(0, c.lastIndexOf(' ')).replace(/[,;:\s—-]+$/, '') + '…'; };

async function fromRegistry(src){
  const items = new Map((await (await get(src.registry)).json()).items.map(i => [i.name, i]));
  const [from, re] = src.pages;
  const found = re ? [...(await (await get(from)).text()).matchAll(/<loc>\s*([^<\s]+)/g)].map(m => [m[1], m[1].match(re)?.[1]]).filter(x => x[1]) : [...items.keys()].map(n => [src.base + n, n]);
  return found.filter(([, n]) => items.get(n)?.description).map(([url, n]) => ({ name:title(n), desc:items.get(n).description, url }));
}
async function fromListing(src){
  let section = ''; const out = [], base = new URL(src.url).origin;
  for(const line of (await (await get(src.url)).text()).split('\n')){
    const h = line.match(/^##? (.+)/); if(h){ section = h[1].trim(); continue; }
    if(!src.sections.test(section)) continue;
    if(src.line){ const m = line.match(src.line); if(m) out.push({ name:title(m[1]), desc:m[2], url:src.base + m[1] }); continue; }
    // - [Name](url) (optional longer title): description
    const m = line.match(/^\s*- \[([^\]]+)\]\(([^)\s]+)\)(?: \((.*?)\)(?=:))?:\s*(.*)$/); if(!m) continue;
    const url = new URL(m[2], base).href; if(src.only && !src.only.test(noMd(url))) continue;
    out.push({ name:src.name ? src.name(m[1]) : m[1], desc:m[4], url:src.link ? src.link(url, m[4]) : url, alt:m[3], pro:/^Pro /.test(section) || src.pro?.(m[4]) });
  }
  return out;
}
async function read(slug, src){
  const out = new Map();
  for(const c of await (src.pages ? fromRegistry(src) : fromListing(src))){
    if(new URL(c.url).protocol !== 'https:' || !c.desc) continue;
    const o = { lib:slug, name:c.name, desc:clip(c.desc.replace(/ CLI: `[^`]*`\.?$/, '').replace(/ (Playground|Page): https:\S+$/, '')), url:c.url };
    if(c.alt) o.alt = c.alt; if(c.pro) o.pro = true; if(!out.has(c.url)) out.set(c.url, o);
  }
  return [...out.values()];
}
// listings sometimes keep pages that are gone; only a clear 404 or 410 drops one
async function dropDead(slug, list){
  const queue = [...list], dead = new Set();
  await Promise.all(Array.from({ length:4 }, async () => { for(let c; (c = queue.pop());){
    try{ const r = await fetch(c.url, { method:'HEAD', signal:AbortSignal.timeout(12_000) }); if(r.status === 404 || r.status === 410) dead.add(c); }catch{} } }));
  if(dead.size) console.log(`${slug}: dropped ${dead.size} dead link(s): ${[...dead].map(c => c.name).join(', ')}`);
  return list.filter(c => !dead.has(c));
}
const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
const lists = await Promise.all(Object.entries(SOURCES).map(async ([slug, src]) => {
  const before = old.filter(c => c.lib === slug);
  try{
    const now = await dropDead(slug, await read(slug, src));
    // a listing that suddenly shrinks usually means its format changed, so keep what we had
    if(!now.length || now.length < before.length * .7) throw new Error(`found ${now.length}, had ${before.length}`);
    console.log(`${slug}: ${now.length} (was ${before.length})`); return now;
  }catch(e){ console.error(`${slug}: kept the old list. ${e.message}`); process.exitCode = 1; return before; }
}));
writeFileSync(file, '[\n' + lists.flat().map(c => JSON.stringify(c)).join(',\n') + '\n]\n');
console.log(`${lists.flat().length} components in components.json`);
