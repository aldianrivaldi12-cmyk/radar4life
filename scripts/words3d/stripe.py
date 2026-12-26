# Raised letters with black and white, so that they are not pale (26 December 2026, 01:17). python3 stripe.py <1|2|3> <name> <Text> <#colour>
import sys; J=sys.argv[1:]; sys.argv=['r.py']; exec(open('/tmp/bl/r.py').read().split("J=sys.argv")[0])
from mathutils import Vector
INKY,WHITE='#04070d','#fdfcf8'
def stripes(a,b,mode,period,duty,cut=None,rough=.5):
    m=mat(a,rough); m.name='st'+mode; t=m.node_tree; p=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); N=t.nodes.new; L=t.links.new
    def M(op,x,y=0.0):
        n=N('ShaderNodeMath'); n.operation=op
        for i,v in enumerate((x,y)):
            if isinstance(v,(int,float)): n.inputs[i].default_value=v
            else: L(v,n.inputs[i])
        return n.outputs[0]
    g=N('ShaderNodeTexCoord'); s=N('ShaderNodeSeparateXYZ'); L(g.outputs['Object'],s.inputs[0]); X,Y,Z=s.outputs
    c=M('ADD',X,Y) if mode=='diag' else Y
    f=M('LESS_THAN',M('FRACT',M('DIVIDE',M('ADD',c,50.0),period)),duty if cut is None else M('MULTIPLY',M('SUBTRACT',cut[1],Y),cut[2]))
    if cut: f=M('MULTIPLY',f,M('LESS_THAN',Y,cut[1]))
    x=N('ShaderNodeMix'); x.data_type='RGBA'; L(f,x.inputs[0]); q=[i for i in x.inputs if i.type=='RGBA']; q[0].default_value=hexc(a); q[1].default_value=hexc(b); L([o for o in x.outputs if o.type=='RGBA'][0],p.inputs['Base Color']); return m
def go(k_,n,t,col,W=1080,sm=26):
    S=new(W,520,sm); pl=[o for o in bpy.data.objects if o.type=='MESH'][0]; l=[o for o in bpy.data.objects if o.type=='LIGHT'][0]; l.data.size=3; l.data.energy=1000; l.location=(-6,9,9); l.rotation_euler=(Vector((0,0,0))-l.location).to_track_quat('-Z','Y').to_euler(); S.world.node_tree.nodes['Background'].inputs[1].default_value=.78
    c=bpy.data.curves.new('w','FONT'); c.body=t; c.font=bpy.data.fonts.load('/tmp/bl/jak7.ttf'); c.size=2.6; c.extrude={'1':.3,'2':.28,'3':.4}[k_]; c.bevel_depth=.05; c.bevel_resolution=5; c.resolution_u=24; c.space_character=1.09; c.align_x='CENTER'; c.align_y='CENTER'
    o=bpy.data.objects.new('w',c); S.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True); ed=c.extrude+c.bevel_depth; bpy.ops.object.convert(target='MESH'); o=bpy.context.object
    o.data.materials.clear(); face,edge,side={'1':(mat(col,.45),mat(WHITE,.4),mat(INKY,.5)),'2':(stripes(col,WHITE,'h',.2,.4,(0,.35,.5)),mat(col,.45),mat(INKY,.5)),'3':(mat(col,.45),mat(col,.45),stripes(INKY,WHITE,'diag',.36,.5))}[k_]
    for m in(face,edge,side): o.data.materials.append(m)
    for p in o.data.polygons: z=p.normal.z; p.material_index=0 if z>.985 else 1 if z>.12 else 2
    o.rotation_euler=[R(a) for a in((-13,15,0) if k_=='3' else (-11,13,0))]; bpy.context.view_layer.update()
    def box(): P=[o.matrix_world@Vector(v) for v in o.bound_box]; return [f(p[i] for p in P) for i in range(3) for f in(min,max)]
    x0,x1,y0,y1,_,_=box(); k=9.7/(x1-x0); o.scale=(k,k,k); o.location=(-(x0+x1)/2*k,-(y0+y1)/2*k,0); bpy.context.view_layer.update(); N=o.matrix_world.to_3x3()@Vector((0,0,1)); N.normalize(); pl.rotation_euler=o.rotation_euler; pl.location=o.location-N*(ed*k+.05)
    cam=S.camera; cam.data.type='ORTHO'; cam.data.sensor_fit='HORIZONTAL'; cam.data.ortho_scale=11.4; S.render.resolution_y=int(W*((y1-y0)*k+1.9)/11.4); out(f'x{k_}-{n}'); pl.hide_render=True; out(f'x{k_}L-{n}')
_m=mat
def mat(h,r=.6):
    m=_m(h,r)
    if h==INKY: next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Specular IOR Level'].default_value=.12
    return m
for a in J: k_,n,t,c=a.split('|'); go(k_,n,t,c)
