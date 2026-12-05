// Real-browser layout checks with the app's menus, CSS and positioning scripts.
// Only the map background and route data are synthetic; no live account is used.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root=new URL('../',import.meta.url), read=file=>fs.readFile(new URL(file,root),'utf8');
const html=await read('index.html');
const start=html.lastIndexOf('<div',html.indexOf('id="quick-toggles"'));
const tags=/<\/?div\b[^>]*>/g;tags.lastIndex=start;
let depth=0,end=-1,match;
while((match=tags.exec(html))){depth+=match[0].startsWith('</')?-1:1;if(depth===0){end=tags.lastIndex;break;}}
assert.ok(start>=0&&end>start,'Colonna dei bottoni non trovata');
const dock=html.slice(start,end);
const css=(await Promise.all(['css/quick-toggles.css','css/inline.bundle.css','css/mobile-controls.css','css/map-controls-size.css'].map(read))).join('\n');
const [positioning,routes,buttons]=await Promise.all(['js/map-controls-size.js','js/route-quick-menu.js','js/organized/ui/ui-212-212.js'].map(read));
// Cover the legacy fallback too, including a reduced/panned visual viewport.
{
  const props=new Map();let naturalHeight=150;
  const fallbackPanel={hasAttribute:()=>false,style:{setProperty:(key,value)=>props.set(key,value)},getBoundingClientRect:()=>({height:Math.min(naturalHeight,parseFloat(props.get('--qt-routes-max-height'))||naturalHeight)})};
  const context={panel:fallbackPanel,mainButton:{getBoundingClientRect:()=>({top:300,height:40})},
    window:{innerWidth:320,visualViewport:{offsetTop:100,height:350}},
    document:{querySelector:()=>({getBoundingClientRect:()=>({height:70,bottom:170})}),
      getElementById:id=>({getBoundingClientRect:()=>id==='bottom-bar'?({height:40,top:410}):({top:180})})}};
  vm.createContext(context);
  const begin=routes.indexOf('  function positionRoutesPanel(){'),finish=routes.indexOf('  function toggleRecommended(',begin);
  assert.ok(begin>=0&&finish>begin);vm.runInContext(routes.slice(begin,finish),context);
  context.positionRoutesPanel();assert.equal(props.get('--qt-routes-top'),'65px');
  naturalHeight=500;context.positionRoutesPanel();assert.equal(props.get('--qt-routes-top'),'-2px');
  assert.equal(props.get('--qt-routes-max-height'),'222px');
  console.log('OK: posizionamento di compatibilità, altezza reale e area visibile ridotta');
}
const out=await fs.mkdtemp(path.join(os.tmpdir(),'genova-routes-centered-'));
const setup=`
window.personalList=[];
window.GenovaTaccuinoRoutes={list:()=>personalList,activeId:()=>null};
window.fillRoutes=function(count,personal=0){
  document.getElementById('routes-menu').innerHTML=Array.from({length:count},(_,i)=>'<div class="doc-row" data-route-id="route-'+i+'"><input class="route-chk" type="checkbox"><label>'+(['Centro storico e Porto Antico','Dalle mura di Porta Soprana ai forti sulle alture di Genova','Passeggiata lungo gli acquedotti'][i%3])+'</label></div>').join('');
  personalList=Array.from({length:personal},(_,i)=>({id:'personal-'+i,name:'Il mio percorso personale '+(i+1),color:'#247766'}));
  window.dispatchEvent(new CustomEvent('taccuino:routes-changed'));
};fillRoutes(2);
`;
const checks=`
(async()=>{
  const failures=[],results=[];let count=0;
  const pause=()=>new Promise(resolve=>setTimeout(resolve,35));
  function check(ok,label){count++;if(!ok)failures.push(label);}
  function inspect(id,centred,label){
    const panel=document.getElementById(id),button=document.getElementById(id+'-btn');
    const p=panel.getBoundingClientRect(),b=button.getBoundingClientRect();
    const v=window.visualViewport||{offsetTop:0,height:innerHeight,offsetLeft:0,width:innerWidth};
    const mapTop=Math.ceil(Math.min(Math.max(v.offsetTop+6,document.getElementById('map').getBoundingClientRect().top,document.querySelector('#app > header').getBoundingClientRect().bottom),v.offsetTop+Math.max(6,v.height-80)));
    const bottom=v.offsetTop+v.height-8;
    const expected=centred?Math.ceil(Math.max(mapTop,Math.min(b.top+b.height/2-p.height/2,bottom-p.height))):Math.ceil(Math.max(mapTop,Math.min(b.top,bottom-Math.min(140,Math.max(32,bottom-mapTop)))));
    check(!panel.hidden,label+': aperto');
    check(Math.abs(p.top-expected)<=1.1,label+': allineamento ('+p.top+' / '+expected+')');
    check(p.top>=mapTop-1&&p.bottom<=bottom+1,label+': entro i bordi verticali');
    check(p.left>=v.offsetLeft+5&&p.right<=b.left-5,label+': a sinistra del bottone');
    check(p.width>0&&p.height>0,label+': dimensioni visibili');
    return {panel,p,b};
  }
  async function open(id){const b=document.getElementById(id+'-btn');if(b.getAttribute('aria-expanded')!=='true')b.click();await pause();}
  try{
    await pause();
    for(const size of ['current','compact','very-compact']){
      GenovaMapControlsSize.set(size);await pause();
      fillRoutes(2,0);await open('qt-cat-routes');
      const short=inspect('qt-cat-routes',true,size+' corto');
      check(short.panel.scrollTop===0,size+': prima voce all’apertura');
      fillRoutes(28,3);await pause();
      const long=inspect('qt-cat-routes',true,size+' lungo');
      check(long.panel.scrollHeight>long.panel.clientHeight,size+': elenco lungo scorrevole');
      long.panel.scrollTop=long.panel.scrollHeight;await pause();
      const last=long.panel.querySelector('.qt-routes-section:last-child .qt-route-row:last-child');
      const lastRect=last.getBoundingClientRect(),scroller=long.panel.getBoundingClientRect();
      check(lastRect.top>=scroller.top&&lastRect.bottom<=scroller.bottom+1,size+': ultimo percorso raggiungibile');
      long.panel.scrollTop=0;
      document.querySelector('[data-routes-section-toggle="recommended"]').click();
      document.querySelector('[data-routes-section-toggle="personal"]').click();await pause();
      inspect('qt-cat-routes',true,size+' sezioni ripiegate');
      check(document.getElementById('qt-cat-routes').getBoundingClientRect().height<short.p.height,size+': altezza ridotta dopo chiusura sezioni');
      document.querySelector('[data-routes-section-toggle="recommended"]').click();
      document.querySelector('[data-routes-section-toggle="personal"]').click();await pause();
      inspect('qt-cat-routes',true,size+' sezioni riaperte');
      for(const id of ['qt-cat-trasporti','qt-cat-passato','qt-cat-luoghi','qt-cat-food']){
        await open(id);inspect(id,false,size+' '+id);
      }
      results.push(size+': elenchi corti/lunghi, sezioni, altri quattro menu');
    }
    // Keep a useful preview of the routes menu at the default control size.
    GenovaMapControlsSize.set('compact');fillRoutes(8,3);await open('qt-cat-routes');
    document.getElementById('qt-cat-routes').scrollTop=0;await pause();
    inspect('qt-cat-routes',true,'anteprima finale');
    parent.document.body.dataset.test=JSON.stringify({width:innerWidth,height:innerHeight,count,failures,results});
  }catch(error){parent.document.body.dataset.test=JSON.stringify({error:error.stack,failures:[String(error)]});}
})();`;
for(const [width,height] of [[320,568],[390,844],[844,390],[1024,768]]){
  const fixture=`<!doctype html><html lang="it"><head><meta charset="utf-8"><base href="${root.href}"><style>${css}
    html,body{margin:0;width:100%;height:100%;overflow:hidden}#app{display:block;width:100%;height:100%}#app>header{position:absolute!important;inset:0 0 auto!important;box-sizing:border-box!important;height:70px!important;padding:12px!important;background:#172b3b;color:white;z-index:10;font:16px system-ui}#map{position:absolute!important;inset:70px 0 0!important;width:100%!important;height:auto!important;background:repeating-linear-gradient(25deg,#b7c8b3 0px,#b7c8b3 50px,#adc3c2 51px,#adc3c2 55px)}#routes-menu{display:none!important}
    </style></head><body><main id="app"><header>Genova mApp · Anteprima Percorsi</header><div id="map">${dock}</div></main><div id="routes-menu" hidden></div><script>${setup}</script><script>${positioning}</script><script>${routes}</script><script>${buttons}</script><script>${checks}</script></body></html>`;
  const file=path.join(out,width+'x'+height+'.html');
  await fs.writeFile(file,`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#172434}iframe{display:block;border:0;width:${width}px;height:${height}px}</style><iframe srcdoc="${fixture.replaceAll('&','&amp;').replaceAll('"','&quot;')}"></iframe>`);
  const browser=spawnSync('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--hide-scrollbars',`--user-data-dir=${path.join(out,'profile-'+width)}`,`--window-size=${Math.max(width+20,520)},${height+40}`,'--force-device-scale-factor=1','--virtual-time-budget=7000',`--screenshot=${path.join(out,width+'x'+height+'.png')}`,'--dump-dom',pathToFileURL(file).href],{encoding:'utf8',windowsHide:true,timeout:25000,maxBuffer:8*1024*1024});
  if(browser.error)throw browser.error;
  const reportMatch=browser.stdout.match(/data-test="([^"]+)"/);
  assert.ok(reportMatch,'Risultato del browser mancante: '+browser.stderr.slice(-500));
  const report=JSON.parse(reportMatch[1].replaceAll('&quot;','"').replaceAll('&amp;','&').replaceAll('&#39;',"'"));
  console.log(JSON.stringify(report));
  assert.equal(report.width,width);assert.equal(report.height,height);assert.deepEqual(report.failures,[]);
}
console.log('Anteprime: '+out);
