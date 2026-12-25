import sys; ONLY=sys.argv[1:]; sys.argv=['r.py']; exec(open('/tmp/bl/r.py').read())
import math
A=lambda w:f'any{w}'
def lay(n,W,H,parts):
    if ONLY and n not in ONLY: return
    new(W,H,30); x=0; os=[]
    for p in parts:
        if p[0]==' ': x+=p[1]; continue
        ch,f,s,y,r,c,z=p; o=letter(ch,f,s,0,y,mat(c) if c not in bpy.data.materials else bpy.data.materials[c],z,(-9,13,r),.12,.014)
        o.location.x=x-min(v[0] for v in o.bound_box); x+=width(o)+.05; os.append(o)
    k=9.6/x
    for o in os: o.location.x=(o.location.x-x/2)*k; o.location.y*=k; o.scale=(k,k,k)
    ys=[(o.location.y+min(v[1] for v in o.bound_box)*k,o.location.y+max(v[1] for v in o.bound_box)*k) for o in os]; m=(min(a for a,_ in ys)+max(b for _,b in ys))/2
    for o in os: o.location.y-=m
    cam=bpy.context.scene.camera; cam.data.type='ORTHO'; cam.data.ortho_scale=11.4; hh=max(b for _,b in ys)-min(a for a,_ in ys); S=bpy.context.scene; S.render.resolution_y=int(W*(hh+1.5)/11.4); out('on-'+n); print('SIZE',n,S.render.resolution_y)
W=1080; sp=(' ',.55)
def w(t,f,s,c,y=lambda k:0,r=lambda k:0,z=lambda k:0):
    g=lambda v,k:v(k) if callable(v) else (v[k%len(v)] if isinstance(v,(list,tuple)) else v)
    return [(ch,g(f,k),g(s,k),y(k),r(k),g(c,k),z(k)) for k,ch in enumerate(t)]
DP='#83394a'; F2='#2f7f68'; B1,B2='#2f6680','#4d8199'
lay('all',W,400,w('high',A(95),2.4,INK)+[sp]+w('street',A(95),2.4,INK))
lay('fashion',W,400,w('Unb','unb8',2.5,PLUM)+w('ox','unb8',2.5,PLUM,y=lambda k:[.12,.5][k],r=lambda k:[-3,9][k],z=lambda k:[.15,.45][k]))
lay('home',W,400,w('A',A(72),2.4,FOR)+[sp]+w('new',A(72),2.4,FOR)+[sp]+w('room',[A(95),A(120),A(150),A(150)],2.4,FOR))
lay('beauty',W,400,w('g',A(95),2.4,DP)+w('oo',A(95),2.4,ROSE,y=lambda k:[.3,.12][k],z=lambda k:.4)+w('d',A(95),2.4,DP)+[sp]+w('stuff',A(95),2.4,DP))
lay('tech',W,400,w('a',A(95),2.2,B1)+[sp]+w('better',A(120),2.3,B1,y=lambda k:k*.13,z=lambda k:k*.08))
lay('gifts',W,400,w('less',[A(150),A(120),A(95),A(72)],[2.7,2.35,2.0,1.7],CLAY)+[sp]+w('spent',A(95),2.35,INK))
lay('more',W,400,w('savings','gab',2.5,GOLD,y=lambda k:[0,.16,.04,.2,0,.16,.04][k],r=lambda k:[3,-3,2,-3,3,-3,2][k]))
lay('food',W,400,w('Dress',A(120),2.4,CLAY)+[sp]+w('up',A(120),2.4,GOLD,y=lambda k:[.35,.5][k],z=lambda k:.4))
lay('tickets',W,400,w('family',A(95),[2.5,2.05,2.3,2.5,2.5,2.4],B1)+[sp]+w('away',A(95),2.4,B1,y=lambda k:k*.1,z=lambda k:k*.06))
lay('sessions',W,400,w('big',A(120),2.4,INK)+[sp]+w('dive',A(120),2.4,B2,y=lambda k:[.35,.3,.08,-.28][k],r=lambda k:[2,-3,-8,-15][k],z=lambda k:.25))
lay('money',W,400,w('cut',[A(150),A(120),A(95)],2.4,FOR)+[sp]+w('to',A(72),2.4,FOR)+[sp]+w('fit',[A(72),A(72),A(52)],2.4,FOR))
lay('students',W,400,w('pay',A(120),2.4,PLUM)+[sp]+w('less',[A(150),A(120),A(95),A(72)],[2.4,2.05,1.75,1.45],PLUM))
lay('places',W,400,w('out',A(120),2.4,F2)+[sp]+w('there',[A(120),A(95),A(95),A(72),A(72)],[2.4,2.2,2.0,1.8,1.6],F2,y=lambda k:k*.1))
