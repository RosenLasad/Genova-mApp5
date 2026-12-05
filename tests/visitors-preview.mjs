// Local visual check with synthetic data; never connects to the deployed app.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const out = await fs.mkdtemp(path.join(os.tmpdir(), 'genova-visitors-preview-'));
const css = await fs.readFile(new URL('../statistiche-visitatori/statistiche.css', import.meta.url), 'utf8');
const js = await fs.readFile(new URL('../statistiche-visitatori/statistiche.js', import.meta.url), 'utf8');
const now = Date.now(), hash = 'a'.repeat(64);
const activity = { visits: 37, activeMs: 5410000, meanMs: 146216, medianMs: 97000,
  bands: [10, 12, 9, 6], collectionSince: now - 7 * 86400000, browsers: 24, repeatBrowsers: 8, repeatRate: 1 / 3 };
const data = { activity, page: 1, pageSize: 50, listTotal: 2, periodUnique: 124, newCount: 85, returningCount: 39,
  total: 1245, todayCount: 18, excludedCount: 3, generatedAt: now,
  chart: Array.from({ length: 30 }, (_, i) => ({ label: `2026-12-${String(i + 1).padStart(2, '0')}`, count: i % 11 })),
  visitors: [{ id: hash.slice(0, 12), hash, firstSeenAt: now - 86400000, lastSeenAt: now, periodDays: 2, totalDays: 7,
    newInPeriod: false, activity: { visits: 3, activeMs: 320000, medianMs: 97000, lastActivityAt: now, lastVisitMs: 126000 } },
  { id: 'cccccccccccc', hash: 'c'.repeat(64), firstSeenAt: now - 10 * 86400000, lastSeenAt: now - 8 * 86400000, periodDays: 1, totalDays: 1, newInPeriod: false }] };
const subscribers = { total: 1, free: 1, premium: 0, expired: 0, admin: 0 };
const setup = `
window.GenovaVisitorsAdmin={isAdmin:()=>true};window.GenovaAuth={token:async()=> 'synthetic'};
window.GenovaVisitorBrowser={getId:()=> 'synthetic-browser-12345'};
window.fetch=async(url)=>({ok:true,json:async()=>url.includes('subscribers-admin')?{stats:${JSON.stringify(subscribers)},users:[],generatedAt:${now}}:url.includes('visitor-device')?{id:'${hash.slice(0, 12)}',hash:'${hash}',found:true,excluded:false}:${JSON.stringify(data)}});
`;
const verify = `
GMStatisticheVisitatori.open();
setTimeout(async()=>{
  const settle=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
  const detail=document.querySelector('.gmvs-browser-detail');if(detail)detail.open=true;
  const method=document.querySelector('.gmvs-method');if(method)method.open=true;
  document.querySelector('[data-gmvs-reload]').click();await settle();
  const preserved=!!document.querySelector('.gmvs-browser-detail[open]')&&!!document.querySelector('.gmvs-method[open]');
  if(parent.location.search.includes('details')){
    document.querySelector('#gmvs-panel').scrollTop=document.querySelector('#gmvs-device').offsetTop-20;
  }else if(method)document.querySelector('.gmvs-method').open=false;
  const width=document.documentElement.clientWidth;
  const offenders=[...document.querySelectorAll('#gmvs-panel *')].filter(e=>e.getClientRects().length&&getComputedStyle(e).position!=='fixed'&&e.closest('#gmvs-chart')===null&&(e.getBoundingClientRect().right>width+1||e.getBoundingClientRect().left<0)).map(e=>e.className||e.tagName);
  const report={width,overflow:document.documentElement.scrollWidth>width,offenders,activityCards:document.querySelectorAll('.gmvs-activity-cards>div').length,bands:document.querySelectorAll('.gmvs-duration-row').length,detailOpen:preserved};
  document.body.dataset.test=JSON.stringify(report);
  if(parent!==window)parent.document.body.dataset.test=JSON.stringify(report);
},500);`;
const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#0b1520}${css}</style></head><body><script>${setup}</script><script>${js}</script><script>${verify}</script></body></html>`;
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
for (const [width, mode] of [[320,'overview'], [390,'overview'], [1024,'overview'], [320,'details']]) {
  // Headless Chrome enforces a 500px outer window. A same-origin frame gives
  // the app a real narrow layout viewport, including its media queries.
  const file=path.join(out,'preview-'+width+'-'+mode+'.html');
  await fs.writeFile(file,`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#0b1520}iframe{display:block;border:0;width:${width}px;height:980px}</style><iframe srcdoc="${html.replaceAll('&','&amp;').replaceAll('"','&quot;')}"></iframe>`);
  const result = spawnSync(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--hide-scrollbars', `--user-data-dir=${path.join(out, 'profile-' + width)}`,
    `--window-size=${Math.max(width+20,520)},1020`, '--force-device-scale-factor=1', '--virtual-time-budget=2000',
    `--screenshot=${path.join(out, width + '-'+mode+'.png')}`, '--dump-dom', pathToFileURL(file).href+'?'+mode], { encoding: 'utf8', windowsHide: true, timeout: 25000, maxBuffer: 2 * 1024 * 1024 });
  if(result.error)throw result.error;
  const match=result.stdout.match(/data-test="([^"]+)"/);
  if(!match)throw new Error('Browser check missing: '+result.stderr.slice(-500));
  const report=JSON.parse(match[1].replaceAll('&quot;','"').replaceAll('&amp;','&'));
  console.log(JSON.stringify(report));
  if(report.width!==width||report.overflow||report.offenders.length||report.activityCards!==4||report.bands!==4||!report.detailOpen)process.exitCode=1;
}
console.log('Anteprime: '+out);
