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

read('Web','https://www.sofascore.com/tr',True)
read('Daily',base+'/unique-tournament/52/scheduled-events/'+str(today))
esp=read('ESPN','https://site.api.espn.com/apis/site/v2/sports/soccer/tur.1/scoreboard?dates='+today.strftime('%Y%m%d'))
print('ESPN events',len(esp.get('events',[])))
data=read('Live',base+'/sport/football/events/live')
ids=[e['id'] for e in data.get('events',[]) if e.get('tournament',{}).get('uniqueTournament',{}).get('id') in (52,98,17,8,23,35,34,7,679,17015) and isinstance(e.get('id'),int)]
print('Selected live',len(ids))
for i in ids[:2]:
    s=read('Statistics',base+'/event/'+str(i)+'/statistics')
    found=any(t.get('key')=='expectedGoals' and t.get('homeValue') is not None and t.get('awayValue') is not None for p in s.get('statistics',[]) if p.get('period')=='ALL' for g in p.get('groups',[]) for t in g.get('statisticsItems',[]))
    print('Actual xG',found)
    if found:
        break


import subprocess
root='https://site.api.espn.com/apis/site/v2/sports/soccer/'
core='https://sports.core.api.espn.com/v2/sports/soccer/leagues/'
def test_game(league,e):
    c=e['competitions'][0]
    responses={}
    for t in c['competitors']:
        ids=[str(x) for x in (e['id'],c['id'],t['id'])]
        if not all(x.isdigit() for x in ids):return
        url=core+league+'/events/'+ids[0]+'/competitions/'+ids[1]+'/competitors/'+ids[2]+'/statistics'
        responses[url]=read('ESPN '+t['homeAway'],url)
    if league=='tur.1':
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
    subprocess.run(['node','tests/replay.cjs'],input=json.dumps([league,e,responses]),text=True,check=True)
yesterday=today-datetime.timedelta(days=1)
for league in ('ita.1','tur.1','eng.1','esp.1','ger.1','fra.1'):
    board=read('Board '+league,root+league+'/scoreboard?dates='+yesterday.strftime('%Y%m%d'))
    finished=[m for m in board.get('events',[]) if m.get('status',{}).get('type',{}).get('state')=='post']
    for m in finished[:1]:
        test_game(league,m)
    for m in finished[1:]:
        if str(m.get('id'))=='401874813':test_game(league,m)
