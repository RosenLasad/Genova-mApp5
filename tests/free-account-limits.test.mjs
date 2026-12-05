import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';

const read = file => fs.readFile(new URL('../' + file, import.meta.url), 'utf8');
const [catalog, favorites, notebook, dashboard, plans] = await Promise.all([
  read('js/subscription-entitlements.js'), read('js/favorites.js'), read('js/taccuino.js'),
  read('js/account-dashboard.js'), read('js/subscription-v2.js')
]);
function section(source, start, end) {
  const a=source.indexOf(start), b=source.indexOf(end,a);
  assert.ok(a>=0&&b>a, 'Sezione non trovata: '+start);return source.slice(a,b);
}
let account={user:{id:'free-user'},active:false}, favs={}, savedRoutes=[], language='it';
const notices=[], metrics=new Map(['auth-metric-favorites','auth-metric-favorites-note','auth-metric-routes','auth-metric-routes-note'].map(id=>[id,{textContent:''}]));
const context={console,localStorage:{getItem:()=>language},
  document:{documentElement:{lang:'it'},querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>metrics.get(id)||null},
  navigator:{onLine:true},GenovaAccount:{getState:()=>account},
  GenovaAccessNotice:{show:options=>{notices.push(options);return false;}},
  loadFavs:()=>favs,saveFavs:value=>{favs=value;},norm:value=>value.toLowerCase(),
  routes:()=>savedRoutes,saveRoutes:value=>{savedRoutes=value;},lang:()=>language,setStatus:()=>{},
  state:{route:{id:null,name:'Nuovo percorso',steps:[]}},
  ensureRoute:()=>{},syncRouteInputs:()=>{},saveDraft:()=>{},renderRouteDetail:()=>{},uid:()=> 'new-route',
  t:()=>({unlimited:'Illimitati'}),accountState:()=>account,
  tier:()=>account.active?'premium':account.user?'free':'guest',
  entitlements:()=>context.GenovaEntitlements?.get(),
  jsonCount:key=>key==='genova_favstars_v1'?Object.keys(favs).length:savedRoutes.length
};
context.window=context;vm.createContext(context);vm.runInContext(catalog,context);
// Run the actual access and saving functions without loading the unrelated map UI.
vm.runInContext(section(favorites,'  var FAVORITE_ACCESS_TEXT =','  function eachFav('),context);
vm.runInContext(section(notebook,'  var ROUTE_ACCESS_TEXT =','  function locale('),context);
vm.runInContext(section(notebook,'  function saveCurrentRoute(','  function moveStep('),context);
vm.runInContext(section(dashboard,'  function formatMetric(','  async function refreshQuota('),context);

for(let i=0;i<25;i++) {
  assert.equal(context.canAddFavorite('church','Luogo '+i),true,'Il 25° Preferito deve essere consentito');
  context.setFav('church','Luogo '+i,true);
}
assert.equal(context.canAddFavorite('church','Luogo extra'),false);
assert.equal(notices.at(-1).limit,25);assert.equal(notices.at(-1).current,25);
assert.equal(context.canAddFavorite('church','Luogo 0'),true,'Un Preferito esistente resta utilizzabile');
context.setFav('church','Luogo 0',false);
assert.equal(context.canAddFavorite('church','Luogo extra'),true);
context.setFav('church','Luogo extra',true);

savedRoutes=[{id:'one',name:'Uno'},{id:'two',name:'Due'}];
assert.equal(context.canCreateRoute(),true);
context.saveCurrentRoute(false);assert.equal(savedRoutes.length,3);
context.state.route={id:null,name:'Quarto',steps:[]};
context.saveCurrentRoute(false);assert.equal(savedRoutes.length,3);
assert.equal(notices.at(-1).limit,3);assert.equal(notices.at(-1).current,3);
context.state.route={id:'one',name:'Percorso modificato',steps:[]};
context.saveCurrentRoute(false);assert.equal(savedRoutes.length,3);assert.equal(savedRoutes[0].name,'Percorso modificato');
context.saveCurrentRoute(true);assert.equal(savedRoutes.length,3);assert.equal(context.state.route.id,'one');
savedRoutes.pop();assert.equal(context.canCreateRoute(),true);
savedRoutes.push({id:'three'});
context.renderLocalMetrics();
assert.equal(metrics.get('auth-metric-favorites').textContent,'25 / 25');
assert.equal(metrics.get('auth-metric-routes').textContent,'3 / 3');

for(language of ['it','en','es','fr','ar','ru','zh','lij']) {
  context.canAddFavorite('church','Un altro luogo');assert.match(notices.at(-1).message,/25/);
  context.canCreateRoute();assert.match(notices.at(-1).message,/3/);
}
const freeFeatures=[...plans.matchAll(/freeFeatures:(\[[^\r\n]+\]),?/g)].map(m=>vm.runInNewContext(m[1]));
assert.equal(freeFeatures.length,8);
for(const features of freeFeatures) {
  assert.match(features[4],/25/);assert.match(features[5],/3/);assert.match(features[6],/10/);
}

account.active=true;
assert.equal(context.canAddFavorite('church','Un altro luogo'),true);
savedRoutes=Array.from({length:100},(_,i)=>({id:String(i)}));assert.equal(context.canCreateRoute(),true);
context.renderLocalMetrics();assert.equal(metrics.get('auth-metric-routes-note').textContent,'Illimitati');
account={user:null,active:false};
assert.equal(context.canAddFavorite('church','Un altro luogo'),false);assert.equal(notices.at(-1).mode,'login');
assert.equal(context.canCreateRoute(),false);assert.equal(notices.at(-1).mode,'login');

// The same boundaries must apply before the central catalog is available.
context.GenovaEntitlements=undefined;account={user:{id:'free-user'},active:false};
assert.equal(context.favoriteLimit(),25);assert.equal(context.routeLimit(),3);
savedRoutes=[{id:'one'},{id:'two'},{id:'three'}];context.renderLocalMetrics();
assert.equal(metrics.get('auth-metric-favorites').textContent,'25 / 25');
assert.equal(metrics.get('auth-metric-routes').textContent,'3 / 3');
assert.equal(Object.keys(favs).length,25,'I Preferiti salvati devono essere conservati');
console.log('OK: 25° Preferito consentito, 26° bloccato, rimozione e sostituzione');
console.log('OK: 3° percorso consentito, 4° bloccato; modifica esistente consentita, duplicazione bloccata al limite');
console.log('OK: riepilogo account, messaggi in 8 lingue, Premium, visitatori, fallback e dati conservati');
