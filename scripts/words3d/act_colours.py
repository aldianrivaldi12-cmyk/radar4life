# The words that act (25 December: Anybody and Unbounded, OFL) in fresh tones with a thin shine (26 December). python3 act.py [names]
import sys; WANT=sys.argv[1:]; exec(open('/tmp/bl/soft.py').read().replace("import sys; J=sys.argv[1:]","import sys; J=[]"))
def A(w): return f'any{w}'
A95,A120,A150,A72,A52=A(95),A(120),A(150),A(72),A(52); sp=(' ',.55)
def w(t,f,s,c,y=lambda k:0,r=lambda k:0,z=lambda k:0):
    g=lambda v,k:v(k) if callable(v) else (v[k%len(v)] if isinstance(v,(list,tuple)) else v)
    return [(ch,g(f,k),g(s,k),y(k),r(k),g(c,k),z(k)) for k,ch in enumerate(t)]
def lay(n,parts,W=1080,sm=22,pre='of',edge=.055):
    if WANT and n not in WANT: return
    S=new(W,520,sm); pl=[o for o in bpy.data.objects if o.type=='MESH'][0]; L=[o for o in bpy.data.objects if o.type=='LIGHT'][0]; L.data.size=3; L.data.energy=1000; L.location=(-6,9,9); L.rotation_euler=(Vector((0,0,0))-L.location).to_track_quat('-Z','Y').to_euler(); S.world.node_tree.nodes['Background'].inputs[1].default_value=.62
    b=bpy.data.lights.new('box','AREA'); b.shape='RECTANGLE'; b.size=9; b.size_y=1.6; b.energy=260; q=bpy.data.objects.new('box',b); q.location=(-1,7.5,6); q.rotation_euler=(Vector((0,0,0))-q.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(q)
    M={}; os=[]
    def make(bev,ext,gap):
        x=0
        for i,p in enumerate(parts):
            if p[0]==' ': x+=p[1]; continue
            ch,f,s,y,r,c,z=p
            cu=bpy.data.curves.new(ch,'FONT'); cu.body=ch; cu.font=bpy.data.fonts.load(f'/tmp/bl/{f}.ttf',check_existing=True); cu.size=s; cu.extrude=ext; cu.bevel_depth=bev; cu.bevel_resolution=5; cu.resolution_u=24
            o=bpy.data.objects.new(ch,cu); S.collection.objects.link(o); cu.materials.append(M.setdefault(c,None) or M.update({c:gloss(c)}) or M[c]); o.rotation_euler=[R(a) for a in(-9,12,r)]; bpy.context.view_layer.update()
            lo=min(v[0] for v in o.bound_box); hi=max(v[0] for v in o.bound_box); o.location=(x-lo,y,z); x+=hi-lo+gap; os.append(o)
        return x
    x=make(.02,.2,.16); k=9.6/x
    for o in os: bpy.data.objects.remove(o)
    os.clear(); x=make(edge/k*.75,.42/k,.16); k=9.6/x
    dg=bpy.context.evaluated_depsgraph_get()
    for o in list(os):  # some of these fonts wind the other way round, and then the light falls on the inside
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); f=max(me.polygons,key=lambda f:f.area if f.center.z>0 and abs(f.normal.z)>.9 else 0)
        if f.normal.z<0: me.flip_normals()
        n_=bpy.data.objects.new(o.name,me); S.collection.objects.link(n_); n_.location=o.location; n_.rotation_euler=o.rotation_euler; os[os.index(o)]=n_; bpy.data.objects.remove(o)
    for o in os: o.location.x=(o.location.x-x/2)*k; o.location.y*=k; o.location.z*=k*.6; o.scale=(k,k,k)
    bpy.context.view_layer.update(); ys=[(o.matrix_world@Vector(v)).y for o in os for v in o.bound_box]; zs=[(o.matrix_world@Vector(v)).z for o in os for v in o.bound_box]; m=(min(ys)+max(ys))/2
    for o in os: o.location.y-=m
    pl.location.z=min(zs)-.05
    cam=S.camera; cam.data.type='ORTHO'; cam.data.sensor_fit='HORIZONTAL'; cam.data.ortho_scale=11.4; S.render.resolution_y=int(W*(max(ys)-min(ys)+1.9)/11.4); out(f'{pre}-{n}'); pl.hide_render=True; out(f'{pre}L-{n}')

G,Y,B,T='#0a9464','#eaa61e','#1f63b8','#dc5630'
def mix(n):
    st=[(10,148,100),(8,142,150),(31,99,184)]; r=[]
    for k in range(n):
        t=2*k/max(1,n-1); a=min(1,int(t)); f=t-a; r.append('#%02x%02x%02x'%tuple(round(st[a][q]*(1-f)+st[a+1][q]*f) for q in range(3)))
    return r
def four(st,th,sa,ki,fr,ne,pe,o):
    L=lambda n,p:lay(n,p,W=900,sm=18,pre='d'+st)
    L('sales',w('the',A72,1.5,th)+[sp]+w('sales',[A150,A120,A95,A72,A52],[2.5,2.15,1.8,1.5,1.2],sa))
    L('kids',w('kids',A95,2.4,ki,y=lambda k:[0,.34,.04,.26][k],r=lambda k:[6,-5,4,-7][k],z=lambda k:[.1,.4,.1,.3][k])+[sp]+w('free',A95,2.4,fr))
    L('near',w('near','unb8',[1.35,1.75,2.25,2.9],ne,z=lambda k:[-.3,0,.3,.7][k]))
    L('fuel',w('petr',A95,2.4,pe[:4] if isinstance(pe,list) else pe)+w('o',A150,2.4,o,z=lambda k:.35)+w('l',A95,2.4,pe[-1] if isinstance(pe,list) else pe))
four('1',Y,G,G,Y,[G,G,G,Y],G,Y)
four('2',T,T,G,G,B,B,B)
m8=mix(8); m6=mix(6); four('3',m8[:3],m8[3:],m8[:4],m8[4:],mix(4),m6[:4]+[m6[5]],m6[4])
