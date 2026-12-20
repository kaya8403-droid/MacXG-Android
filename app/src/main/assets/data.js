'use strict';
const leagues=[
 [52,'tur.1','Trendyol Süper Lig','#ca284b',0],
 [98,'tur.2','1. Lig','#a63d24',0],
 [17,'eng.1','Premier Lig','#723ab2',0],
 [8,'esp.1','LaLiga','#e05132',1],
 [23,'ita.1','Serie A','#136adc',1],
 [35,'ger.1','Bundesliga','#d42736',1],
 [34,'fra.1','Ligue 1','#145b80',0],
 [7,'uefa.champions','Şampiyonlar Ligi','#3433c2',2],
 [679,'uefa.europa','Avrupa Ligi','#b65500',2],
 [17015,'uefa.europa.conf','Konferans Ligi','#087b56',2]
];
const defaults=[['beIN SPORTS (Digiturk)','TOD, beIN CONNECT'],['S Sport / S Sport 2','S Sport Plus'],['TRT 1 / TRT Spor (şifresiz)','tabii']];
const S='https://www.sofascore.com/api/v1', E='https://site.api.espn.com/apis/', hour=3600000;
const dates=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'});
function day(t){
 const parts={};dates.formatToParts(t).forEach(x=>parts[x.type]=x.value);
 return parts.year+'-'+parts.month+'-'+parts.day;
}
const shift=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
const listUrl=(l,d)=>S+'/unique-tournament/'+l[0]+'/scheduled-events/'+d;
const espUrl=(l,d)=>E+'site/v2/sports/soccer/'+l[1]+'/scoreboard?dates='+d.replace(/-/g,'');
const statsUrl=id=>S+'/event/'+id+'/statistics';
const pending={}, busy=new Map(), historyLog=[];
let serial=0,cacheWarning='';
function read(k){
 try{let a=JSON.parse(localStorage.getItem('mx:'+k));if(a && (!a.until||a.until>Date.now()))return a.value;
 if(a)localStorage.removeItem('mx:'+k)}catch(e){cacheWarning='Önbellek okunamadı'}
}
function save(k,value,ttl){
 try{localStorage.setItem('mx:'+k,JSON.stringify({value,until:ttl?Date.now()+ttl:0}))}
 catch(e){cacheWarning='Önbellek dolu veya kapalı'}
 return value;
}
function prune(){
 try{for(let i=localStorage.length-1;i>=0;i--){let k=localStorage.key(i);if(k.indexOf('mx:')===0)read(k.slice(3))}}catch(e){cacheWarning='Depolama kapalı'}
}
window.__nativeCb=(id,code,b64)=>{if(pending[id])pending[id](code,b64)};
function request(url,kind='json',force=false){
 if(!force&&busy.has(url))return busy.get(url);
 const id=String(++serial),start=Date.now();
 const promise=new Promise(resolve=>{
  const timer=setTimeout(()=>pending[id](0,'','Zaman aşımı'),60000);
  pending[id]=(code,b64,error='')=>{
   clearTimeout(timer); delete pending[id];
   let data=null,raw='',bytes=0;
   try{
    const b=atob(b64);bytes=code?b.length:0;
    if(kind==='image'&&code===200){
     let type=b.startsWith('\x89PNG')?'png':b.startsWith('\xff\xd8')?'jpeg':b.startsWith('RIFF')?'webp':'';
     if(type)data='data:image/'+type+';base64,'+b64;else error='Resim tanınmadı';
    }else{
     raw=new TextDecoder().decode(Uint8Array.from(b,c=>c.charCodeAt(0)));
     if(code===200)data=kind==='text'?raw:JSON.parse(raw);
     else error=code===204?'İçerik yok (boş yanıt)':error||raw||'Yanıt alınamadı';
    }
   }catch(e){error='Yanıt okunamadı '+raw.slice(0,60)}
   const info={url,code,bytes,ms:Date.now()-start,error:error.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,95)};
   if(kind!=='image')historyLog.unshift(info);historyLog.length=Math.min(100,historyLog.length);
   resolve({...info,data});
  };
  try{Native.get(url,id)}catch(e){pending[id](0,'','Android köprüsü yok')}
 });
 if(!force){busy.set(url,promise);promise.then(()=>busy.delete(url))}
 return promise;
}
async function cached(url,ttl,convert,kind){
 const old=read(url);if(old!==undefined)return old;
 const r=await request(url,kind);if(!r.data)return null;
 const val=convert(r.data);return val==null?null:save(url,val,ttl);
}
function number(x){
 return (typeof x==='number'||typeof x==='string'&&x.trim())&&Number.isFinite(+x)&&+x>=0?+x:null;
}
function pair(h,a,approx=false){
 h=number(h);a=number(a);
 return h===null||a===null?null:{h,a,total:h+a,approx};
}
function actual(json){
 for(const p of json?.statistics||[])if(p.period==='ALL')
 for(const g of p.groups||[])for(const i of g.statisticsItems||[])
 if(i.key==='expectedGoals')return pair(i.homeValue,i.awayValue);
 return null;
}
function estimate(home,away){
 if(!number(home?.matches)||!number(away?.matches))return null;
 for(const [f,a] of [['expectedGoals','expectedGoalsAgainst'],['goalsScored','goalsConceded']]){
  const values=[home[f],away[a],away[f],home[a]].map(number);
  if(values.includes(null))continue;
  const [hf,aa,af,ha]=values;
  return pair((hf/home.matches+aa/away.matches)/2,(af/away.matches+ha/home.matches)/2,f==='goalsScored');
 }
 return null;
}
function metric(m,mode){return mode===2?m.real:mode===1?m.pred:m.real||m.pred}
function sorted(rows,mode){
 return rows.slice().sort((a,b)=>(metric(b,mode)?.total??-1)-(metric(a,mode)?.total??-1)||a.time-b.time);
}
function standings(obj,out={}){
 for(const e of obj?.standings?.entries||[]){
  const get=k=>e.stats?.find(x=>x.name===k)?.value;
  if(e.team)out[e.team.id]={matches:get('gamesPlayed'),goalsScored:get('pointsFor'),goalsConceded:get('pointsAgainst')};
 }
 for(const child of obj?.children||[])standings(child,out);
 return out;
}
function parseEvent(e,l,so){
 const c=e.competitions?.[0],teams=c?.competitors||[];
 const team=side=>{
  const t=teams.find(x=>x.homeAway===side),a=so?e[side+'Team']:t?.team;
  if(!a?.id)return null;
  return {id:a.id,competitor:so?null:t.id,name:a.name&&so?a.name:a.displayName||a.name||'?',logo:so?S+'/team/'+a.id+'/image':a.logo,
   score:so?e[side+'Score']?.current:t?.score?.displayValue??t?.score};
 };
 const h=team('home'),a=team('away'),time=so?e.startTimestamp*1000:Date.parse(e.date);
 if(!h||!a||!Number.isFinite(time)||!e.id)return null;
 const type=so?e.status?.type:e.status?.type?.state;
 const state=['inprogress','in','halftime'].includes(type)?'live':['finished','post'].includes(type)?'end':
 ['notstarted','pre'].includes(type)?'pre':'other';
 return {id:e.id,competition:c?.id,l,so,time,h,a,state,season:e.season?.id,detail:so?e.status?.description:e.status?.type?.shortDetail};
}
async function fixtures(l,date,refresh,report){
 const ds=[date,shift(date,-1),shift(date,1)];
 async function load(so,d){
  const url=so?listUrl(l,d):espUrl(l,d);
  if(!refresh){const old=read(url);if(old)return old}
  const r=await request(url);
  if(!Array.isArray(r.data?.events)){report(so,r.code===200?'200/şema':r.code);return null}
  const rows=r.data.events.map(e=>parseEvent(e,l,so)).filter(Boolean);
  if(!rows.length&&r.data.events.length){report(so,'200/alan');return null}
  return save(url,rows,115000);
 }
 async function group(so){
  const first=await load(so,date);
  const rest=await Promise.all(ds.slice(1).map(d=>load(so,d)));
  const sets=[first,...rest],unique=new Map();
  for(const set of sets)for(const m of set||[])if(day(m.time)===date&&!unique.has(m.id))unique.set(m.id,m);
  return {matches:Array.from(unique.values()),full:sets.every(Boolean),any:sets.some(Boolean)};
 }
 const primary=await group(true);
 if(primary.full||primary.matches.length)return {...primary,source:'Sofascore'};
 const backup=await group(false);
 return {...backup,source:backup.any?'ESPN':primary.any?'Sofascore':'—'};
}
async function prediction(m){
 if(!m.so){
  const t=await cached(E+'v2/sports/soccer/'+m.l[1]+'/standings',12*hour,j=>standings(j));
  return estimate(t?.[m.h.id],t?.[m.a.id]);
 }
 if(!m.season)return null;
 const stats=t=>cached(S+'/team/'+t.id+'/unique-tournament/'+m.l[0]+'/season/'+m.season+'/statistics/overall',12*hour,j=>{
  const s=j.statistics||j;
  if(!s.matches)return null;
  return {matches:s.matches,expectedGoals:s.expectedGoals,expectedGoalsAgainst:s.expectedGoalsAgainst??s.expectedGoalsConceded,
   goalsScored:s.goalsScored,goalsConceded:s.goalsConceded};
 });
 return estimate(...await Promise.all([stats(m.h),stats(m.a)]));
}
function channels(names,l){
 const digital=x=>/tod|connect|plus|tabii|exxen/i.test(x);
 return names.length?[names.filter(n=>!digital(n)).join(', ')||'—',names.filter(digital).join(', ')||'—',false]:[...defaults[l[4]],true];
}
async function tv(m){
 if(!m.so)return channels([],m.l);
 const ids=await cached(S+'/tv/event/'+m.id+'/country-channels',6*hour,j=>Array.isArray(j.countryChannels?.TR)?j.countryChannels.TR:[]);
 const names=await Promise.all((ids||[]).map(id=>cached(S+'/tv/channel/'+(id.id||id)+'/schedule',6*hour,j=>j.channel?.name)));
 return channels([...new Set(names.filter(Boolean))],m.l);
}
async function sofaReal(m){
 if(!m.so||!['end','live'].includes(m.state))return null;
 const url=statsUrl(m.id),key=m.state+url;
 const old=read(key);if(old)return old;
 const val=actual((await request(url)).data);
 return val?save(key,val,m.state==='end'?0:90000):null;
}
async function logo(t){
 if(typeof t.logo!=='string'||!/^https:\/\/(www\.sofascore\.com|a\.espncdn\.com)\//.test(t.logo))return null;
 const old=read(t.logo);if(old)return old;
 const pic=(await request(t.logo,'image')).data;
 return pic&&pic.length<48000?save(t.logo,pic,24*hour):pic;
}
async function workers(items,n,fn){
 let next=0;
 await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{
  while(next<items.length)await fn(items[next++]);
 }));
}
const liveUrl=S+'/sport/football/events/live';
function liveEvents(data){
 const out=[];
 if(!Array.isArray(data?.events))return out;
 for(const e of data.events){
  const league=leagues.find(l=>l[0]===Number(e.tournament?.uniqueTournament?.id??e.uniqueTournament?.id));
  if(!league)continue;
  const m=parseEvent(e,league,true);
  if(m?.state==='live')out.push(m);
 }
 return out;
}
function teamKey(name){
 return name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i')
  .replace(/\b(fc|afc|sk|fk|cf|sc)\b/g,'').replace(/[^a-z0-9]/g,'');
}
function integrateLive(rows,events,date){
 let added=0,unmatched=0;
 for(const m of events){
  if(day(m.time)!==date)continue;
  if(rows.some(r=>r.so&&r.id===m.id))continue;
  const same=rows.filter(r=>!r.so&&r.l[0]===m.l[0]&&Math.abs(r.time-m.time)<60000);
  if(!same.length){rows.push(m);added++;continue}
  const exact=same.filter(r=>['h','a'].every(k=>teamKey(m[k].name)&&teamKey(m[k].name)===teamKey(r[k].name)));
  if(exact.length!==1){unmatched++;continue}
  const r=exact[0];
  r.liveSource=m;
  r.state='live';
  added++;
 }
 return {added,unmatched};
}

const coreRoot='https://sports.core.api.espn.com/v2/sports/soccer/leagues/';
function teamStatsUrl(m,t){
 const ids=[m.id,m.competition,t.competitor];
 if(!ids.every(x=>/^\d+$/.test(String(x))))return null;
 return coreRoot+m.l[1]+'/events/'+ids[0]+'/competitions/'+ids[1]+'/competitors/'+ids[2]+'/statistics';
}
function teamGoalStat(data,key){
 const groups=data?.splits?.categories;
 if(!Array.isArray(groups))return null;
 for(const group of groups){
  if(!Array.isArray(group.stats))continue;
  const s=group.stats.find(item=>item?.name===key);
  if(s)return number(s.value);
 }
 return null;
}
function corePair(home,away){
 const v=pair(teamGoalStat(home,'expectedGoals'),teamGoalStat(away,'expectedGoals'));
 if(!v)return null;
 const hc=teamGoalStat(home,'expectedGoalsConceded'),ac=teamGoalStat(away,'expectedGoalsConceded');
 if((hc!==null&&Math.abs(hc-v.a)>.01)||(ac!==null&&Math.abs(ac-v.h)>.01))return null;
 return v;
}
async function primaryReal(m){
 if(!['live','end'].includes(m.state))return null;
 if(m.so||m.liveSource){
  const value=await sofaReal(m.liveSource||m);
  if(value)return {...value,source:'Sofascore'};
  if(m.so)return null;
 }
 const urls=[teamStatsUrl(m,m.h),teamStatsUrl(m,m.a)];
 if(urls.includes(null)||urls[0]===urls[1])return null;
 const key='core3/'+m.state+'/'+m.l[1]+'/'+m.id+'/'+m.competition+'/'+m.h.id+'/'+m.a.id;
 const stored=read(key);
 if(stored){m.check='Önbellek';return stored}
 const [home,away]=await Promise.all(urls.map(url=>request(url)));
 const v=corePair(home.data,away.data);
 m.numbers=Object.keys(statLabels).map(k=>[teamGoalStat(home.data,k),teamGoalStat(away.data,k)]);
 const detail=r=>r.code+' · '+r.bytes+' B · '+r.ms+' ms · '+(teamGoalStat(r.data,'expectedGoals')??'xG yok');
 m.check='Ev '+detail(home)+' / Dep '+detail(away);
 if(!v){
  if([home,away].every(r=>teamGoalStat(r.data,'expectedGoals')!==null))m.check+=' · Veriler uyuşmadı';
  return null;
 }
 return save(key,{...v,source:'ESPN',numbers:m.numbers},m.state==='end'?0:90000);
}

const statLabels={totalShots:'Şut',shotsOnTarget:'İsabetli şut',wonCorners:'Korner',yellowCards:'Sarı kart',redCards:'Kırmızı kart',possessionPct:'Topla oynama (%)'};
const scoreHost='https://webws.365scores.com/web/';
const scoreOptions='?appTypeId=5&langId=1&timezoneName=Europe/Istanbul&';
const scoreDay=date=>scoreHost+'games/allscores/'+scoreOptions+'sports=1&competitions=78&startDate='+date+'&endDate='+date;
const scoreStats=id=>scoreHost+'game/stats/'+scoreOptions+'games='+id;
function match365(m,events){
 if(!Array.isArray(events))return null;
 const same=(x,y)=>typeof x==='string'&&typeof y==='string'&&teamKey(x)&&teamKey(x)===teamKey(y);
 const found=events.filter(e=>e.competitionId===78&&Number.isSafeInteger(e.id)&&
  Math.abs(Date.parse(e.startTime)-m.time)<60000&&same(m.h.name,e.homeCompetitor?.name)&&same(m.a.name,e.awayCompetitor?.name));
 if(found.length!==1)return null;
 const e=found[0];
 return {id:e.id,h:e.homeCompetitor.id,a:e.awayCompetitor.id};
}
function parse365(event,obj){
 if(!event||!Number.isSafeInteger(event.h)||!Number.isSafeInteger(event.a)||event.h===event.a||
 !Array.isArray(obj?.statistics)||!Array.isArray(obj?.games)||!obj.games.some(g=>g.id===event.id))return null;
 function value(id,name){
  const found=obj.statistics.filter(s=>s.competitorId===id&&s.name===name&&(s.filterId==null||s.filterId===-1));
  if(found.length!==1)return null;
  return number(String(found[0].value).replace(/%$/,''));
 }
 const v=pair(value(event.h,'Expected Goals'),value(event.a,'Expected Goals'));
 if(!v)return null;
 const hc=value(event.h,'Expected Goals Conceded'),ac=value(event.a,'Expected Goals Conceded');
 if((hc!==null&&Math.abs(hc-v.a)>.011)||(ac!==null&&Math.abs(ac-v.h)>.011))return null;
 const numbers=['Total Shots','Shots On Target','Corners','Yellow Cards','Red Cards','Possession'].map(k=>[value(event.h,k),value(event.a,k)]);
 return {...v,source:'365Scores',numbers};
}
async function extraReal(m){
 const date=day(m.time).split('-').reverse().join('/');
 const key='xg365/'+m.state+'/'+m.l[0]+'/'+m.so+'/'+m.id;
 const old=read(key);
 if(old){m.more='365Scores · Önbellek';return old}
 const url=scoreDay(date);
 let events=read(url);
 const desc=r=>'HTTP '+r.code+' · '+r.bytes+' B · '+r.ms+' ms '+r.error;
 if(!events){
  const r=await request(url);
  m.more='365Scores fikstür · '+desc(r);
  if(!Array.isArray(r.data?.games))return null;
  events=r.data.games.filter(e=>e.competitionId===78).map(e=>({id:e.id,competitionId:78,startTime:e.startTime,
   homeCompetitor:{name:e.homeCompetitor?.name,id:e.homeCompetitor?.id},awayCompetitor:{name:e.awayCompetitor?.name,id:e.awayCompetitor?.id}}));
  if(events.length)save(url,events,10*60000);
 }
 const event=match365(m,events);
 if(!event){m.more=(m.more||'365Scores')+' · Kesin eşleşme yok';return null}
 const response=await request(scoreStats(event.id));
 const x=parse365(event,response.data);
 m.more='365Scores '+event.id+' · '+desc(response)+(x?' · '+x.h+' + '+x.a:' · Doğrulanmış çift yok');
 return x?save(key,x,m.state==='end'?0:90000):null;
}
const githubBase='https://raw.githubusercontent.com/kaya8403-droid/MacXG-Android/macxg-data/snapshots/';
const githubApi='https://api.github.com/repos/kaya8403-droid/MacXG-Android/contents/snapshots/';
const backupReads=new Map();
function backupPair(m,obj,now=Date.now()){
 if(m.so||m.l[0]!==52||!['live','end'].includes(m.state))return null;
 const v=obj?.[m.state==='live'?'live':'finished']?.[m.id];
 if(!v||!Number.isSafeInteger(v.at)||v.at<m.time||v.at>now+120000)return null;
 if(m.state==='live'&&now-v.at>600000)return null;
 if(![v.h,v.a].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<100))return null;
 return {...pair(v.h,v.a),source:'GitHub · 365Scores',at:v.at};
}
function backupRequest(url){
 if(!backupReads.has(url))backupReads.set(url,request(url));
 return backupReads.get(url);
}
async function githubReal(m){
 if(m.so||m.l[0]!==52||!['live','end'].includes(m.state))return null;
 const file=day(m.time)+'.json',key='backup5/'+file+'/'+m.state+'/'+m.id;
 const saved=read(key);
 const prior=backupPair(m,saved);
 const urls=[githubBase+file+'?t='+Math.floor(Date.now()/120000),githubApi+file+'?ref=macxg-data'];
 let best=prior;
 const details=[];
 for(const url of urls){
  const r=await backupRequest(url);
  const x=backupPair(m,r.data);
  details.push('GitHub '+(url.startsWith(githubBase)?'dosya':'API')+' · HTTP '+r.code+' · '+r.bytes+' B · '+r.ms+' ms '+r.error+(x?'':' · Geçerli kayıt yok'));
  if(x&&(!best||best.at<x.at)){
   best=x;
   save(key,r.data,m.state==='end'?0:600000);
  }
  if(x&&(m.state==='end'||Date.now()-x.at<300000))break;
 }
 m.backup=details.join('\n')+(best?'\nÖlçüm '+new Date(best.at).toLocaleTimeString('tr-TR',{timeZone:'Europe/Istanbul'})+' · '+best.h+' + '+best.a:'');
 return best;
}
let skipDirectUntil=0;
async function turkeyReal(m){
 if(Date.now()>=skipDirectUntil){
  const x=await extraReal(m);
  if(x)return x;
  if(m.more?.includes('HTTP 0 '))skipDirectUntil=Date.now()+900000;
 }else m.more='365Scores · Zaman aşımından sonra yedek kullanılıyor';
 return githubReal(m);
}
async function real(m){
 if(!['live','end'].includes(m.state))return null;
 let result=await primaryReal(m);
 if(!result&&m.l[0]===52)result=await turkeyReal(m);
 if(result?.numbers)m.numbers=result.numbers;
 if(result&&m.state==='live'){
  const key='last/'+result.source+'/'+m.l[0]+'/'+m.id;
  const old=read(key);
  if(old!=null&&result.total-old>.005)m.increase=result.total-old;
  save(key,result.total,3*hour);
 }
 return result;
}
