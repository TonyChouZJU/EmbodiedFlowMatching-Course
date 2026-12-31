"""Generate the transparent studio render. Run blender -b -t 4 -P art/arm.py"""
import bpy as b
from math import sin, cos, pi
from mathutils import Vector as V
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=80
s.cycles.use_denoising=False
s.render.film_transparent=True
s.render.image_settings.file_format="WEBP"
s.render.image_settings.quality=95
s.render.resolution_x=s.render.resolution_y=900
s.render.filepath=str(Path(__file__).resolve().parents[1]/'public/arm.webp')
s.world=b.data.worlds.new("Studio")
s.world.use_nodes=True
wn=s.world.node_tree
tex=wn.nodes.new("ShaderNodeTexEnvironment")
tex.image=b.data.images.load(b.utils.system_resource("DATAFILES",path="studiolights/world/studio.exr") or "/usr/share/blender/datafiles/studiolights/world/studio.exr")
wn.links.new(tex.outputs[0],wn.nodes.get("Background").inputs[0])
wn.nodes.get("Background").inputs[1].default_value=0.35
def mat(name,c,m,r,e=0):
    a=b.data.materials.new(name)
    a.use_nodes=True
    p=a.node_tree.nodes.get('Principled BSDF').inputs
    p['Base Color'].default_value=(*c,1)
    p['Metallic'].default_value=m
    p['Roughness'].default_value=r
    if e:
        p['Emission Color'].default_value=(*c,1)
        p['Emission Strength'].default_value=e
    return a
ivory=mat('Porcelain',(.74,.82,.93),.44,.28)
titan=mat('Titanium',(.21,.27,.36),.84,.27)
chrome=mat('Nickel',(.51,.63,.79),.95,.19)
dark=mat('Graphite',(.019,.031,.052),.62,.27)
rubber=mat('Rubber',(.006,.009,.018),.09,.48)
aqua=mat('Indicator',(.01,.94,.86),.24,.24,3.0)
def finish(m,bevel):
    a=b.context.object
    a.data.materials.append(m)
    if bevel:
        mod=a.modifiers.new('Edge','BEVEL')
        mod.width=bevel
        mod.segments=5
        mod.harden_normals=True
    a.modifiers.new('Normals','WEIGHTED_NORMAL')
    return a
def box(c,d,m,bevel=.03,angle=0):
    b.ops.mesh.primitive_cube_add(size=1,location=c)
    a=b.context.object
    a.dimensions=d
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    a.rotation_euler[1]=angle
    return finish(m,bevel)
def cyl(c,r,h,m,bevel=.018,axis=(0,0,1),top=None,n=80):
    b.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if top==None else top,depth=h,location=c)
    a=finish(m,bevel)
    a.rotation_euler=V(axis).to_track_quat('Z','Y').to_euler()
    return a
def cable(coords,r,m):
    c=b.data.curves.new('Tube','CURVE')
    c.dimensions='3D'
    c.bevel_depth=r
    c.bevel_resolution=4
    c.resolution_u=32
    sp=c.splines.new('BEZIER')
    sp.bezier_points.add(len(coords)-1)
    for a,pos in zip(sp.bezier_points,coords):
        a.co=pos
        a.handle_left_type=a.handle_right_type='AUTO'
    ob=b.data.objects.new('Tube',c)
    s.collection.objects.link(ob)
    c.materials.append(m)
X=1.28
for z,r,h,m,rt in [
 (.045,.675,.09,rubber,None),(.116,.67,.08,titan,None),(.163,.61,.04,dark,None),
 (.19,.589,.028,aqua,None),(.31,.60,.215,ivory,.49),(.445,.482,.06,dark,None),
 (.487,.466,.026,chrome,None),(.52,.453,.05,rubber,None),(.62,.46,.16,ivory,.42)]:
    cyl((X,0,z),r,h,m,.012,top=rt)
for i in range(12):
    a=2*pi*i/12
    cyl((X+.627*cos(a),.627*sin(a),.158),.026,.018,rubber,.002,n=6)
A=V((X,0,.93)); B=V((2.12,0,2.83)); C=V((.18,0,2.52)); D=V((-.56,0,1.88))
Y=(0,1,0)
def joint(P,r):
    for y,rad,h,m in [(0,1,1.46,ivory),(-.744,.9,.062,chrome),(-.81,.818,.15,dark),(-.897,.712,.04,titan),(-.922,.611,.02,aqua),(-.954,.565,.065,dark),(-1,.47,.04,titan),(-1.018,.385,.028,dark),(.758,.88,.065,dark),(.82,.73,.12,titan)]:
        cyl(P+V((0,r*y,0)),r*rad,h*r,m,min(.034,h*r*.3),Y)
    for i in range(8):
        a=2*pi*i/8
        cyl(P+V((cos(a)*.754,-.89,sin(a)*.754))*r,r*.039,.012,rubber,.002,Y,n=6)
def link(a,p,r,q):
    v=p-a
    def part(l,u,r1,r2,m,b=.02):
        cyl(a+v*((l+u)*.5),r1,v.length*(u-l),m,b,v,r2)
    part(.02,.98,r*.72,q*.77,dark)
    part(.05,.29,r*.92,r,ivory,.052)
    part(.278,.321,r*.984,r*.98,dark,.012)
    part(.31,.332,r*.99,r*.99,chrome,.009)
    part(.328,.36,r*.967,r*.96,dark,.01)
    part(.356,.86,r,q,ivory,.046)
    part(.84,.87,q*.97,q*.985,titan,.007)
    part(.865,.98,q,q*.9,ivory)
    for i in range(4):
        t=.46+i*.028
        d=V((v.z,0,-v.x)).normalized()*.06
        c=a+v*t+V((0,-(r+(q-r)*(t-.36)*2),0))
        cable([c-d,c,c+d],.008,dark)
box((X,0,.77),(.785,.54,.38),ivory,.1)
joint(A,.431)
joint(B,.387)
joint(C,.296)
joint(D,.223)
link(A,B,.349,.272)
link(B,C,.301,.237)
link(C,D,.22,.179)
cable([(1.56,.14,.86),(2.07,.1,1.42),(2.49,.146,2.35),(2.34,.09,2.69)],.053,rubber)
cable([(1.8,.02,2.89),(1.55,.04,3.15),(.93,.05,3.09),(.44,.06,2.78)],.038,rubber)
for z,r,h,m in [(1.704,.172,.205,ivory),(1.58,.187,.072,dark),(1.535,.178,.028,chrome),(1.487,.171,.075,dark),(1.45,.168,.016,aqua),(1.42,.156,.05,titan)]:
    cyl((D.x,0,z),r,h,m,.008)
box((D.x,0,1.313),(.708,.292,.202),dark,.049)
box((D.x,-.147,1.336),(.541,.022,.111),titan,.016)
box((D.x,-.16,1.336),(.204,.014,.043),rubber,.007)
box((D.x,-.17,1.336),(.14,.01,.015),aqua,.003)
for sign in [-1,1]:
    x=D.x+sign*.279
    box((x,0,1.16),(.139,.244,.161),chrome,.016)
    box((x+.042*sign,0,1.003),(.118,.147,.29),dark,.022,-.33*sign)
    box((x+.059*sign,0,.775),(.085,.143,.256),titan,.016,.24*sign)
    box((x+.019*sign,0,.692),(.078,.134,.139),rubber,.01)
    for z in [1.16,1.026,.807]:
        cyl((x+(.051*sign if z<1.10 else 0),-.079 if z<1.1 else -.124,z),.025,.018,rubber,.003,Y,n=6)
def light(pos,en,size,col,target=(.9,0,1.5)):
    b.ops.object.light_add(type='AREA',location=pos)
    ob=b.context.object
    ob.data.energy=en
    ob.data.color=col
    ob.data.shape='DISK'
    ob.data.size=size
    ob.rotation_euler=(V(target)-ob.location).to_track_quat('-Z','Y').to_euler()
light((-3,-4,6),540,4,(.88,.96,1))
light((4,2,5),850,3,(.55,.74,1))
light((.8,1,5),170,2,(.95,.97,1))
light((-3,1,2),125,2,(.05,.95,1))
light((-.6,-.1,.5),16,.55,(0,1,.79),(-.6,0,1.2))
target=V((.73,0,1.66))
b.ops.object.camera_add(location=target+V((-5,-13,4.95)))
cam=b.context.object
s.camera=cam
cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=4
b.context.view_layer.update()
from bpy_extras.object_utils import world_to_camera_view
for p in [(D.x,0,.36),(X,0,0)]:
    print('Anchor:',world_to_camera_view(s,cam,V(p)),flush=True)
b.ops.render.render(write_still=True)
