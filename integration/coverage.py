import json,urllib.request,urllib.error,datetime
from zoneinfo import ZoneInfo
def get(path):
    url='https://webws.365scores.com/web/'+path.split('?')[0]+'?appTypeId=5&langId=1&timezoneName=Europe/Istanbul&'+path.split('?')[1]
    try:
        with urllib.request.urlopen(url,timeout=12) as r:
            b=r.read(4194304)
            print('HTTP',path,r.status,len(b))
            return json.loads(b)
    except Exception as ex:
        print('Failed',path,str(ex)[:90])
        return {}
d=datetime.datetime.now(ZoneInfo('Europe/Istanbul')).strftime('%d/%m/%Y')
games=get('games/allscores/?sports=1&competitions=78&startDate='+d+'&endDate='+d).get('games',[])
print('COUNT',len(games))
for e in games:
    if e.get('competitionId')!=78:continue
    print('GAME',e['id'],e['startTime'],e['homeCompetitor']['name'],e['awayCompetitor']['name'],e.get('gameTime'),e.get('statusGroup'))
    if e.get('statusGroup')==1 or 'corum' in e['awayCompetitor']['name'].lower():
        print('IDS',e['homeCompetitor']['id'],e['awayCompetitor']['id'])
        obj=get('game/stats/?games='+str(int(e['id'])))
        print('KEYS',list(obj),str(obj.get('statisticsFilters'))[:500])
        stats=obj.get('statistics',[])
        print('STATS',len(stats),str(stats[:1])[:600])
        for i in stats:
            if 'expected' in str(i).lower() or 'xg' in str(i).lower():print('XG',str(i)[:700])
        break
