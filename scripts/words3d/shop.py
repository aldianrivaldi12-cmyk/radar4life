# The raised words of Shop offers (style B, chosen by the owner 26 December 2026): round tubes like a shop sign, three colours. Comfortaa 700 (OFL), overlaps removed first.
# python3 shop.py [name], then soft_clean.py sh 'public/words/{k}.webp'; put the heights in LOOK.h (src/PromoHead.tsx). Colours as in HUES (src/ways.ts).
import sys; A=sys.argv[1:]; sys.argv=['s.py']; src=open('/home/claude/radar4life/scripts/words3d/soft.py').read(); exec(src.split("if 'test' in J")[0])
def go2(n,t,col,font,pre,ext=.24,bev=.045,back=None,W=1080,sm=22,rot=(-9,11,0),off=0,sp=1.05):
    S=new(W,520,sm); pl=[o for o in bpy.data.objects if o.type=='MESH'][0]; L=[o for o in bpy.data.objects if o.type=='LIGHT'][0]; L.data.size=3; L.data.energy=1000; L.location=(-6,9,9); L.rotation_euler=(Vector((0,0,0))-L.location).to_track_quat('-Z','Y').to_euler()
    S.world.node_tree.nodes['Background'].inputs[1].default_value=.62
    b=bpy.data.lights.new('box','AREA'); b.shape='RECTANGLE'; b.size=9; b.size_y=1.6; b.energy=260; q=bpy.data.objects.new('box',b); q.location=(-1,7.5,6); q.rotation_euler=(Vector((0,0,0))-q.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(q)
    def mk(e,bv,of,c0):
        c=bpy.data.curves.new('w','FONT'); c.body=t; c.font=bpy.data.fonts.load(f'/tmp/bl/{font}.ttf',check_existing=True); c.size=2.6; c.extrude=e; c.bevel_depth=bv; c.offset=of; c.bevel_resolution=8; c.resolution_u=24; c.space_character=sp; c.align_x='CENTER'; c.align_y='CENTER'
        o=bpy.data.objects.new('w',c); S.collection.objects.link(o); c.materials.append(gloss(c0)); o.rotation_euler=[R(a) for a in rot]; return o
    o=mk(ext,bev,off,col); bpy.context.view_layer.update(); P=[o.matrix_world@Vector(v) for v in o.bound_box]; mm=[f(p[i] for p in P) for i in (0,1) for f in(min,max)]; x0,x1,y0,y1=mm; k=9.6/(x1-x0); o.scale=(k,)*3; o.location=(-(x0+x1)/2*k,-(y0+y1)/2*k,0); bpy.context.view_layer.update(); N=o.matrix_world.to_3x3()@Vector((0,0,1)); N.normalize()
    d=(ext+bev)*k
    if back: b2=mk(.10,.03,.05,back); b2.scale=(k,)*3; b2.location=o.location-N*((ext+bev+.13)*k); d=(ext+bev+.26)*k
    pl.rotation_euler=o.rotation_euler; pl.location=o.location-N*(d+.05)
    cam=S.camera; cam.data.type='ORTHO'; cam.data.sensor_fit='HORIZONTAL'; cam.data.ortho_scale=11.4; S.render.resolution_y=int(W*((y1-y0)*k+1.9)/11.4); out(f'{pre}-{n}'); pl.hide_render=True; out(f'{pre}L-{n}')
INDIGO,VIOLET,RASP='#3a52e0','#8a3fd6','#d92c74'
O={'all':('high street',INDIGO),'fashion':('Unbox',VIOLET),'home':('A new room',INDIGO),'beauty':('good stuff',RASP),'tech':('better price',INDIGO),'gifts':('less spent',RASP),'more':('savings',VIOLET),'food':('Dress up',RASP),'tickets':('family away',INDIGO),'sessions':('big dive',RASP),'places':('out there',VIOLET),'money':('cut to fit',INDIGO),'students':('pay less',VIOLET)}
for n,(t,c) in O.items():
    if not A or n in A: go2(n,t,c,'com','sh',ext=0,bev=.12,off=-.045,sp=1.08)
