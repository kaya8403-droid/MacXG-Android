const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=__dirname+'/../app/src/main/assets/';
const html=fs.readFileSync(path+'index.html','utf8');
let copied='',els={},interval=0;
for(const [,id] of html.matchAll(/id="(\w+)"/g))els[id]={style:{setProperty(){}},children:Array.from({length:3},()=>({setAttribute(){}}))};
const context={document:{getElementById:id=>els[id]},console,TextDecoder,atob,setInterval(){},setTimeout(f,n){if(n>110000)interval=n;return n===180?setTimeout(f,0):0},clearTimeout,
localStorage:{length:0,getItem(){return null},setItem(){},removeItem(){}},
Native:{copy(x){copied=x},get(url,id){
 let data={events:[]};
 if(url.includes('/52/scheduled'))data.events.push({id:123,startTimestamp:Math.floor(Date.now()/1000),homeTeam:{id:1,name:'Ev'},awayTeam:{id:2,name:'Dep'},status:{type:'inprogress'},homeScore:{current:1},awayScore:{current:0}});
 if(url.endsWith('/statistics'))data={statistics:[{period:'ALL',groups:[{statisticsItems:[{key:'expectedGoals',homeValue:1.4,awayValue:0.6}]}]}]};
 if(url.includes('country-channels'))data={countryChannels:{TR:[101]}};
 if(url.includes('schedule')&&url.includes('channel/'))data={channel:{name:'TOD'}};
 context.__nativeCb(id,200,Buffer.from(JSON.stringify(data)).toString('base64'));
}}};
context.window=context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path+'data.js','utf8'),context);
(async()=>{
 await vm.runInContext(html.split('<script>')[1].split('</script>')[0],context);
 assert.equal(els.live.textContent,1);assert.equal(els.max.textContent,'2,00');assert(interval>110000&&interval<=120000);
 assert.match(els.cards.innerHTML,/TOD/);assert.match(els.cards.innerHTML,/hero/);
 els.sort.children[1].onclick();assert.equal(els.max.textContent,'—');
 els.sort.children[2].onclick();assert.equal(els.max.textContent,'2,00');
 await els.diag.onclick();els.copy.onclick();assert.match(copied,/xG 2,00/);assert.match(copied,/HTTP 200/);
 els.close.onclick();assert(els.mask.hidden);
 console.log('OK — canlı kart, sıralama, yenileme, kanal, Tanı ve kopyalama');
})().catch(e=>{console.error(e);process.exitCode=1});