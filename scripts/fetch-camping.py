"""python scripts/fetch-camping.py [overpass.json]  # requests, shapely"""
from pathlib import Path
import sys, json, requests, re, unicodedata
from shapely.geometry import shape, Point
from shapely.prepared import prep

base = Path(__file__).parent
query = '''[out:json][timeout:120];area["ISO3166-1"="VN"][admin_level=2]->.vn;
(nwr["tourism"~"^(camp_site|caravan_site|camp_pitch|picnic_site)$"](area.vn);
nwr["name"~"camping|glamping|cắm trại|campground|khu dã ngoại",i](area.vn);
nwr["motorhome"="yes"]["amenity"="parking"](area.vn););out center tags;'''
if len(sys.argv)>1:
    data=json.loads(Path(sys.argv[1]).read_bytes())
else:
    res=requests.get('https://overpass-api.de/api/interpreter',params={'data':query},timeout=150)
    res.raise_for_status()
    data=res.json()
if data.get('remark') or not data['elements']:
    raise ValueError('Incomplete OSM response')

def slug(name):
    text=unicodedata.normalize('NFD',name.lower().replace('đ','d'))
    return re.sub('[^a-z]','',text)

names={slug(p['province']):p['province'] for p in json.loads((base.parent/'public/data/fuel.json').read_bytes())['places'] if p['province']}
repo='thanglequoc/vietnamese-provinces-database'
tree=requests.get('https://api.github.com/repos/'+repo+'/git/trees/master?recursive=1',timeout=60).json()['tree']
regions={}
for f in tree:
    path=f['path']
    if not path.endswith('/province.geojson') or 'geojson_11Mar2026' not in path: continue
    key=slug(path.split('/')[-2]).removeprefix('tinh').removeprefix('thudo')
    geo=requests.get('https://raw.githubusercontent.com/'+repo+'/master/'+path,timeout=60).json()
    regions[names[key]]=prep(shape(geo['features'][0]['geometry']))
assert len(regions)==34
fields='name name:vi name:en tourism access fee drinking_water toilets shower internet_access power_supply tents caravans backcountry addr:street addr:district addr:city opening_hours shop amenity motorhome'.split()
glamp=json.loads((base/'raw/camp-glamptrip.json').read_bytes())
points={}
for entry in glamp['items']:
    pt=Point(entry['lng'], entry['lat'])
    nearest=min(regions, key=lambda key: regions[key].context.distance(pt))
    if regions[nearest].context.distance(pt)<0.008: points[entry['url']]=nearest
(base/'raw/camp-provinces.json').write_text(json.dumps(points,ensure_ascii=False,indent=2),encoding='utf8')
items=[]
for row in data['elements']:
    loc=row.get('center',row)
    pt=Point(loc['lon'],loc['lat'])
    province=next((name for name,poly in regions.items() if poly.covers(pt)),None)
    if not province:
        nearest=min(regions, key=lambda key: regions[key].context.distance(pt))
        if regions[nearest].context.distance(pt) < 0.008: province=nearest
    tags={k:v for k,v in row['tags'].items() if k in fields}
    items.append(dict(id=row['type']+'/'+str(row['id']),lat=pt.y,lng=pt.x,province=province,tags=tags))
(base/'raw/camp-osm.json').write_text(json.dumps(dict(updatedAt=data['osm3s']['timestamp_osm_base'],items=items),ensure_ascii=False,indent=2),encoding='utf8')
