// Saves Vercel Web Analytics to stats/analytics.json before it expires (Hobby keeps 31 days).
// Each run re-reads the last 29 days and replaces those days; older days are left as they are.
// Uses the Vercel CLI's own login. Usage: npm run stats
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = join(root, 'stats'), file = join(dir, 'analytics.json');
const DAYS = 29, LIMIT = 100, VIEWS = 'vercel.analytics.page_view.count', EVENTS = 'vercel.analytics.event.count';
const midnight = new Date(); midnight.setUTCHours(0, 0, 0, 0);
const since = new Date(midnight - DAYS * 864e5).toISOString();

function query(metric, aggregation, dim){
  const args = ['--yes', 'vercel@68.9.0', 'metrics', metric, '--environment', 'production', '-s', since, '--granularity', '1d',
    '--aggregation', aggregation, '--json', ...(dim ? ['--group-by', dim, '-n', String(LIMIT)] : [])];
  return new Promise((ok, fail) => {
    const child = execFile('npx', args, { cwd:root, timeout:90_000, maxBuffer:64 * 1024 * 1024 }, (err, out, stderr) => {
      let json; try{ json = JSON.parse(out); }catch{}
      if(json?.error) return fail(Object.assign(new Error(json.error.message), { code:json.error.code }));
      if(err || !Array.isArray(json?.data)) return fail(new Error(`${metric} ${dim || aggregation}: ${(stderr || err?.message || 'unexpected output').trim().slice(-400)}`));
      ok(json.data);
    });
    child.stdin.end();
  });
}
const valueOf = row => { const k = Object.keys(row).find(k => k.startsWith('vercel_analytics')); if(!k) throw new Error('No value column in the CLI output'); return row[k] || 0; };

const dims = { pages:'requestPath', referrers:'referrerHostname', countries:'country', devices:'deviceType' };
async function run(){
  // the first call alone, so npx installs the CLI once; the rest together
  const views = await query(VIEWS, 'count');
  const [visitors, events, ...groups] = await Promise.all([
    query(VIEWS, 'unique/visitorId'),
    query(EVENTS, 'count', 'eventName').catch(e => { if(e.code === 'payment_required') return null; throw e; }),
    ...Object.values(dims).map(d => query(VIEWS, 'count', d)),
  ]);
  const days = {}, day = row => days[row.timestamp.slice(0, 10)] ??= { views:0, visitors:0, pages:{}, referrers:{}, countries:{}, devices:{} };
  for(const r of views) day(r).views = valueOf(r);
  for(const r of visitors) day(r).visitors = valueOf(r);
  Object.entries(dims).forEach(([name, dim], i) => { for(const r of groups[i]) if(valueOf(r)) day(r)[name][r[dim] || '(none)'] = valueOf(r); });
  for(const r of events || []) if(valueOf(r)) (day(r).events ??= {})[r.eventName] = valueOf(r);

  const store = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { days:{} };
  Object.assign(store.days, days);
  store.days = Object.fromEntries(Object.entries(store.days).sort(([a], [b]) => a < b ? -1 : 1));
  store.updated = new Date().toISOString();
  mkdirSync(dir, { recursive:true });
  writeFileSync(file + '.tmp', JSON.stringify(store, null, 1)); renameSync(file + '.tmp', file);
  const all = Object.values(store.days);
  console.log(`${store.updated} saved ${Object.keys(days).length} days, ${all.length} in total, ${all.reduce((n, d) => n + d.views, 0)} views${events ? '' : ' (custom events need Vercel Pro)'}`);
}
run().catch(e => {
  console.error(new Date().toISOString(), 'Snapshot failed:', e.message);
  if(process.platform === 'darwin') execFile('osascript', ['-e', 'display notification "Run npm run stats in the project to see why." with title "Isomaker stats snapshot failed"'], () => {});
  process.exitCode = 1;
});
