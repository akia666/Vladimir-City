"""Build street footprints with a halo so adjacent 256 m tiles share the same cuts."""
import math
import shapely as g

def build_sidewalks(chunks):
    road_types={'primary','secondary','tertiary','residential','living_street','unclassified'}
    major={'primary','secondary','tertiary'}
    # Each source line belongs to one tile but may extend beyond it.
    pavement=[]; drives=[]; exclusion=[]; crossings=[]
    active=set()
    for c in list(chunks.values()):
        for b in c['buildings']:
            shape=g.Polygon(b['p'],b.get('holes',[]))
            if shape.is_valid:exclusion.append(shape)
        for a in c['areas']:
            if a['type']=='water':
                shape=g.Polygon(a['p'],a.get('holes',[]))
                if shape.is_valid:exclusion.append(shape)
        for kind,x,z in c['fixtures']:
            if kind=='crossing':crossings.append(g.Point(x,z))
        for r in c['roads']:
            typ=r['type']
            if typ in ('steps','rail','track','path','footway','pedestrian','cycleway','bridleway'):continue
            line=g.LineString(r['p'])
            radius=r['w']*.5
            drives.append(line.buffer(radius,quad_segs=5))
            if r.get('bridge') or typ not in road_types or r.get('sidewalk')=='no':continue
            x,z=r['p'][0]
            historic=math.hypot(x,z)<1550
            if typ not in major and not r.get('name') and not r.get('sidewalk'):continue
            if not historic and typ not in major and math.hypot(x,z)>6900 and not r.get('sidewalk'):continue
            width=(5.65 if r.get('name') in ('Большая Московская улица','Дворянская улица') else
                   3.25 if historic and typ in major else 2.45 if typ in major else 1.68)
            side=r.get('sidewalk')
            shape=line.buffer((radius+width)*(-1 if side=='right' else 1),single_sided=side in ('left','right'),quad_segs=5)
            if shape.is_empty:continue
            pavement.append(shape)
            l,t,u,v=shape.bounds
            for i in range(math.floor(l/256),math.floor(u/256)+1):
                for j in range(math.floor(t/256),math.floor(v/256)+1):active.add((i,j))
    trees=[g.STRtree(a) for a in (pavement,drives,exclusion,crossings)]
    def path(line):
        return [(round(x,2),round(z,2)) for x,z in line.coords]
    def parts(shape):
        if hasattr(shape,'geoms'):
            for sub in shape.geoms:yield from parts(sub)
        else:yield shape
    total=0
    for i,j in sorted(active):
        frame=g.box(i*256,j*256,i*256+256,j*256+256)
        halo=g.box(i*256-24,j*256-24,i*256+280,j*256+280)
        sets=[tree.geometries.take(tree.query(halo)) for tree in trees]
        outer,roads,blocks=[g.union_all(a,grid_size=.01) for a in sets[:3]]
        if outer.is_empty or roads.is_empty:continue
        usable=g.difference(outer,blocks,grid_size=.01)
        slab=g.difference(usable,roads,grid_size=.01)
        if slab.is_empty:continue
        c=chunks[i,j]
        for p in parts(g.intersection(slab,frame,grid_size=.01)):
            if p.geom_type!='Polygon' or p.area<.035:continue
            item={'p':path(p.exterior)[:-1]}
            if p.interiors:item['holes']=[path(r)[:-1] for r in p.interiors]
            c.setdefault('walks',[]).append(item)
        # Intersect the actual carriageway perimeter, never the artificial tile edge.
        kerbs=g.intersection(roads.boundary,usable,grid_size=.01)
        kerbs=g.line_merge(g.intersection(kerbs,frame,grid_size=.01))
        g.prepare(roads)
        ramps=[]
        for ln in parts(kerbs):
            if ln.geom_type!='LineString' or ln.length<.23:continue
            pts=path(ln)
            a,b=max(zip(pts,pts[1:]),key=lambda v:math.dist(*v))
            d=math.dist(a,b)
            if d==0:continue
            # Put sidewalk on the right of every directed polyline.
            if g.contains_xy(roads,(a[0]+b[0])/2+.06*(b[1]-a[1])/d,(a[1]+b[1])/2-.06*(b[0]-a[0])/d):pts.reverse()
            c.setdefault('kerbs',[]).append(pts)
            total+=ln.length
        for crossing in sets[3]:
            # Lower both sides nearest a mapped crossing point.
            for ln in parts(g.line_merge(g.intersection(roads.boundary,crossing.buffer(14)))):
                if ln.geom_type!='LineString' or ln.length<1:continue
                q=ln.interpolate(ln.project(crossing))
                if q.distance(frame)<4 and q.distance(slab)<.08:
                    ramps.append((round(q.x,2),round(q.y,2)))
        if ramps:c['ramps']=ramps
    print('Kerb length, km',round(total/1000,1),'tiles',len(active),flush=True)
