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
        print(t['homeAway'],{s['name']:s.get('value') for g in data.get('splits',{}).get('categories',[]) for s in g['stats'] if s['name'] in ['expectedGoals','expectedGoalsConceded','totalShots','shotsOnTarget','wonCorners','yellowCards','redCards','possessionPct']},flush=True)
    if code=='tur.1':
        summary=read('Summary',root+code+'/summary?event='+str(e['id']))
        for side in summary.get('boxscore',{}).get('teams',[]):
            print('BOX',side['team']['displayName'],{s['name']:s.get('displayValue') for s in side.get('statistics',[]) if s['name'] in ['expectedGoals','totalShots','shotsOnTarget','wonCorners','yellowCards','redCards','possessionPct']})
    if code=='tur.1':
        local=datetime.datetime.fromisoformat(e['date'].replace('Z','+00:00')).astimezone(ZoneInfo('Europe/Istanbul'))
        date=local.strftime('%d/%m/%Y')
        base365='https://webws.365scores.com/web/'
        opts='?appTypeId=5&langId=1&timezoneName=Europe/Istanbul&'
        url=base365+'games/allscores/'+opts+'sports=1&competitions=78&startDate='+date+'&endDate='+date
        events=[g for g in read('365 board',url).get('games',[]) if g.get('competitionId')==78]
        responses[url]={'games':events}
        for game in events:
            start=datetime.datetime.fromisoformat(game['startTime'].replace('Z','+00:00'))
            if abs((start-local).total_seconds())<60 and isinstance(game.get('id'),int):
                stats=base365+'game/stats/'+opts+'games='+str(game['id'])
                responses[stats]=read('365 stats',stats)
                print('NAMES',game['homeCompetitor']['name'],game['awayCompetitor']['name'],game['id'])
                print('XG',[(x['competitorId'],x['value'],x.get('filterId')) for x in responses[stats].get('statistics',[]) if x['name']=='Expected Goals'])
    result=subprocess.run(['node','checks/live.cjs'],input=json.dumps([code,e,responses]),text=True,capture_output=True,check=True)
    print(result.stdout,flush=True)
    return 'unavailable' not in result.stdout
def candidates():
    import unicodedata
    def key(e):
        return unicodedata.normalize('NFKD',e['name'].lower()).encode('ascii','ignore').decode()
    games=board('tur.1')
    for e in games:
        print('TR',e['name'],e['status']['type'].get('shortDetail'))
        if e['status']['type'].get('state')=='post':sample('tur.1',e)
    preferred=[e for e in games if live(e) and 'corum' in key(e) and 'gencler' in key(e)]
    if preferred:
        yield 'tur.1',preferred[0]
        return
    for e in games:
        if live(e):
            yield 'tur.1',e
    if any(live(e) for e in games):return
    # ESPN's combined scoreboard also includes games outside the app's ten leagues.
    active=[e for e in board('all') if live(e)]
    print('COUNT live',len(active))
    for e in active:
        if str(e.get('id','')).isdigit():
            yield 'all',e
target=pathlib.Path('selected.json')
if len(sys.argv)==1:
    for n,(league,e) in enumerate(candidates()):
        if n>=5:break
        start=time.time()
        found=sample(league,e)
        if found or not target.exists():
            target.write_text(json.dumps([league,e['id'],start]))
        if found:break
    if not target.exists():print('NO_LIVE_GAME')
else:
    league,eid,start=json.loads(target.read_text())
    time.sleep(max(0,120-(time.time()-start)))
    event=next((e for e in board(league) if e['id']==eid),None)
    if event and live(event):sample(league,event)
    else:print('NOT_LIVE',eid,event and event['status']['type'])
