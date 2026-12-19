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
