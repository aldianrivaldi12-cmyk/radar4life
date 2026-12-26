# Three ways of standing out (26 December 2026): sys.argv = style, name, text, colour
import sys; J=sys.argv[1:]; sys.argv=['r.py']; exec(open('/tmp/bl/r.py').read().replace("if 'home' in J","if 0").split("J=sys.argv")[0])
from mathutils import Vector
def dark(h,k): h=h.lstrip('#'); return '#'+''.join('%02x'%max(0,min(255,int(int(h[i:i+2],16)*k))) for i in(0,2,4))
def pale(h,k): h=h.lstrip('#'); return '#'+''.join('%02x'%int(int(h[i:i+2],16)*(1-k)+255*k) for i in(0,2,4))
def go(st,n,t,col,W=1080):
    S=new(W,520,48)
    pl=[o for o in bpy.data.objects if o.type=='MESH'][0]; ls=[o for o in bpy.data.objects if o.type=='LIGHT']; ls[0].data.size=3.2; ls[0].data.energy=900; ls[0].location=(-6,9,9); ls[0].rotation_euler=(Vector((0,0,0))-ls[0].location).to_track_quat('-Z','Y').to_euler()
    S.world.node_tree.nodes['Background'].inputs[1].default_value=.72
    font,ext,bev,rot,face,side={'A':('sora7',.4,.02,(-15,15,0),col,pale(col,.55)),'B':('jak8',.2,.075,(-6,8,0),col,col),'C':('out7',.34,.022,(-14,-15,0),'#fbf7f0',col)}[st]
    c=bpy.data.curves.new('w','FONT'); c.body=t; c.font=bpy.data.fonts.load(f'/tmp/bl/{font}.ttf'); c.size=2.6; c.extrude=ext; c.bevel_depth=bev; c.bevel_resolution=6; c.resolution_u=24; c.space_character=1.0 if st!='B' else 1.03; c.align_x='CENTER'; c.align_y='CENTER'
    o=bpy.data.objects.new('w',c); S.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.convert(target='MESH'); o=bpy.context.object
    o.data.materials.clear(); o.data.materials.append(mat(face,.42)); o.data.materials.append(mat(side,.5))
    for p in o.data.polygons: p.material_index=0 if p.normal.z>.93 else 1; 
    o.rotation_euler=[R(a) for a in rot]; bpy.context.view_layer.update()
    P=[o.matrix_world@v.co for v in o.data.vertices]; x0,x1=min(p.x for p in P),max(p.x for p in P); y0,y1=min(p.y for p in P),max(p.y for p in P); k=9.7/(x1-x0); o.scale=(k,k,k); o.location=(-(x0+x1)/2*k,-(y0+y1)/2*k,0); bpy.context.view_layer.update()
    zmin=min((o.matrix_world@v.co).z for v in o.data.vertices); pl.location.z=zmin-.12
    cam=S.camera; cam.data.type='ORTHO'; cam.data.ortho_scale=11.4; S.render.resolution_y=int(W*((y1-y0)*k+1.9)/11.4); out(f's{st}-{n}')
go(*J)
