// GitHub runner only. Reuse the Android parser, never publish upstream payloads.
const fs=require('node:fs');
global.window=global;
async function collect(){
 async function json(url){
  const response=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'error'});
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.json();
 }
 const today=day(Date.now()),yesterday=shift(today,-1);
 const root='snapshots/';
 fs.mkdirSync(root,{recursive:true});
 let active=false;
 for(const d of [today,yesterday]){
  const path=root+d+'.json',exists=fs.existsSync(path);
  if(exists&&d===yesterday&&Object.keys(JSON.parse(fs.readFileSync(path)).live).length===0)continue;
  const out=exists?JSON.parse(fs.readFileSync(path)):{live:{},finished:{}};
  const games=(await json(espUrl(leagues[0],d))).events;
  if(!Array.isArray(games))throw Error('Invalid ESPN response');
  const rows=games.map(e=>parseEvent(e,leagues[0],false)).filter(m=>m&&day(m.time)===d&&['live','end'].includes(m.state)&&/^\d+$/.test(m.id));
  if(rows.some(m=>m.state==='live'))active=true;
  const pendingGames=rows.filter(m=>m.state==='live'||!out.finished[m.id]||Date.now()-out.finished[m.id].at<3600000);
  if(!pendingGames.length)continue;
  const batch=await json(scoreDay(d.split('-').reverse().join('/')));
  for(const m of pendingGames){
   const ref=match365(m,batch.games);
   if(!ref){console.log('No unique match',m.id);continue}
   try{
    const obj=await json(scoreStats(ref.id)),v=parse365(ref,obj);
    if(!v){console.log('Missing pair',m.id);continue}
    const key=m.state==='end'?'finished':'live',prior=out[key][m.id];
    if(key==='finished')delete out.live[m.id];
    if(key==='finished'&&prior&&prior.h===v.h&&prior.a===v.a)continue;
    out[key][m.id]={h:v.h,a:v.a,at:Date.now()};
    console.log('RESULT',m.id,v.h,v.a);
   }catch(e){console.log('Unavailable',m.id,e.message)}
  }
  if(Object.keys(out.live).length||Object.keys(out.finished).length)fs.writeFileSync(path,JSON.stringify(out)+'\n');
 }
 fs.writeFileSync('active.txt',active?'yes':'no');
}
eval(fs.readFileSync('app/src/main/assets/data.js','utf8')+'\n('+collect.toString()+')().catch(e=>{console.error(e);process.exitCode=1})');
