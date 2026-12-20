// Exercise the real GitHub feed through the app parser with 365Scores offline.
const fs=require('node:fs'),assert=require('node:assert/strict');
global.window=global;
global.localStorage={getItem(){return null},setItem(){}};
global.Native={get(url,id){
 if(url.includes('365scores.com'))return window.__nativeCb(id,0,Buffer.from('SocketTimeoutException').toString('base64'));
 if(url.includes('sports.core.api.espn.com'))return window.__nativeCb(id,200,'e30=');
 fetch(url,{headers:{Accept:'application/vnd.github.raw+json','User-Agent':'MacXG-Android'},signal:AbortSignal.timeout(12000)})
  .then(async r=>window.__nativeCb(id,r.status,Buffer.from(await r.arrayBuffer()).toString('base64')))
  .catch(()=>window.__nativeCb(id,0,''));
}};
async function test(){
 const l=leagues[0],board=await request(espUrl(l,day(Date.now())));
 for(const e of board.data?.events||[]){
  const m=parseEvent(e,l,false);if(!m||!['live','end'].includes(m.state))continue;
  const v=await real(m);
  console.log('RESULT',m.id,m.state,v?.source,v?.total.toFixed(2),m.more,m.backup);
  if(v)assert.match(v.source,/GitHub/);
 }
}
eval(fs.readFileSync('app/src/main/assets/data.js','utf8')+'\n('+test.toString()+')().catch(e=>{console.error(e);process.exitCode=1})');