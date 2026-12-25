"""Build metric 256m tiles from Vladimir Oblast OSM; run via node scripts/osm.mjs."""
from collections import defaultdict
from pathlib import Path
import math, json, statistics, sys
import osmium as osm
import shapely as geo
from shapely.affinity import affine_transform

file = sys.argv[1]
test = '--center' in sys.argv
scale = 111600*math.cos(math.radians(56.13))
def project(shape):
    return affine_transform(shape,[scale,0,0,-111340,-scale*40.398,111340*56.13])
wkb = osm.geom.WKBFactory()
def polygons(shape):
    if shape.geom_type=='Polygon':
        yield shape
    elif hasattr(shape,'geoms'):
        for sub in shape.geoms:
            yield from polygons(sub)
def areas():
    return osm.FileProcessor(file).with_locations().with_areas()
def administrative():
    for obj in areas().with_filter(osm.filter.EntityFilter(osm.osm.AREA)).with_filter(osm.filter.KeyFilter('boundary')):
        if obj.orig_id()==389677 and not obj.from_way():
            return project(geo.from_wkb(wkb.create_multipolygon(obj)))
    raise RuntimeError('Missing city district relation')
city = administrative()
assert city.is_valid and city.contains(geo.Point(0,0))
print('District (km2)',city.area/1e6,city.bounds,flush=True)
clip = geo.box(-1024,-1024,1024,1024) if test else city.buffer(128)
geo.prepare(clip)
x0,z0,x1,z1=clip.bounds
bounds = geo.box(40.398+x0/scale,56.13-z1/111340,40.398+x1/scale,56.13-z0/111340)
geo.prepare(bounds)
out=Path('public')
(out/'c').mkdir(exist_ok=True,parents=True)
chunks=defaultdict(lambda:dict(buildings=[],roads=[],trees=[],areas=[],signals=[],fixtures=[]))
known=defaultdict(list)
streets=defaultdict(list)
lines=[]
def tile(x,z):
    return int(x//256),int(z//256)
def key(t):
    return '%d_%d'%t
def coords(ring):
    return [(round(x,2),round(z,2)) for x,z in ring.coords]
def poly(shape):
    item=dict(p=coords(shape.exterior)[:-1])
    if shape.interiors:
        item['holes']=[coords(r)[:-1] for r in shape.interiors]
    return item
def number(x):
    try:
        n=float(x.replace(',','.').rstrip(' m'))
        return n if 0<n<500 else None
    except (ValueError,AttributeError):
        return None
def building(shape,tags,oid):
    typ=tags['building']
    if typ in ('no','construction','ruins','demolished','roof','proposed') or shape.area<1: return
    k=tile(*shape.centroid.coords[0])
    h=number(tags.get('height'))
    levels=number(tags.get('building:levels'))
    b=dict(**poly(shape),type=typ,estimated=not h,h=h,id=oid)
    if levels:
        b['levels']=levels
        b['h']=h or round(levels*3.1+0.8,1)
    if b['h']:known[k,typ].append(b['h'])
    for prop,tag in [('name','name'),('roof','roof:shape'),('material','building:material'),
                     ('colour','building:colour'),('roofColour','roof:colour'),('year','start_date'),
                     ('year','building:year'),('colour','building:color'),('roofColour','roof:color')]:
        if tag in tags and prop not in b:b[prop]=tags[tag]
    chunks[k]['buildings'].append(b)
def area(shape,typ):
    a,b,c,d=shape.bounds
    for i in range(int(a//256),int(c//256)+1):
        for j in range(int(b//256),int(d//256)+1):
            box=geo.box(i*256,j*256,i*256+256,j*256+256)
            for part in polygons(geo.set_precision(shape.intersection(box),0.01)):
                if part.area>0.5:
                    chunks[i,j]['areas'].append(dict(type=typ,**poly(part)))
widths={'motorway':10,'trunk':10,'primary':9,'secondary':8,'tertiary':7,'residential':5.5,'living_street':4,'unclassified':5,'service':3.5,'track':3,'rail':2,'footway':1.8,'steps':1.8,'path':1.2,'cycleway':2,'pedestrian':5,'bridleway':2,'busway':3.5,'road':5}
bridges=[]
def road(shape,tags,typ):
    name=tags.get('name')
    base=typ.removesuffix('_link')
    lanes=number(tags.get('lanes'))
    width=number(tags.get('width')) or (lanes*3.25 if lanes else 4 if typ.endswith('_link') else widths[base])
    obj=dict(type=typ,w=min(40,width))
    side=tags.get('sidewalk')
    if side in ('no','both','left','right','yes','separate'):
        if tags.get('oneway')=='-1':side={'left':'right','right':'left'}.get(side,side)
        obj['sidewalk']=side
    if name:obj['name']=name
    if tags.get('oneway') in ('-1','yes','true','1') or tags.get('junction')=='roundabout':obj['oneway']=True
    if tags.get('trolley_wire') in ('yes','forward'):
        obj['wire']='both' if not obj.get('oneway') and tags.get('trolley_wire')=='yes' else 'single'
    if tags.get('oneway')=='-1':shape=shape.reverse()
    if name and base!='rail':
        streets[name].append((shape.length,*shape.interpolate(.5,normalized=True).coords[0]))
    if base in ['motorway','primary','secondary','tertiary','trunk','residential','unclassified','living_street','pedestrian']:
        lines.append([round(v) for p in shape.simplify(1.5).coords for v in p])
    points=coords(shape.segmentize(80))
    count=number(tags.get('step_count'))
    if typ=='steps' and count:obj['steps']=int(count)
    if tags.get('bridge') not in (None,'no','false','0'):
        obj['bridge']=True
        bridges.append((points,obj))
    elif typ=='steps':
        split(points,obj,profile(points))
    else:
        split(points,obj)
def profile(p):
    s=[0]
    for a,b in zip(p,p[1:]):s.append(s[-1]+math.dist(a,b))
    return dict(p=p,s=s)
def split(points,obj,profile=None,start=0):
    last=None

    for idx,(a,b) in enumerate(zip(points,points[1:])):
        if a==b:continue
        k=tile((a[0]+b[0])/2,(a[1]+b[1])/2)
        if k!=last:
            section=dict(p=[a,b],**obj)
            if profile:
                section.update(profile=profile,offset=profile['s'][start+idx])

            chunks[k]['roads'].append(section)
            last=k
        else:chunks[k]['roads'][-1]['p'].append(b)
def bridge_profiles():
    # Follow only unbranched continuations and preserve original way directions.
    ends=defaultdict(list)
    def endpoint(i,p):
        obj=bridges[i][1]
        return p,obj['type'].removesuffix('_link')
    for i,(p,_) in enumerate(bridges):
        for pt in (p[0],p[-1]):ends[endpoint(i,pt)].append(i)
    used=set()
    for i,(p,_) in enumerate(bridges):
        if i in used:continue
        chain=[(i,p)]
        used.add(i)
        for left in [False,True]:
            while True:
                j,seg=chain[0 if left else -1]
                pt=seg[0 if left else -1]
                neighbours=ends[endpoint(j,pt)]
                if len(neighbours)!=2:break
                k=next((k for k in neighbours if k not in used),None)
                if k is None:break
                a=bridges[k][0]
                if a[-1 if left else 0]!=pt:a=a[::-1]
                chain.insert(0 if left else len(chain),(k,a))
                used.add(k)
        track=[chain[0][1][0]]+[v for _,seg in chain for v in seg[1:]]
        forward,back=profile(track),profile(track[::-1])
        start=0
        for k,seg in chain:
            pts,obj=bridges[k]
            if pts==seg:split(pts,obj,forward,start)
            else:split(pts,obj,back,len(track)-start-len(seg))
            start+=len(seg)-1
def land(t):
    natural=t.get('natural')
    use=t.get('landuse')
    if natural in ['water','bay'] or t.get('waterway')=='riverbank' or use in ['reservoir','basin']:return 'water'
    if t.get('amenity')=='parking' or t.get('place')=='square' or t.get('area:highway') or t.get('highway')=='pedestrian' and t.get('area')=='yes':return 'parking'
    if natural=='wood' or use=='forest':return 'forest'
    if t.get('leisure') in ['park','garden','recreation_ground']:return 'park'
    if use in ['grass','meadow','village_green','cemetery','orchard'] or natural in ['grassland','scrub','heath']:return 'grass'
brands={v.casefold().replace('ё','е').replace(' ',''):v for v in ["Пятёрочка","Магнит","Магнит Косметик","Бристоль","Красное & Белое","Перекрёсток","Лента","ВкусВилл","Дикси","Fix Price","DNS","М.Видео","OZON","Wildberries","Яндекс Маркет","Сбербанк","ВТБ"]}
brands.update({'красноеибелое':'Красное & Белое','сбер':'Сбербанк','озон':'OZON','вайлдберриз':'Wildberries'})
shops=[]
labels={'cafe':'КАФЕ','bakery':'ПЕКАРНЯ','restaurant':'РЕСТОРАН','books':'КНИГИ','pharmacy':'АПТЕКА','florist':'ЦВЕТЫ','clothes':'ОДЕЖДА','shoes':'ОБУВЬ','hairdresser':'ПАРИКМАХЕРСКАЯ','supermarket':'ПРОДУКТЫ','convenience':'ПРОДУКТЫ','fast_food':'ЗАКУСОЧНАЯ','optician':'ОПТИКА','bar':'БАР','bank':'БАНК','jewelry':'ЮВЕЛИРНЫЙ','coffee':'КОФЕ','pastry':'КОНДИТЕРСКАЯ','ice_cream':'МОРОЖЕНОЕ','pub':'ПАБ','museum':'МУЗЕЙ'}
errors=0
for obj in areas().with_filter(osm.filter.KeyFilter('building','highway','railway','natural','landuse','leisure','amenity','place','waterway','area:highway','shop','tourism')):
    t=obj.tags
    if obj.is_node():
        prop='trees' if t.get('natural')=='tree' else 'signals' if t.get('highway')=='traffic_signals' else None
        amenity=t.get('amenity')
        fixture=amenity if amenity in ('bench','waste_basket') else t.get('highway') if t.get('highway') in ('bus_stop','crossing') else None
        label=labels.get(t.get('shop') or amenity or t.get('tourism'))
        if (t.get('shop') and t.get('shop') not in ('vacant','no','closed')) or amenity in ('bank','post_office'):
            for tag in ('brand','name'):
                match=brands.get(t.get(tag,'').casefold().replace('ё','е').replace(' ',''))
                if match:
                    label=match
                    break
        if not prop and not fixture and not label:continue
        x=round((obj.location.lon-40.398)*scale,2)
        z=round((56.13-obj.location.lat)*111340,2)
        if not geo.contains_xy(clip,x,z):continue
        if prop:chunks[tile(x,z)][prop].append((x,z))
        if fixture:chunks[tile(x,z)]['fixtures'].append([fixture,x,z])
        if label:shops.append((x,z,label))
        continue
    if obj.is_relation():continue
    if obj.is_way():
        typ=t.get('highway') or ('rail' if t.get('railway') in ('rail','light_rail','tram','narrow_gauge') else None)
        if not typ or typ.removesuffix('_link') not in widths or t.get('area')=='yes' or t.get('tunnel')=='yes':continue
    else:
        typ='building' if 'building' in t else land(t)
        if not typ:continue
    try:
        shape=geo.from_wkb(wkb.create_linestring(obj) if obj.is_way() else wkb.create_multipolygon(obj))
        if not bounds.intersects(shape):continue
        shape=project(shape)
        if not clip.intersects(shape):continue
        if obj.is_way():
            for line in geo.get_parts(shape.intersection(clip)):
                if line.geom_type=='LineString' and line.length>0.05:road(line,t,typ)
        else:
            if not shape.is_valid:shape=geo.make_valid(shape)
            if typ=='building':
                for p in polygons(shape):
                    if clip.intersects(p):building(p,t,('w' if obj.from_way() else 'r')+str(obj.orig_id()))
            else:
                for p in polygons(shape.intersection(clip)):area(p,typ)
    except (RuntimeError,geo.GEOSException,osm.InvalidLocationError) as e:
        # Regional extracts occasionally truncate ways along their outer edge.
        if obj.is_way() and not any(bounds.contains(geo.Point(n.location.lon,n.location.lat)) for n in obj.nodes if n.location.valid()):
            continue
        errors+=1
        if errors<5: print(obj.id,e,flush=True)
bridge_profiles()
from sidewalks import build_sidewalks
build_sidewalks(chunks)
print('Output tiles',len(chunks),'errors',errors,flush=True)
print('Metadata',{k:sum(k in b for c in chunks.values() for b in c['buildings']) for k in ['material','colour','roofColour','year']})
print('Bridges',len(bridges),'steps',sum(r['type']=='steps' for c in chunks.values() for r in c['roads']),flush=True)
defaults={'apartments':16,'office':13,'commercial':8,'school':11,'hospital':15,'industrial':8,'warehouse':7,'house':5.5,'detached':5.5,'church':15,'cathedral':18,'gatehouse':15,'garage':3,'garages':3,'shed':3,'hut':3,'retail':5,'kiosk':3}
def save(path,data):
    raw=json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode('utf8')
    if not path.exists() or path.read_bytes()!=raw:
        tmp=path.with_suffix('.partial')
        tmp.write_bytes(raw)
        tmp.replace(path)
buildings=[b for c in chunks.values() for b in c['buildings']]
tree=geo.STRtree([geo.Polygon(b['p'],b.get('holes',[])) for b in buildings])
for x,z,label in shops:
    point=geo.Point(x,z)
    for idx in tree.query(point,predicate='within'):
        buildings[idx].setdefault('shops',[]).append((x,z,label))
print('Buildings with tagged shops',sum('shops' in b for b in buildings))
for k,data in sorted(chunks.items(),key=lambda item: math.hypot(*item[0])):
    i,j=k
    for b in data['buildings']:
        if not b['h']:
            typ=b['type']
            heights=[v for a in range(i-1,i+2) for d in range(j-1,j+2) for v in known.get(((a,d),typ),[])]
            b['h']=round(statistics.median(heights),1) if heights else defaults.get(typ,6)
    save(out/'c'/(key(k)+'.json'),data)
names=[]
for name,segments in sorted(streets.items()):
    # Prefer the main city for names repeated in outlying neighbourhoods.
    nearest=min(math.hypot(x,z) for _,x,z in segments)
    _,x,z=max(seg for seg in segments if math.hypot(*seg[1:])<nearest+1800)
    names.append(dict(name=name,x=round(x,2),z=round(z,2)))
save(out/'index.json',dict(chunks=sorted(map(key,chunks)),streets=names,lines=lines,boundary=[poly(p) for p in polygons(city.simplify(2))]))
print('Street names',len(names),'lines',len(lines),{k:sum(len(c.get(k,[])) for c in chunks.values()) for k in next(iter(chunks.values()))})



