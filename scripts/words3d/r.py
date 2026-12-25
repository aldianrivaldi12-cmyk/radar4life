import bpy,sys,math
from math import radians as R
def hexc(h): 
    h=h.lstrip('#'); f=lambda v:(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4); return tuple(f(int(h[i:i+2],16)/255) for i in (0,2,4))+(1,)
def new(W,H,s=40):
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=s; S.cycles.use_denoising=True; S.cycles.max_bounces=5
    S.render.film_transparent=True; S.render.resolution_x=W; S.render.resolution_y=H; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.threads_mode='AUTO'
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.985,.96,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.0
    l=bpy.data.lights.new('k','AREA'); l.energy=1050; l.size=7; o=bpy.data.objects.new('k',l); o.location=(-7,8,11); S.collection.objects.link(o)
    from mathutils import Vector; o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
    c=bpy.data.cameras.new('c'); c.lens=70; o=bpy.data.objects.new('c',c); o.location=(0,0,20); S.collection.objects.link(o); S.camera=o
    bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,-.55)); bpy.context.object.is_shadow_catcher=True
    return S
def mat(h,rough=.62):
    m=bpy.data.materials.new(h); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=hexc(h); b.inputs['Roughness'].default_value=rough; return m
def split(lo,hi,y):  # two colours in one letter, cut at a height
    m=mat(hi); t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); g=t.nodes.new('ShaderNodeNewGeometry'); s=t.nodes.new('ShaderNodeSeparateXYZ'); w=t.nodes.new('ShaderNodeTexWave'); lt=t.nodes.new('ShaderNodeMath'); lt.operation='LESS_THAN'
    si=t.nodes.new('ShaderNodeMath'); si.operation='SINE'; mu=t.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=2.1; am=t.nodes.new('ShaderNodeMath'); am.operation='MULTIPLY_ADD'; am.inputs[1].default_value=.09; am.inputs[2].default_value=y; mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'
    L=t.links.new; L(g.outputs['Position'],s.inputs[0]); L(s.outputs[0],mu.inputs[0]); L(mu.outputs[0],si.inputs[0]); L(si.outputs[0],am.inputs[0]); L(s.outputs[1],lt.inputs[0]); L(am.outputs[0],lt.inputs[1]); L(lt.outputs[0],mx.inputs[0])
    cs=[i for i in mx.inputs if i.type=='RGBA']; cs[0].default_value=hexc(hi); cs[1].default_value=hexc(lo); L([o for o in mx.outputs if o.type=='RGBA'][0],b.inputs['Base Color']); return m
F={}
def letter(ch,font,size,x,y,m,z=0,rot=(-9,13,0),ext=.13,bev=.016):
    c=bpy.data.curves.new(ch,'FONT'); c.body=ch; c.font=F.setdefault(font,None) or bpy.data.fonts.load(f'/tmp/bl/{font}.ttf',check_existing=True); c.size=size; c.extrude=ext; c.bevel_depth=bev; c.bevel_resolution=4; c.resolution_u=24
    o=bpy.data.objects.new(ch,c); bpy.context.scene.collection.objects.link(o); c.materials.append(m); o.location=(x,y,z); o.rotation_euler=[R(a) for a in rot]; bpy.context.view_layer.update(); return o
def width(o): return max(v[0] for v in o.bound_box)-min(v[0] for v in o.bound_box)
def word(t,fonts,sizes,cols,gap=.02,y=0,zs=None,rots=None,ys=None,ext=.13):
    os=[]; x=0
    for i,ch in enumerate(t):
        o=letter(ch,fonts[i%len(fonts)],sizes[i%len(sizes)],0,y+(ys[i] if ys else 0),cols[i%len(cols)],zs[i] if zs else 0,rots[i] if rots else (-9,13,0),ext)
        o.location.x=x-min(v[0] for v in o.bound_box); x+=width(o)+gap; os.append(o)
    for o in os: o.location.x-=(x-gap)/2
    return os
def ring(R0,r,x,y,m,z=0,rot=(0,0,0),flat=1.0):
    bpy.ops.mesh.primitive_torus_add(major_radius=R0,minor_radius=r,major_segments=160,minor_segments=40,location=(x,y,z),rotation=[R(a) for a in rot]); o=bpy.context.object; o.scale=(1,1,flat); bpy.ops.object.shade_smooth(); o.data.materials.append(m); return o
def out(n): bpy.context.scene.render.filepath=f'/tmp/bl/{n}.png'; bpy.ops.render.render(write_still=True)
INK,FOR,GOLD,CLAY,PLUM,SKY,SAGE,ROSE='#16263f','#0f6a50','#d09a37','#b9583a','#643550','#7fa9bd','#9cbcaa','#e0a48f'
J=sys.argv[1:]
if 'petrol' in J: new(1100,560); word('petrol',['unb8'],[2.45],[split(GOLD,INK,.18)],gap=-.02,y=-.45); out('petrol')
if 'sales' in J: new(1100,560); word('sales',['any150','any120','any95','any72','any52'],[3.5,2.75,2.15,1.65,1.25],[mat(c) for c in (PLUM,'#83394a',CLAY,'#cc7a55',ROSE)],gap=.07,y=-1.1); out('sales')
if 'kids' in J: new(1100,620); word('kids',['gab'],[3.7],[mat(c) for c in (FOR,GOLD,SKY,CLAY)],gap=.1,y=-1.1,ys=[0,.55,-.1,.3],rots=[(-9,13,8),(-9,13,-7),(-9,13,5),(-9,13,-9)]); out('kids')
if 'near' in J:
    new(1100,620); os=word('near',['unb8'],[1.35,1.75,2.3,3.0],[mat(c) for c in (SAGE,'#6d9f8d','#2f7f68',FOR)],gap=.05,y=-1.0,zs=[-.3,-.05,.3,.8]); out('near')
if 'free' in J:
    new(1100,760)
    for k,(c,z,y) in enumerate(((SKY,-.3,1.25),('#4d7f97',-.1,.15),(INK,.5,-1.05))): word('free',['unb8'],[2.75],[mat(c)],gap=-.02,y=y,zs=[z]*4)
    out('free')
if 'home' in J:
    S=new(1180,1000); g=letter('g','unb8',4.6,-4.05,-.95,mat(INK)); out('home-g')
    bpy.data.objects.remove(g); ring(1.72,.36,1.35,.35,mat(GOLD),z=.4,rot=(8,34,0)); ring(1.02,.05,1.35,.35,mat(FOR),z=.1,rot=(8,34,0)); out('home-ring')
