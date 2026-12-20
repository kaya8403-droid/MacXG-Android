"""Public feed observations only. No credentials or response bodies are logged."""
import datetime, json, urllib.request, urllib.error
from zoneinfo import ZoneInfo
today=datetime.datetime.now(ZoneInfo('Europe/Istanbul')).date()
base='https://www.sofascore.com/api/v1'
def read(label,url,html=False):
    try:
        with urllib.request.urlopen(url,timeout=7) as response:
            body=response.read(4194304)
            print(label,response.status,len(body))
            if body and not html:
                return json.loads(body)
    except urllib.error.HTTPError as e:
        print(label,e.code)
    except Exception as e:
        print(label,type(e).__name__)
    return {}


import re,sys,time,subprocess,pathlib
root='https://site.api.espn.com/apis/site/v2/sports/soccer/'
core='https://sports.core.api.espn.com/v2/sports/soccer/leagues/'
def board(code):
    return read('Scoreboard '+code,root+code+'/scoreboard?dates='+today.strftime('%Y%m%d')+'&limit=500').get('events',[])
def live(e):
    return e.get('status',{}).get('type',{}).get('state')=='in'
def sample(code,e):
    c=e['competitions'][0]
    print('GAME',datetime.datetime.now(ZoneInfo('Europe/Istanbul')).isoformat(),code,e['id'],e['name'],e['status']['type'].get('shortDetail'),[t.get('score') for t in c['competitors']],flush=True)
    responses={}
    for t in c['competitors']:
        ids=[str(x) for x in (e['id'],c['id'],t['id'])]
        if not all(x.isdigit() for x in ids):return False
        url=core+code+'/events/'+ids[0]+'/competitions/'+ids[1]+'/competitors/'+ids[2]+'/statistics'
        data=read('ESPN '+t['homeAway'],url)
        responses[url]=data
        print(t['homeAway'],{s['name']:s.get('value') for g in data.get('splits',{}).get('categories',[]) for s in g['stats'] if s['name'] in ['expectedGoals','expectedGoalsConceded','totalShots']},flush=True)
    result=subprocess.run(['node','checks/live.cjs'],input=json.dumps([code,e,responses]),text=True,capture_output=True,check=True)
    print(result.stdout,flush=True)
    return 'unavailable' not in result.stdout
def candidates():
    seen=set()
    for code in ['all','aus.1','aus.w.1','jpn.1','jpn.2','kor.1','chn.1','chn.2','idn.1','tha.1','ind.1','mys.1','vnm.1','hk.1','tur.1','tur.2','ita.1','eng.1','esp.1','ger.1','fra.1']:
        events=board(code)
        print('COUNT',code,len(events),sum(live(e) for e in events))
        for e in events:
            if not live(e):continue
            league=code
            if code=='all':
                league=(e.get('leagues') or [{}])[0].get('slug') or 'all'
                print('ACTIVE',e['name'],league,e['id'])
                if not re.fullmatch('[a-z0-9.]+',league):continue
            if (league,e['id']) in seen:continue
            seen.add((league,e['id']))
            yield league,e
target=pathlib.Path('selected.json')
if len(sys.argv)==1:
    for n,(league,e) in enumerate(candidates()):
        if n>=12:break
        start=time.time()
        if sample(league,e):
            target.write_text(json.dumps([league,e['id'],start]))
            break
    if not target.exists():print('NO_LIVE_PAIR')
else:
    league,eid,start=json.loads(target.read_text())
    time.sleep(max(0,120-(time.time()-start)))
    event=next((e for e in board(league) if e['id']==eid),None)
    if event and live(event):sample(league,event)
    else:print('NOT_LIVE',eid,event and event['status']['type'])
