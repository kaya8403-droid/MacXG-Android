const fs=require('node:fs'),assert=require('node:assert/strict');
const [league,event,responses]=JSON.parse(fs.readFileSync(0,'utf8'));
global.window=global;
global.localStorage={getItem(){return null},setItem(){}};
global.Native={get(url,id){
 assert(Object.hasOwn(responses,url));
 window.__nativeCb(id,200,Buffer.from(JSON.stringify(responses[url])).toString('base64'));
}};
async function replay(){
 const m=parseEvent(event,leagues.find(l=>l[1]===league)||[0,league,'Test'],false);
 const x=await real(m);
 assert(m.check,'missing team responses');
 console.log('MATCH',league,m.h.name,m.a.name,m.check,m.more||'',x?.source||'',x?x.total.toFixed(2):'unavailable');
}
eval(fs.readFileSync('app/src/main/assets/data.js','utf8')+'\n('+replay.toString()+')().catch(e=>{console.error(e);process.exitCode=1})');
