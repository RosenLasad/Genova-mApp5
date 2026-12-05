/* Genova mApp - conteggio anonimo dei visitatori unici. */
(function(){
  'use strict';
  if(window.__GENOVA_VISITOR_COUNTER__)return;
  window.__GENOVA_VISITOR_COUNTER__=true;

  var ID_KEY='gm_visitor_id_v1';
  var LAST_DAY_KEY='gm_visitor_last_day_v1';

  function romeDay(){
    try{
      var parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
      var out={};parts.forEach(function(part){if(part.type!=='literal')out[part.type]=part.value;});
      if(out.year&&out.month&&out.day)return out.year+'-'+out.month+'-'+out.day;
    }catch(_e){}
    return new Date().toISOString().slice(0,10);
  }

  function newId(){
    try{if(window.crypto&&typeof window.crypto.randomUUID==='function')return window.crypto.randomUUID();}catch(_e){}
    try{
      if(window.crypto&&typeof window.crypto.getRandomValues==='function'){
        var bytes=new Uint8Array(16);window.crypto.getRandomValues(bytes);
        return Array.prototype.map.call(bytes,function(value){return value.toString(16).padStart(2,'0');}).join('');
      }
    }catch(_e){}
    return '';
  }

  function visitorId(){
    try{
      var id=localStorage.getItem(ID_KEY);
      if(id)return id;
      id=newId();
      if(!id)return '';
      localStorage.setItem(ID_KEY,id);
      return localStorage.getItem(ID_KEY)||'';
    }catch(_e){return '';}
  }

  function adminState(){
    try{
      var state=window.GenovaAccount&&window.GenovaAccount.getState&&window.GenovaAccount.getState();
      return !!(state&&((state.record&&state.record.isAdmin===true)||(state.subscription&&state.subscription.adminOverride===true)));
    }catch(_e){return false;}
  }

  async function visitorAuthorization(){
    if(adminState())return {admin:true};
    try{
      var auth=window.GenovaAuth;
      if(!auth||typeof auth.getUser!=='function'||!auth.getUser())return {admin:false,authorization:''};
      if(typeof auth.token!=='function')return {skip:true};
      var token=await auth.token();
      if(!token)return {skip:true};
      return {admin:false,authorization:'Bearer '+token};
    }catch(_e){return {skip:true};}
  }

  async function ping(){
    // Give the account manager time to restore the Admin session on page load.
    // Do not mark the day as visited if an authenticated check cannot complete.
    var identity=await visitorAuthorization();
    if(identity.admin||identity.skip)return;
    var id=visitorId();
    if(!id)return;
    var today=romeDay();
    try{if(localStorage.getItem(LAST_DAY_KEY)===today)return;}catch(_e){}
    try{
      var response=await fetch('/.netlify/functions/visitor-hit',{
        method:'POST',
        headers:Object.assign({'content-type':'application/json'},identity.authorization?{'authorization':identity.authorization}:{}),
        body:JSON.stringify({visitorId:id}),
        cache:'no-store',
        keepalive:true
      });
      if(!response.ok)return;
      var result={};try{result=await response.json();}catch(_e){}
      if(result.excluded==='admin')return;
      try{localStorage.setItem(LAST_DAY_KEY,String(result.day||today));}catch(_e){}
    }catch(_e){/* Il conteggio non deve mai interferire con l'uso dell'app. */}
  }

  window.GenovaVisitorBrowser = {
    getId: visitorId,
    refresh: function(){
      try{localStorage.removeItem(LAST_DAY_KEY);}catch(_e){}
      if(started)authorize();
      return ping();
    }
  };
  function boot(){window.setTimeout(ping,2500);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();

  // Session timing v2. No accounts, URLs or location are stored. Activity batches
  // use absolute intervals, allowing the server to merge overlapping tabs.
  var QUEUE_KEY='gm_visitor_activity_queue_v2', queue=[], started=false, busy=false;
  var batch=null, previous=0, previousMono=0, lastInteraction=0, enabled=false;
  var IDLE=120000, SAMPLE=5000, MAX_AGE=7*86400000;
  var authGeneration=0;
  function loadQueue(){
    try{
      var saved=JSON.parse(localStorage.getItem(QUEUE_KEY)||'[]');
      if(Array.isArray(saved))queue=saved.filter(function(e){return e&&e.id&&e.at>Date.now()-MAX_AGE;}).slice(-120);
      // Pending batches belong to this tab from now on; other tabs cannot
      // repeatedly replay the same local queue. A failed send saves it again.
      localStorage.removeItem(QUEUE_KEY);
    }catch(_e){}
  }
  function saveQueue(){
    try{
      var saved=JSON.parse(localStorage.getItem(QUEUE_KEY)||'[]');
      var all=Array.isArray(saved)?saved:[];
      queue.forEach(function(e){if(!all.some(function(x){return x.id===e.id;}))all.push(e);});
      localStorage.setItem(QUEUE_KEY,JSON.stringify(all.filter(function(e){return e.at>Date.now()-MAX_AGE;}).slice(-120)));
    }catch(_e){}
  }
  function removeSaved(id){
    try{
      var saved=JSON.parse(localStorage.getItem(QUEUE_KEY)||'[]');
      if(Array.isArray(saved))localStorage.setItem(QUEUE_KEY,JSON.stringify(saved.filter(function(e){return e.id!==id;})));
    }catch(_e){}
  }
  function discard(){queue=[];batch=null;try{localStorage.removeItem(QUEUE_KEY);}catch(_e){}}
  async function send(){
    if(busy||!queue.length)return;
    busy=true;
    try{
      var identity=await visitorAuthorization();
      if(identity.admin){discard();return;}
      if(identity.skip)return;
      var id=visitorId();if(!id)return;
      // Drain sequentially: retries retain their IDs and cannot add visits.
      while(queue.length){
        if(adminState()){discard();return;}
        var item=queue[0];
        if(item.at<Date.now()-MAX_AGE){queue.shift();removeSaved(item.id);continue;}
        var response=await fetch('/.netlify/functions/visitor-hit',{
          method:'POST',headers:Object.assign({'content-type':'application/json'},identity.authorization?{authorization:identity.authorization}:{}),
          body:JSON.stringify({visitorId:id,activity:item}),cache:'no-store',keepalive:true
        });
        if(!response.ok){
          if(response.status===400){queue=queue.filter(function(e){return e.id!==item.id;});removeSaved(item.id);continue;}
          break;
        }
        var result=await response.json();
        if(result.excluded){enabled=false;discard();return;}
        queue=queue.filter(function(e){return e.id!==item.id;});removeSaved(item.id);
      }
    }catch(_e){}finally{busy=false;if(queue.length)saveQueue();}
  }
  function begin(now){
    var id=newId();if(!id)return;
    batch={id:id,at:now,end:now,intervals:[]};
  }
  function sample(includeVisibleTail){
    var now=Date.now(), mono=performance.now();
    if(batch&&now-batch.at>90000){queue.push(batch);batch=null;queue=queue.slice(-120);saveQueue();}
    if(enabled&&(!document.hidden||includeVisibleTail)&&previous&&mono-previousMono<=15000&&now>=previous&&now-previous<=15000){
      var end=Math.min(now,lastInteraction+IDLE);
      if(end>previous){
        if(!batch)begin(previous);
        if(batch){
          var last=batch.intervals[batch.intervals.length-1];
          if(last&&last[1]===previous)last[1]=end;else batch.intervals.push([previous,end]);
          batch.end=end;
        }
      }
    }
    previous=now;previousMono=mono;
  }
  function flush(includeVisibleTail){
    sample(includeVisibleTail);
    if(batch){queue.push(batch);batch=null;queue=queue.slice(-120);saveQueue();}
    send();
  }
  function interact(){
    if(!enabled||document.hidden)return;
    sample();lastInteraction=Date.now();
    // At resumption the next interval starts here, never in the idle gap.
    previous=lastInteraction;previousMono=performance.now();
    if(!batch)begin(lastInteraction);
  }
  async function authorize(){
    var generation=++authGeneration;
    enabled=false;batch=null;previous=0;
    var identity=await visitorAuthorization();
    if(generation!==authGeneration)return;
    if(identity.admin){discard();return;}
    if(identity.skip)return;
    enabled=true;
    if(!document.hidden){lastInteraction=Date.now();previous=lastInteraction;previousMono=performance.now();begin(lastInteraction);flush();}
  }
  function startActivity(){
    if(started)return;started=true;loadQueue();authorize();
    setInterval(function(){sample();if(batch&&(Date.now()-batch.at>=60000||batch.intervals.length>=25))flush();},SAMPLE);
    ['pointerdown','keydown','touchstart','wheel','scroll'].forEach(function(name){window.addEventListener(name,interact,{passive:true,capture:true});});
    document.addEventListener('visibilitychange',function(){
      if(document.hidden){
        // Include only the tail up to the visibility event, then reset so a
        // later pagehide cannot add time spent in the background.
        flush(true);previous=0;
      }else if(enabled){interact();flush();}else authorize();
    });
    window.addEventListener('pagehide',function(){flush();saveQueue();previous=0;});
    window.addEventListener('pageshow',function(ev){if(ev.persisted)authorize();});
    window.addEventListener('online',function(){send();});
    document.addEventListener('genova:auth-changed',authorize);
  }
  function activityBoot(){setTimeout(startActivity,2500);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',activityBoot,{once:true});else activityBoot();
})();
