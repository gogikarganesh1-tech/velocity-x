"""Build Velocity X original sports car assets from metre-scale coachwork profiles.

The meshes use the glTF +Y-up convention, with the nose pointing along +Z.
Run from any directory with Python 3. No third party packages are required.
"""
from collections import defaultdict
import json
import math
from pathlib import Path
import struct

OUT = Path(__file__).resolve().parents[1] / "dist/assets/models"
NAMES = ["Vanta R1","Kairo GT","Strada RS","Aster R4","Solis RX","Kestrel GT","Veloce 6","Onyx R","Apex V8","Arden V12","Spectra GT","Aurelia R","Ion X1","Mirage XR","Zenith One"]
PALETTE = ["ff581c","17b8cf","afbddb","9488f1","efaa41","5acf97","e34963","677791","22aade","bbd6ee","ab72ff","e68a3c","cce752","57d3cd","d9dee4"]
TAU = 2 * math.pi

def cross(a,b):
    return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def sub(a,b): return tuple(x-y for x,y in zip(a,b))
def norm(a):
    d=math.sqrt(sum(x*x for x in a)) or 1
    return tuple(x/d for x in a)

class Mesh:
    def __init__(self): self.parts=defaultdict(lambda: [[],[],[],{}])
    def tri(self, mat, a,b,c, outward=None, normals=None):
        n=norm(cross(sub(b,a),sub(c,a)))
        if outward and sum(x*y for x,y in zip(n,outward))<0:
            b,c=c,b
            if normals: normals=(normals[0],normals[2],normals[1])
            n=tuple(-v for v in n)
        p,ns,ix,table=self.parts[mat]
        for pt,n in zip((a,b,c),normals or (n,n,n)):
            key=tuple(round(x,5) for x in (*pt,*n))
            if key not in table:
                table[key]=len(p)//3
                p.extend(pt); ns.extend(n)
            ix.append(table[key])
    def quad(self, mat, a,b,c,d,outward=None,normals=None):
        self.tri(mat,a,b,c,outward,normals[:3] if normals else None)
        self.tri(mat,a,c,d,outward,(normals[0],normals[2],normals[3]) if normals else None)
    def tube(self,mat,center,axis,profile,count=24):
        # The first profile coordinate is axial depth, the second is radius.
        def ring(depth,radius):
            x,y,z=center
            return [(x+radius*math.cos(TAU*i/count),y+radius*math.sin(TAU*i/count),z+depth) if axis=="z"
                    else (x+depth,y+radius*math.cos(TAU*i/count),z+radius*math.sin(TAU*i/count)) for i in range(count)]
        for (u,r),(v,q) in zip(profile,profile[1:]):
            a,b=ring(u,r),ring(v,q)
            for i in range(count):
                j=(i+1)%count; angle=TAU*(i+.5)/count
                direction=(v-u,r-q)
                normal=(direction[0]*math.cos(angle),direction[0]*math.sin(angle),direction[1]) if axis=="z" else (direction[1],direction[0]*math.cos(angle),direction[0]*math.sin(angle))
                self.quad(mat,a[i],a[j],b[j],b[i],normal)
    def box(self,mat,xyz,dim):
        x,y,z=xyz;w,h,l=(v*.5 for v in dim)
        a=[(x+u*w,y+v*h,z+t*l) for u,v,t in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
        for idx,n in [((3,2,6,7),(0,1,0)),((0,1,5,4),(0,-1,0)),((0,3,7,4),(-1,0,0)),((1,2,6,5),(1,0,0)),((4,5,6,7),(0,0,1)),((0,1,2,3),(0,0,-1))]: self.quad(mat,*(a[i] for i in idx),n)

class Document:
    def __init__(self,materials):
        self.blob=bytearray();self.views=[];self.accs=[];self.meshes=[];self.nodes=[];self.materials=materials
    def accessor(self,data,form,typ,n,target,bounds=False):
        while len(self.blob)%4:self.blob.append(0)
        start=len(self.blob);self.blob.extend(struct.pack("<"+str(len(data))+form,*data))
        view=len(self.views);self.views.append(dict(buffer=0,byteOffset=start,byteLength=len(self.blob)-start,target=target))
        acc=dict(bufferView=view,componentType=typ,count=len(data)//n,type="VEC3" if n==3 else "SCALAR")
        if bounds:
            acc.update(min=[min(data[i::n]) for i in range(n)],max=[max(data[i::n]) for i in range(n)])
        self.accs.append(acc);return len(self.accs)-1
    def addmesh(self,geom):
        parts=[]
        for mat,(p,n,ix,_) in geom.parts.items():
            parts.append(dict(attributes=dict(POSITION=self.accessor(p,"f",5126,3,34962,True),NORMAL=self.accessor(n,"f",5126,3,34962)),indices=self.accessor(ix,"H",5123,1,34963),material=mat))
        self.meshes.append(dict(primitives=parts));return len(self.meshes)-1
    def node(self,name,mesh=None,position=None,children=None):
        d=dict(name=name)
        if mesh is not None:d["mesh"]=mesh
        if position is not None:d["translation"]=position
        if children:d["children"]=children
        self.nodes.append(d);return len(self.nodes)-1
    def save(self,path,root):
        doc=dict(asset=dict(version="2.0",generator="Velocity X original parametric vehicle studio"),scene=0,scenes=[dict(nodes=[root])],nodes=self.nodes,meshes=self.meshes,materials=self.materials,buffers=[dict(byteLength=len(self.blob))],bufferViews=self.views,accessors=self.accs)
        j=json.dumps(doc,separators=(",",":")).encode()
        j+=b" "*((-len(j))%4);self.blob+=b"\0"*((-len(self.blob))%4)
        b=struct.pack("<4sII",b"glTF",2,28+len(j)+len(self.blob))+struct.pack("<I4s",len(j),b"JSON")+j+struct.pack("<I4s",len(self.blob),b"BIN\0")+self.blob
        path.write_bytes(b)

def materials(index):
    # glTF base colour values are linear.
    def srgb(h):
        return [((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in [0,2,4]]
    def m(name,col,metal,rough,em=None):
        out=dict(name=name,doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=srgb(col)+[1],metallicFactor=metal,roughnessFactor=rough))
        if em:out["emissiveFactor"]=srgb(em)
        return out
    return [m("vx_paint",PALETTE[index],.48,.27),m("vx_carbon","252a32",.28,.45),m("vx_glass","364e64",.48,.13),m("vx_tyre","181a20",.02,.87),m("vx_rim","bdc7d0",.76,.28),m("vx_lamp","d6faff",.12,.16,"b2f0ff"),m("vx_tail","ff2033",.1,.23,"ff2033"),m("vx_grille","090f15",.15,.46),m("vx_caliper","e9ac52",.26,.45),m("vx_mirror","8593a1",.8,.19),
            m("vx_rotor","79818a",.73,.38),m("vx_rubber_detail","22262c",.03,.76),
            m("vx_led_chamber","383140",.42,.19),m("vx_amber","ff9d37",.1,.22,"e16208")]

def make(index):
    cls,style=divmod(index,3)
    width=.92+cls*.018+(.014 if style==1 else 0)
    L=2.02+cls*.045+style*.035
    axle=1.27+cls*.023+style*.017; R=.326+cls*.006
    back=-axle-.03; front=axle-.02
    doc=Document(materials(index));body=Mesh();children=[]
    def add(name,mesh,pos=None):
        children.append(doc.node(name,doc.addmesh(mesh),pos))
    stations=sorted(set([i/36 for i in range(-36,37)] +
                        [(z+d)/L for z in (back,front) for d in (-R-.04,R+.04)]))
    def height(t):
        return .61+.134*math.exp(-((abs(t)-.66)/.24)**2)+(.03*style if t<-.4 else 0)-(.13+cls*.01)*max(0,t)**2
    rings=[]
    for t in stations:
        z=t*L;w=width*(1-.074*(1-abs(t))-.14*max(0,(abs(t)-.78)/.22))
        y=height(t); d=min(abs(z-back),abs(z-front)); cut=R+math.sqrt(max(0,(R+.027)**2-d*d)) if d<R+.027 else .235
        cut=min(cut,y-.029)
        arc=.065+.055*math.exp(-((abs(t)-.66)/.16)**2)
        # Gently sloping top shoulder and recessed sill produce a crisp silhouette.
        rings.append([(-w*.68,.23,z),(-w*.98,cut,z),(-w,y-.035,z),(-w*.82,y+arc*.45,z),(-w*.57,y+.015,z),(0,y-.011,z),(w*.57,y+.015,z),(w*.82,y+arc*.45,z),(w,y-.035,z),(w*.98,cut,z),(w*.68,.23,z)])
    def coach_normal(j,k):
        prev=rings[max(j-1,0)][k]; following=rings[min(j+1,len(rings)-1)][k]
        ring=rings[j]
        n=norm(cross(sub(ring[(k+1)%len(ring)],ring[(k-1)%len(ring)]),sub(following,prev)))
        return tuple(-v for v in n)
    for j,(a,b) in enumerate(zip(rings,rings[1:])):
        for k in range(len(a)):
            i=(k+1)%len(a);n=(a[k][0]+a[i][0],a[k][1]+a[i][1]-.94,0)
            material=1 if k in (0,9,10) else 0
            smooth=(coach_normal(j,k),coach_normal(j,i),coach_normal(j+1,i),coach_normal(j+1,k)) if material==0 else None
            body.quad(material,a[k],a[i],b[i],b[k],n,smooth)
    for rr,sign in [(rings[0],-1),(rings[-1],1)]:
        center=(0,.42,rr[0][2])
        for i in range(len(rr)):body.tri(0,center,rr[i],rr[(i+1)%len(rr)],(0,0,sign))
    # Canopy panes, roof and raised perimeter rails.
    low=.69; top=1.18-cls*.030+.027*(style-1)
    # Curved windshield, roof and rear window with separate pillars and quarter glass.
    move=(style-1)*.095+cls*.025
    canopy=[(-1.42+move,.68,low),(-1.12+move,.627,low+.185),
            (-.80+move,.565,top-.075),(-.56+move,.525,top-.013),
            (-.32+move,.508,top),(0+move,.509,top-.005),
            (.25+move,.557,top-.072),(.51+move,.625,top-.229),(.84+move,.705,low+.021)]
    def roof(t,u,lift=0):
        return (u*t[1],t[2]+.042*(1-u*u)+lift,t[0])
    for i,(a,b) in enumerate(zip(canopy,canopy[1:])):
        for j in range(12):
            u=j/6-1;v=(j+1)/6-1
            body.quad(0 if 3<=i<=4 or j in (0,11) else 2,
                      roof(a,u),roof(a,v),roof(b,v),roof(b,u),(0,1,0))
        for side in (-1,1):
            lower_a=(side*(.77+.014*i/8),low-.015,a[0])
            lower_b=(side*(.77+.014*(i+1)/8),low-.015,b[0])
            def pane(lower,upper,t):return tuple(x+(y-x)*t for x,y in zip(lower,upper))
            ra,rb=roof(a,side),roof(b,side)
            body.quad(1,lower_a,lower_b,pane(lower_b,rb,.12),pane(lower_a,ra,.12),(side,0,0))
            body.quad(0 if i in (0,3,7) else 2,pane(lower_a,ra,.12),pane(lower_b,rb,.12),rb,ra,(side,.2,0))
    for side in [-1,1]:
        # Sculpt intakes, hood and wheel fenders; the open arches reveal the tyres.
        for zz in [back,front]:
            seg=24
            for k in range(seg):
                a=k*math.pi/seg;b=(k+1)*math.pi/seg
                def arc(t,r,offs):return (side*(width+offs),R+math.sin(t)*r,zz+math.cos(t)*r)
                body.quad(0,arc(a,R+.043,-.019),arc(b,R+.043,-.019),arc(b,R+.018,.006),arc(a,R+.018,.006),(side,.25,0))
        door=Mesh();dz=.67;wx=width*.91
        pts=[(side*.004,.01,-.02),(side*.025,.015,-1.03),(side*.030,-.11,-1.22),(side*.004,-.29,-1.13),(side*.005,-.30,-.08)]
        for k in range(1,len(pts)-1):door.tri(0,pts[0],pts[k],pts[k+1],(side,0,0))
        door.box(1,(side*.030,-.032,-.89),(.012,.018,.11))
        add("door_"+("L" if side>0 else "R"),door,(side*wx,.661,dz))
        body.quad(7,(side*(width*.92),.27,-.83),(side*(width*.94),.55,-.47),(side*(width*.943),.55,-.82),(side*(width*.957),.445,-.95),(side,0,0))
        body.box(1,(side*(width-.05),.22,-.025),(.107,.058,1.85))
        body.box(1,(side*.826,.753,.47),(.15,.042,.059))
        mirror=Mesh()
        for i in range(12):
            a=TAU*i/12;b=TAU*(i+1)/12
            def glass(t,z,k):return (side*.926+.106*k*math.cos(t),.78+.043*k*math.sin(t),z)
            mirror.quad(0,glass(a,.369,1),glass(b,.369,1),glass(b,.482,.83),glass(a,.482,.83),(math.cos((a+b)*.5),math.sin((a+b)*.5),0))
            mirror.tri(9,(side*.926,.78,.368),glass(a,.368,.94),glass(b,.368,.94),(0,0,-1))
            mirror.tri(0,(side*.926,.78,.49),glass(a,.482,.83),glass(b,.482,.83),(0,0,1))
        add("mirror_"+str(side),mirror)
        def tip(w,y,z):return (side*w,y,z)
        f=1.008*L
        body.quad(7,tip(.14,.295,f),tip(.73,.305,f),tip(.76,.461,f),tip(.22,.402,f),(0,0,1))
        body.quad(7,tip(.36,.466,f+.009),tip(.76,.476,f+.008),tip(.81,.555,f-.002),tip(.39,.539,f+.011),(0,.2,1))
        body.quad(5,tip(.40,.510,f+.014),tip(.755,.517,f+.013),tip(.774,.535,f+.013),tip(.40,.522,f+.014),(0,.3,1))
        body.quad(5,tip(.755,.517,f+.013),tip(.837,.554,f-.16),tip(.835,.568,f-.164),tip(.774,.535,f+.013),(side,.25,.8))
        for led in range(3):
            body.tube(5,(side*(.51+led*.079),.488+led*.003,f+.012),"z",[(0,.017),(.009,.012),(.010,0)],10)
        body.box(13,(side*.789,.452,f-.025),(.06,.015,.033))
        for vane in range(5):
            body.box(1,(side*(.37+vane*.073),.351+vane*.008,f+.008),(.013,.078,.017))
        b=-L*1.008
        body.quad(7,tip(.08,.456,b),tip(.77,.446,b),tip(.77,.585,b),tip(.08,.55,b),(0,0,-1))
        body.quad(6,tip(.10,.515,b-.008),tip(.78,.521,b-.008),tip(.775,.553,b-.008),tip(.10,.54,b-.008),(0,0,-1))
        tailpipe=.051+cls*.003
        for tip_x in (side*.63,side*.76) if style==2 else (side*.65,):
            body.tube(9,(tip_x,.28,b),"z",[(-.083,tailpipe*.76),(-.083,tailpipe),(.03,tailpipe)],24)
            body.tube(7,(tip_x,.28,b),"z",[(-.067,tailpipe*.75),(-.04,tailpipe*.69),(-.036,0)],24)
        # Deck vents and brake cooling slots.
        for k in range(4):
            body.box(7,(side*(.32+k*.055),height(-.80)+.021,-L*.80),(.025,.012,.19))
        for k in range(3):
            body.box(7,(side*(.43+k*.048),height(.75)+.035,L*.74),(.021,.009,.18))
    body.box(1,(0,.225,L*.982),(1.70,.055,.19));body.box(1,(0,.224,-L*.982),(1.77,.062,.22))
    for k in range(5):body.box(1,((k-2)*.22,.23,-L+.05),(.023,.14,.29))
    # Integrated low ducktail and deep rear fascia with twin LED signatures.
    body.box(1,(0,.385,-L*1.006),(1.58,.205,.065))
    body.box(1,(0,.512,-L*1.009),(1.62,.117,.052))
    for side in (-1,1):
        def ribbon(x,y,z):return (side*x,y,z)
        z=-L*1.028
        body.quad(12,ribbon(.065,.48,z+.004),ribbon(.80,.49,z+.004),ribbon(.79,.592,z+.026),ribbon(.065,.555,z+.004),(0,0,-1))
        body.quad(6,ribbon(.10,.511,z),ribbon(.56,.521,z),ribbon(.61,.54,z),ribbon(.10,.534,z),(0,0,-1))
        body.quad(6,ribbon(.56,.521,z),ribbon(.79,.566,z+.023),ribbon(.78,.582,z+.025),ribbon(.61,.54,z),(0,.1,-1))
        body.quad(1,ribbon(.03,.594,-L+.015),ribbon(.81,.592,-L+.05),ribbon(.79,.65,-L-.032),ribbon(.03,.642,-L-.05),(0,1,-.1))
        body.box(1,(side*.76,.323,z+.016),(.19,.099,.026))
        for k in range(7):body.box(9,(side*(.12+.075*k),.381,z+.003),(.016,.064,.012))
    body.box(7,(0,.38,-L*1.012),(.48,.14,.025));body.box(4,(0,.393,-L*1.02),(.205,.042,.009))
    add("coachwork",body)
    # Geometric accessory packages are separate nodes for garage selections.
    wing=Mesh()
    for s in [-1,1]:wing.box(1,(s*.54,.787,-L*.80),(.055,.205,.085));wing.box(1,(s*.88,.91,-L*.80),(.055,.12,.255))
    wing.box(1,(0,.887,-L*.80),(1.82,.055,.23));add("wing",wing)
    kit=Mesh()
    for s in [-1,1]:
        kit.box(1,(s*(width+.035),.196,-.02),(.09,.069,1.85));kit.box(0,(s*(width+.06),.22,-.12),(.041,.025,1.34))
    kit.box(1,(0,.194,L-.015),(1.87,.04,.21));add("aero",kit)
    # One wheel geometry, instanced four times. +X hub receives symmetrical hubs on each side.
    wheel=Mesh()
    def annulus(mat,x1,x2,r1,r2,count=22):
        for n in range(count):
            a=TAU*n/count;b=TAU*(n+1)/count
            def pos(x,r,t):return (x,r*math.cos(t),r*math.sin(t))
            normal=(math.copysign(1,x1) if abs(x2-x1)<.0001 else 0,math.cos((a+b)*.5),math.sin((a+b)*.5))
            wheel.quad(mat,pos(x1,r1,a),pos(x1,r1,b),pos(x2,r2,b),pos(x2,r2,a),normal)
    annulus(3,-.080,.080,R,R,56)
    for sign in (-1,1):
        annulus(3,sign*.08,sign*.098,R,R*.987,56)
    for i in range(48):
        a=i*TAU/48
        for offset in (-.047,.047):
            def tread(x,t):
                return (x,R*1.001*math.cos(t),R*1.001*math.sin(t))
            wheel.quad(11,tread(offset-.031,a),tread(offset+.028,a+.026),
                       tread(offset+.028,a+.035),tread(offset-.031,a+.009),
                       (0,math.cos(a),math.sin(a)))
    for s in [-1,1]:
        annulus(3,s*.098,s*.119,R*.987,R*.94,56)
        annulus(3,s*.119,s*.125,R*.94,R*.86,56)
        annulus(3,s*.125,s*.119,R*.86,R*.745,56)
        annulus(4,s*.121,s*.137,R*.752,R*.716,56)
        annulus(4,s*.137,s*.103,R*.716,R*.67,56)
        annulus(10,s*.087,s*.087,R*.635,.071,48)
        annulus(1,s*.089,s*.09,.072,.027,32)
        annulus(4,s*.139,s*.139,.071,0,32)
        for bolt in range(5):
            t=TAU*bolt/5
            wheel.tube(9,(0,.049*math.cos(t),.049*math.sin(t)),"x",
                       [(s*.14,.008),(s*.145,.006),(s*.145,0)],6)
        for slot in range(24):
            t=TAU*slot/24
            wheel.tube(7,(0,R*.55*math.cos(t),R*.55*math.sin(t)),"x",
                       [(s*.088,.006),(s*.088,0)],6)
        spokes=5+(index%4)
        for k in range(spokes):
            a=TAU*k/spokes
            for split in [-1,1]:
                b=a+split*(.10+cls*.008)
                def blade(theta,r,offset):return (s*.131,r*math.cos(theta)+offset*math.sin(theta),r*math.sin(theta)-offset*math.cos(theta))
                wheel.quad(4,blade(a,.051,.012),blade(a,.051,-.012),blade(b,R*.68,-.011),blade(b,R*.68,.011),(s,0,0))
    wm=doc.addmesh(wheel)
    for s,side in [(-1,"R"),(1,"L")]:
        for z,end in [(front,"F"),(back,"B")]:
            child=doc.node("spin_"+end+side,wm)
            caliper=Mesh()
            caliper.box(8,(s*.091,-R*.033,-R*.56),(.043,.132,.072))
            caliper.box(1,(s*.116,-R*.033,-R*.58),(.006,.069,.036))
            brake=doc.node("caliper_"+end+side,doc.addmesh(caliper))
            children.append(doc.node("axle_"+end+side,position=(s*(width-.072),R,z),children=[child,brake]))
    root=doc.node("Velocity_X_"+str(index+1),children=children)
    path=OUT/("vx-%02d.glb"%(index+1));doc.save(path,root)
    return path.stat().st_size

def bake_sprite(index):
    """Bake a transparent rear view for the software renderer using Blender Cycles."""
    import bpy
    from mathutils import Vector
    from bpy_extras.object_utils import world_to_camera_view
    from tempfile import TemporaryDirectory
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.engine="CYCLES"
    scene.cycles.samples=24
    scene.cycles.use_denoising=False
    scene.cycles.max_bounces=4
    scene.cycles.transparent_max_bounces=2
    scene.render.resolution_x=580;scene.render.resolution_y=328;scene.render.resolution_percentage=100
    scene.render.film_transparent=True
    scene.render.image_settings.file_format="WEBP"
    scene.render.image_settings.color_mode="RGBA"
    scene.render.image_settings.quality=92
    scene.view_settings.view_transform="AgX"
    scene.view_settings.exposure=-.83
    scene.view_settings.look="AgX - Medium High Contrast"
    scene.world=bpy.data.worlds.new('Streetlight reflections');scene.world.use_nodes=True
    env=scene.world.node_tree.nodes.get('Background')
    env.inputs[0].default_value=(.49,.59,.73,1);env.inputs[1].default_value=.7
    bpy.ops.import_scene.gltf(filepath=str(OUT/("vx-%02d.glb"%(index+1))))
    def hide_tree(obj):
        obj.hide_render=True
        for c in obj.children:hide_tree(c)
    for o in list(scene.objects):
        if (o.name.startswith("wing") and index<7) or o.name.startswith("aero"):
            hide_tree(o)
    # glTF emissive tail lights and tidy lacquer finish under warm and cyan studio strips.
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        node=next((n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED"),None)
        if not node:continue
        if m.name.startswith("vx_paint"):
            node.inputs['Coat Weight'].default_value=.56
            node.inputs['Coat Roughness'].default_value=.15
        if m.name.startswith("vx_glass"):
            node.inputs['Coat Weight'].default_value=1
            node.inputs['Roughness'].default_value=.08
        if m.name.startswith("vx_tail"):node.inputs['Emission Strength'].default_value=1.55
    # Reflected horizontal gradient supplies depth across the rear glass and flanks.
    tree=scene.world.node_tree
    coords=tree.nodes.new('ShaderNodeTexCoord')
    sep=tree.nodes.new('ShaderNodeSeparateXYZ');tree.links.new(coords.outputs['Generated'],sep.inputs[0])
    rng=tree.nodes.new('ShaderNodeMapRange');rng.inputs['From Min'].default_value=-.6;rng.inputs['From Max'].default_value=1
    tree.links.new(sep.outputs['Z'],rng.inputs[0])
    ramp=tree.nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].color=(.018,.024,.036,1);ramp.color_ramp.elements[1].color=(.30,.47,.68,1)
    for pos,color in [(.32,(.12,.19,.25,1)),(.36,(.85,1.02,1.2,1)),(.43,(.22,.30,.43,1)),(.63,(.74,.91,1.12,1)),(.79,(.27,.40,.64,1))]:
        e=ramp.color_ramp.elements.new(pos);e.color=color
    tree.links.new(rng.outputs[0],ramp.inputs[0]);tree.links.new(ramp.outputs[0],env.inputs[0])
    focus=Vector((0,0,.5))
    def light(name,position,target,width,height,power,color):
        data=bpy.data.lights.new(name,'AREA');data.energy=power;data.shape='RECTANGLE';data.size=width;data.size_y=height;data.color=color
        ob=bpy.data.objects.new(name,data);scene.collection.objects.link(ob);ob.location=position
        ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    light('Warm broad key',(3,3.5,6),focus,5,2.1,780,(1,.85,.69))
    light('Cyan city strip',(-3,-.6,2.7),focus,.65,5.0,640,(.52,.78,1))
    light('Roof softbox',(-.25,-2.4,5.5),focus,3.8,1,1050,(.90,.96,1))
    light('Rear body key',(-.5,4.6,1.6),focus,2.3,.45,230,(1,.86,.7))
    data=bpy.data.cameras.new('Rear chase');cam=bpy.data.objects.new('Rear chase',data);scene.collection.objects.link(cam);scene.camera=cam
    cam.location=(1.45,8.60,1.97);cam.rotation_euler=(focus-cam.location).to_track_quat('-Z','Y').to_euler();data.lens=64
    # Center the silhouette without rescaling different models at runtime.
    def bounds():
        bpy.context.view_layer.update()
        coords=[]
        for obj in scene.objects:
            if obj.type!='MESH' or obj.hide_render:continue
            for v in obj.data.vertices:
                q=world_to_camera_view(scene,cam,obj.matrix_world@v.co);coords.append((q.x,q.y))
        return min(x for x,y in coords),max(x for x,y in coords),min(y for x,y in coords),max(y for x,y in coords)
    x0,x1,y0,y1=bounds();data.lens*=min(.95/(x1-x0),.91/(y1-y0));x0,x1,y0,y1=bounds()
    data.shift_x+=(x0+x1)/2-.5
    data.shift_y+=((y0+y1)/2-.5)*scene.render.resolution_y/scene.render.resolution_x
    scene.render.filepath=str(OUT/("rear-%02d.webp"%(index+1)))
    bpy.ops.render.render(write_still=True)
if __name__=="__main__":
    import sys
    OUT.mkdir(parents=True,exist_ok=True)
    if "--sprites" in sys.argv:
        selection=sys.argv[sys.argv.index("--sprites")+1:]
        for i in ([int(v)-1 for v in selection] if selection else range(15)):bake_sprite(i)
    else:
        print("Built",len(NAMES),"original cars,",sum(make(i) for i in range(len(NAMES))),"bytes")
