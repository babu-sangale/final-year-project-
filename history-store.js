'use strict';
(function(root){
const KEY='motorGuard.archive.v1', caps={samples:10000,events:2000,alerts:1000};
function createStore(storage,notify=()=>{}){
 let error='', session=null, data={samples:[],events:[],alerts:[]};
 try{const raw=storage.getItem(KEY);if(raw){const obj=JSON.parse(raw);for(const k of Object.keys(caps)){if(!Array.isArray(obj[k]))throw Error('Invalid archive');}data=obj;}}catch(e){error='Archive could not be read: '+e.message;}
 const id=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 const now=()=>new Date().toISOString();
 const save=()=>{try{storage.setItem(KEY,JSON.stringify(data));error='';}catch(e){error='Local save failed: '+e.message;}notify();};
 function add(k,row){data[k].push(row);if(data[k].length>caps[k])data[k].splice(0,data[k].length-caps[k]);save();}
 return {caps,status:()=>error,snapshot:()=>JSON.parse(JSON.stringify(data)),getAlerts:()=>data.alerts.slice().reverse().map(e=>({...e,time:new Date(e.time).toLocaleString()})),startSession(){if(!session)session={id:id(),start:now()};},endSession(){session=null;},addSample(scenario,values){if(!session)this.startSession();if(values.length!==4||!values.every(Number.isFinite))return;add('samples',{time:now(),session:session.id,start:session.start,scenario,values:[...values]});},addEvent(event,scenario){add('events',{time:now(),event,scenario});},addAlert(result,scenario,values){add('alerts',{id:id(),time:now(),result,scenario,values:[...values],ack:false});return this.getAlerts();},ackAlert(id){const a=data.alerts.find(x=>x.id===id);if(a){a.ack=true;save();}return this.getAlerts();},clear(){data={samples:[],events:[],alerts:[]};session=null;save();}};
}
if(typeof module!=='undefined'&&module.exports){module.exports={createStore};return;}
root.historyStore=createStore(root.localStorage,()=>root.dispatchEvent(new Event('archive-change')));
})(typeof window==='undefined'?globalThis:window);
