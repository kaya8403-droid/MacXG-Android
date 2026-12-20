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


# Check a live ESPN match first, otherwise a completed fixture, without
# treating an estimate, a shot count or missing data as measured xG.
def inspect_summary(league,board):
    import re
    events=board.get('events',[])
    fixture=next((e for state in ('in','post') for e in events
                  if e.get('status',{}).get('type',{}).get('state')==state),None)
    if not fixture:
        print('Detail unavailable',league)
        return
    eid=str(fixture.get('id',''))
    if not eid.isdigit():
        return
    print('Fixture',league,eid,fixture.get('name'),fixture['status']['type']['state'])
    obj=read('Summary '+league,root+league+'/summary?event='+eid)
    if not obj:
        return
    def walk(x,path=''):
        if isinstance(x,dict):
            for key,value in x.items():
                if re.search(r'expected[ _-]*goals?|^xg$',key,re.I):
                    print('xG key',path,key,str(value)[:50])
                if isinstance(value,str) and re.fullmatch(r'expected[ _-]*goals?(?: \(xG\))?|xg',value,re.I):
                    print('xG label',path,key,value,x.get('displayValue'))
                if isinstance(value,(list,dict)):
                    walk(value,path+'/'+key)
        elif isinstance(x,list):
            for i,item in enumerate(x):
                walk(item,path+'/'+str(i))
    walk(obj)
    for team in obj.get('boxscore',{}).get('teams',[]):
        stats=team.get('statistics',[])
        print('Team stats',team.get('team',{}).get('displayName'),
              ','.join(str(t.get('name')) for t in stats))
root='https://site.api.espn.com/apis/site/v2/sports/soccer/'
# Yesterday's results are available even before the first kickoff today.
def check_teams(league, board):
    events=board.get('events',[])
    e=next((m for m in events if m.get('status',{}).get('type',{}).get('state')=='post'),None)
    if not e:
        return
    print('Finished',e['name'],e['id'])
    c=e['competitions'][0]
    for t in c['competitors']:
        ids=[str(x) for x in (e['id'],c['id'],t['id'])]
        if not all(x.isdigit() for x in ids):continue
        url='https://sports.core.api.espn.com/v2/sports/soccer/leagues/'+league+'/events/'+ids[0]+'/competitions/'+ids[1]+'/competitors/'+ids[2]+'/statistics'
        data=read('Core '+t['homeAway'],url)
        print('Structure',list(data.keys()))
        for category in data.get('splits',{}).get('categories',[]):
            print('Stats',category.get('name'),[s.get('name') for s in category.get('stats',[])])
            for stat in category.get('stats',[]):
                if 'expected' in str(stat.get('name')).lower():
                    print('Expected',t['team']['displayName'],stat)
yesterday=today-datetime.timedelta(days=1)
for league in ('ita.1','tur.1','eng.1'):
    board=read('Board '+league,root+league+'/scoreboard?dates='+yesterday.strftime('%Y%m%d'))
    inspect_summary(league,board)
    check_teams(league,board)
