#!/bin/sh
# Downloads the raw sightings and depth data into the folder given as $1.
set -e
mkdir -p "$1"
curl -fsS -g -o "$1/depth30s.csv" "https://coastwatch.pfeg.noaa.gov/erddap/griddap/ETOPO_2022_v1_15s.csvp?z%5B(18.7):2:(22.5)%5D%5B(-160.6):2:(-154.6)%5D"
python3 - "$1" <<'P'
import json,sys,urllib.request,urllib.parse
G='POLYGON((-160.6 18.7,-154.6 18.7,-154.6 22.5,-160.6 22.5,-160.6 18.7))'
def get(path,p): return json.load(urllib.request.urlopen('https://api.obis.org/v3/'+path+'?'+urllib.parse.urlencode(p),timeout=180))['results']
for name,who in(('obis',{'scientificname':'Megaptera novaeangliae'}),('toothed',{'taxonid':148723})):
    rows=[];after=None
    while True:
        p={**who,'geometry':G,'size':10000,'fields':'id,decimalLatitude,decimalLongitude,eventDate,coordinateUncertaintyInMeters,dataset_id'}
        if after:p['after']=after
        r=get('occurrence',p)
        if not r:break
        rows+=r;after=r[-1]['id']
    json.dump(rows,open(f'{sys.argv[1]}/{name}.json','w'));print(name,len(rows))
json.dump({'results':get('dataset',{'scientificname':'Megaptera novaeangliae','geometry':G,'size':200})},open(sys.argv[1]+'/datasets.json','w'))
P
