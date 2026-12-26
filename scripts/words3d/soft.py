# The raised letters of every header (style B, chosen by the owner 26 December 2026: "B, but no dark colours, the depth cannot be seen on them").
# Straight equal letters (Plus Jakarta Sans 800, OFL), a soft edge, one clear middle tone a word. python3 soft.py test | pages | online | home
import sys; J=sys.argv[1:]; sys.argv=['r.py']; exec(open('/tmp/bl/r.py').read().split("J=sys.argv")[0])
from mathutils import Vector
CORAL,GREEN,BLUE,ORCHID,AMBER,TEAL='#ec5226','#04a06a','#1085cb','#c23c8c','#f29a0c','#069c9c'
def gloss(col):
    m=mat(col,.34); p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); p.inputs['Coat Weight'].default_value=.35; p.inputs['Coat Roughness'].default_value=.12; return m
def go(n,t,col,W=1080,sm=26,pre='so',rot=(-9,11,0)):
    S=new(W,520,sm)
    pl=[o for o in bpy.data.objects if o.type=='MESH'][0]; L=[o for o in bpy.data.objects if o.type=='LIGHT'][0]; L.data.size=3; L.data.energy=1000; L.location=(-6,9,9); L.rotation_euler=(Vector((0,0,0))-L.location).to_track_quat('-Z','Y').to_euler()
    S.world.node_tree.nodes['Background'].inputs[1].default_value=.62
    b=bpy.data.lights.new('box','AREA'); b.shape='RECTANGLE'; b.size=9; b.size_y=1.6; b.energy=260; q=bpy.data.objects.new('box',b); q.location=(-1,7.5,6); q.rotation_euler=(Vector((0,0,0))-q.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(q)
    c=bpy.data.curves.new('w','FONT'); c.body=t; c.font=bpy.data.fonts.load('/tmp/bl/jak7.ttf'); c.size=2.6; c.extrude=.13 if n=='g' else .24; c.bevel_depth=.045; c.bevel_resolution=6; c.resolution_u=24; c.space_character=1.05; c.align_x='CENTER'; c.align_y='CENTER'
    o=bpy.data.objects.new('w',c); S.collection.objects.link(o); c.materials.append(gloss(col))
    o.rotation_euler=[R(a) for a in rot]; bpy.context.view_layer.update()
    def box(): P=[o.matrix_world@Vector(v) for v in o.bound_box]; return [f(p[i] for p in P) for i in range(3) for f in(min,max)]
    x0,x1,y0,y1,_,_=box(); k=9.7/(x1-x0); o.scale=(k,k,k); o.location=(-(x0+x1)/2*k,-(y0+y1)/2*k,0); bpy.context.view_layer.update(); N=o.matrix_world.to_3x3()@Vector((0,0,1)); N.normalize(); pl.rotation_euler=o.rotation_euler; pl.location=o.location-N*((c.extrude+c.bevel_depth)*k+.05)
    cam=S.camera; cam.data.type='ORTHO'; cam.data.sensor_fit='HORIZONTAL'; cam.data.ortho_scale=11.4; S.render.resolution_y=int(W*((y1-y0)*k+1.9)/11.4); out(f'{pre}-{n}'); [setattr(m,'hide_render',True) for m in [pl]]; S.cycles.samples=sm; out(f'{pre}L-{n}')
if 'test' in J:
    for n,t,c in (('coral','Kids',CORAL),('green','Bills',GREEN),('blue','Petrol',BLUE),('orchid','Sales',ORCHID),('amber','Top',AMBER),('teal','Near',TEAL)): go(n,t,c,600,16,'te')
P={'kids':('Kids',CORAL),'sales':('Sales',ORCHID),'fuel':('Petrol',BLUE),'near':('Near',GREEN),'freeday':('£0 day',GREEN),'explore':('Look here',BLUE),'january':('Brrr',BLUE),'learn':('Learn',ORCHID),'venues':('Be seen',TEAL),'about':('Hello',GREEN),'contact':('Say hi',CORAL),'newsletter':('Ding dong',TEAL),'saved':('Keep it',TEAL),'best':('Top',AMBER),'savings':('Hidden',BLUE),'money':('Bills',GREEN),'tariffs':('Broadband',BLUE),'alerts':('Psst',ORCHID),'ideas':('What if',CORAL),'help':('Hand up',GREEN),'submit':('Spot it',CORAL),'feed':('Fresh',BLUE),'season':('Soon',ORCHID)}
O={'all':('high street',GREEN),'fashion':('Unbox',ORCHID),'home':('A new room',TEAL),'beauty':('good stuff',TEAL),'tech':('better price',BLUE),'gifts':('less spent',CORAL),'more':('savings',AMBER),'food':('Dress up',CORAL),'tickets':('family away',BLUE),'sessions':('big dive',TEAL),'places':('out there',GREEN),'money':('cut to fit',GREEN),'students':('pay less',ORCHID),'codes':('pay less',GREEN)}
H={'g':('g',GREEN),'what':('somewhere free.',GREEN),'inside':('for what you like.',GREEN),'why':('without a worry.',GREEN),'how':('in three steps.',GREEN)}
for key,D,pre in (('home',H,'lh'),('pages',P,'pp'),('online',O,'oo')):
    if key in J:
        for n,(t,c) in D.items():
            if len(J)<2 or n in J[1:]: go(n,t,c,760 if n=='g' else 1080,22,pre)
