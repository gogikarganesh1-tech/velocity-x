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
PALETTE = ["dc0b29","17b8cf","afbddb","9488f1","efaa41","5acf97","e34963","677791","22aade","bbd6ee","ab72ff","e68a3c","cce752","57d3cd","d9dee4"]
NAMES += ["Veloce Circuit","Spectra Ice","Zenith Eclipse","Rook 68","Iris E","Tempest GT","Torq 71","Helio R","Arclight EV","Vajra X"]
PALETTE += ["2572ff","effaff","ea1849","f49621","16d4ba","2a72fc","922839","ffd434","bebdf5","ef2148"]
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
    return [m("vx_paint",PALETTE[index],.48,.27),m("vx_carbon","252a32",.28,.45),m("vx_glass","364e64",.48,.13),m("vx_tyre","181a20",.02,.87),m("vx_rim","bdc7d0",.76,.28),m("vx_lamp","d6faff",.12,.16,"b2f0ff"),m("vx_tail","ff2033",.1,.23,"ff2033"),m("vx_grille","090f15",.15,.46),m("vx_caliper","f31e16",.26,.45),m("vx_mirror","8593a1",.8,.19),
            m("vx_rotor","36353d",.5,.52),m("vx_rubber_detail","22262c",.03,.76),
            m("vx_led_chamber","383140",.42,.19),m("vx_amber","ff9d37",.1,.22,"e16208")]

# Version 5. Surface lofts, hand-designed fascia and wheel geometry in metres.
def mix(a,b,t):return a+(b-a)*t
def lerp3(a,b,t):return tuple(mix(x,y,t) for x,y in zip(a,b))
def cat(keys,t):
    k=0
    while k<len(keys)-2 and keys[k+1][0]<t:k+=1
    a,b,c,d=[keys[max(0,min(len(keys)-1,j))] for j in [k-1,k,k+1,k+2]]
    dt=c[0]-b[0];q=max(0,min(1,(t-b[0])/dt))
    return [mix(b[i],c[i],q*q*(3-2*q))+dt*q*(1-q)*((1-q)*(c[i]-a[i])/(c[0]-a[0])-q*(d[i]-b[i])/(d[0]-b[0])) for i in range(1,len(a))]
def sheet(mesh,mat,rows,direction):
    normals=[]
    for j,row in enumerate(rows):
        ns=[]
        for i,pt in enumerate(row):
            du=sub(row[min(i+1,len(row)-1)],row[max(0,i-1)])
            dv=sub(rows[min(j+1,len(rows)-1)][i],rows[max(0,j-1)][i])
            ns.append(norm(cross(dv,du)))
        normals.append(ns)
    mid=normals[len(rows)//2][len(rows[0])//2]
    sign=1 if sum(a*b for a,b in zip(mid,direction))>0 else -1
    for j in range(len(rows)-1):
        for i in range(len(rows[j])-1):
            ids=((j,i),(j,i+1),(j+1,i+1),(j+1,i))
            nn=[tuple(sign*v for v in normals[r][c]) for r,c in ids]
            mesh.quad(mat,*(rows[r][c] for r,c in ids),nn[0],nn)
def strand(mesh,mat,pts,r,n=6):
    rings=[]
    for i,p in enumerate(pts):
        a=norm(sub(pts[min(i+1,len(pts)-1)],pts[max(i-1,0)]))
        u=norm(cross(a,(0,1,0) if abs(a[1])<.94 else (1,0,0)))
        v=cross(a,u)
        rings.append([tuple(p[j]+r*(math.cos(t*TAU/n)*u[j]+math.sin(t*TAU/n)*v[j]) for j in range(3)) for t in range(n+1)])
    for k,(a,b) in enumerate(zip(rings,rings[1:])):
        for i in range(n):
            nn=[norm(sub(v,pts[k+j])) for v,j in [(a[i],0),(a[i+1],0),(b[i+1],1),(b[i],1)]]
            mesh.quad(mat,a[i],a[i+1],b[i+1],b[i],nn[0],nn)
def make(index):
    cls,style=divmod(index,3)
    muscle=index in (2,8,18,21)
    electric=index in (10,16,19,23)
    hyper=index in (12,14,15,17,22,24)
    width=1.001+.006*cls-.009*style
    L=2.272+.029*cls-.05*style
    R=.354+cls*.003-style*.003
    back=-1.38-.017*cls+.03*style;front=1.319+.016*cls-.029*style
    if muscle:width+=.025;L+=.104
    if electric:L-=.055
    doc=Document(materials(index));body=Mesh();children=[]
    def add(name,mesh,pos=None):children.append(doc.node(name,doc.addmesh(mesh),pos))
    wing=Mesh();kit=Mesh()
    bonnet,boot,bay=Mesh(),Mesh(),Mesh()
    hingeF=(0,.706,.445*L);hingeR=(0,.75,-.687*L)
    # Rear deck, shoulder, centre of hood and fender heights.
    high=.034*style-.009*cls
    stations=[(-1,.893,.755+high,.72+high),(-.93,.966,.763+high,.783+high),(-.65,1.018,.76,.886),(-.43,.985,.725,.802),(-.16,.911,.652,.711),(.16,.918,.611,.677),(.40,.96,.62,.759),(.59,1,.61,.849),(.75,.996,.529,.778),(.90,.967,.441+high,.656+high),(.975,.915,.401+high,.57+high),(1,.87,.38+high,.532+high)]
    if muscle:stations=[(t,w+.036*max(0,t)**3,h+.178*max(0,t)**3,f+.07*max(0,t)**2) for t,w,h,f in stations]
    if hyper:stations=[(t,w*(1+.028*abs(t)),h-.043*max(t,0),f) for t,w,h,f in stations]
    # Distinct bonnet, wheel haunch and overhang silhouettes by drivetrain and body family.
    family=index%5
    slope=(.054,.092,.069,.104,.05)[family]
    stations=[(t, w+.025*max(t,0)**6, h+slope*max(t,0)**3+(.021 if electric else 0),
                f+.033*max(0,t)**2+.024*(abs(t)**2)*(index%3)) for t,w,h,f in stations]
    def edge(t,x):
        return t*L - (.056 if muscle else .161-.018*style)*x*x*max(0,t)**6+.111*x*x*max(0,-t)**7
    for side in [-1,1]:
        def p(x,y,z):return (x*side,y,z)
        def shell(t):
            w,h,f=cat(stations,t);w*=width
            def pt(u,y):return p(w*u,y,edge(t,u))
            return [pt(0,h),pt(.22,h+.007),pt(.43,h+.021),pt(.535,h+.018),pt(.57,h+.014),pt(.597,h+.024),pt(.65,mix(h,f,.26)),pt(.73,mix(h,f,.67)),pt(.804,mix(h,f,.945)),pt(.865,f),pt(.92,f-.012),pt(.967,f-.047),pt(.991,f-.084)]
        ts=[i/54 for i in range(-54,55)]
        # Movable upper panels with fixed fenders and recessed mechanical beds.
        for a,b,target,pivot in [(0,4,body,None),(4,17,boot,hingeR),(17,78,body,None),(78,104,bonnet,hingeF),(104,108,body,None)]:
            rows=[shell(ts[i]) for i in range(a,b+1)]
            if pivot:
                sheet(body,0,[r[5:] for r in rows],(0,1,0))
                sheet(target,0,[[sub(v,pivot) for v in r[:6]] for r in rows],(0,1,0))
                strand(body,7,[r[5] for r in rows],.005)
                for r in [rows[0],rows[-1]]:strand(body,7,r[:6],.004)
            else:sheet(body,0,rows,(0,1,0))
        bay.box(7,p(.32,.27,.675*L),(.67,.125,.55*L))
        bay.box(7,p(.32,.51,-.796*L),(.67,.215,.32*L))
        bay.box(1,p(.24,.34,.66*L),(.47,.052,.53))
        for j in range(6):
            bay.box(9,p(.24,.375,.665*L-.212+.071*j),(.36,.018,.015))
        bay.box(8,p(.40,.363,.66*L),(.08,.02,.432))
        bay.box(1,p(.22,.62,-.794*L),(.41,.03,.43))
        # Character lines and hood vents.
        for lo,hi,col in [(.384,.935,5),(-.92,-.54,5)]:
            strand(body,7,[shell(mix(lo,hi,i/26))[col] for i in range(27)],.0033)
        for j in range(5):
            t=.505+j*.026
            a,b=shell(t),shell(t+.015)
            sheet(bonnet,7,[[sub(tuple(q+(0.004 if n==1 else 0) for n,q in enumerate(v)),hingeF) for v in row[2:5]] for row in (a,b)],(0,1,0))
        # Curved door panel separated from the sill and wheel wells.
        door=Mesh();hinge=p(.872,.677,.742)
        def profile(t):
            a=shell(t)[-1];x,y,z=abs(a[0]),a[1],a[2]
            d=min(abs(z-front),abs(z-back))
            cut=R+math.sqrt(max(0,(R+.045)**2-d*d)) if d<R+.045 else .171
            cut=min(y-.009,cut)
            scoop=math.exp(-((z+.71)/.38)**2)
            return [a,p(x*1.009,mix(y,cut,.14),z),p(x*1.012,mix(y,cut,.23),z),p(x*.998,mix(y,cut,.31),z),p(x*(.989-.059*scoop),mix(y,cut,.59),z),p(x*(.974-.13*scoop),mix(y,cut,.84),z),p(x*.974,cut,z)]
        z0=-.87;z1=.783
        slices=sorted(ts+[(z+d)/L for z in [front,back] for d in [R+.046,-R-.046,R+.044,-R-.044]]+[z0/L,z1/L])
        for lo,hi,opening in [(-1,z0/L,False),(z0/L,z1/L,True),(z1/L,1,False)]:
            rows=[profile(t) for t in slices if lo<=t<=hi]
            sheet(body,0,[r[:3] for r in rows],(side,0,0))
            if opening:
                sheet(door,0,[[sub(v,hinge) for v in r[2:]] for r in rows],(side,0,0))
                for r in [rows[0],rows[-1]]:strand(body,7,r,.005)
                for i in [2,6]:strand(body,7,[r[i] for r in rows],.004)
                door.box(1,sub(p(.939,.558,-.467),hinge),(.025,.02,.128))
                add('door_'+str(side),door,hinge)
                body.box(7,p(.70,.424,0),(.095,.462,1.66))
            else:sheet(body,0,[r[2:] for r in rows],(side,0,0))
        for zz in (front,back):
            rows=[]
            for k in range(41):
                a=k*math.pi/40
                def lip(r,dx):
                    z=zz+r*math.cos(a)
                    return p(width*cat(stations,z/L)[0]+dx,R+r*math.sin(a),z)
                rows.append([lip(R+.057,-.017),lip(R+.048,.004),lip(R+.032,.007),lip(R+.025,-.004),lip(R+.026,-.184)])
            sheet(body,0,[a[:4] for a in rows],(0,1,0))
            sheet(body,7,[a[3:] for a in rows],(0,-1,0))
        # side blades and intake
        rows=[]
        for i in range(21):
            u=i/20
            x=.899+.047*math.sin(u*math.pi)
            z=.89-u*1.86
            rows.append([p(.81,.21,z),p(x,.163+.049*u*u,z),p(x+.022,.13+.035*u*u,z),p(x-.11,.12,z)])
        sheet(body,1,rows,(side,0,0))
        sheet(kit,0,[[p(.947,.159,z),p(.986,.148,z),p(.953,.124,z)] for z in [-.9,0,.91]],(0,1,0))
        sheet(body,7,[[p(.967,.59,-.89),p(.974,.212,-.92)],[p(.919,.482,-.53),p(.91,.193,-.56)],[p(.91,.256,.16),p(.91,.179,.12)]],(side,0,0))
        strand(body,0,[p(.98,.615,-.937),p(.974,.54,-.834),p(.926,.43,-.44),p(.92,.249,.16),p(.927,.217,.58)],.018)
        # Canopy and continuous curved glazing
        shift=(style-1)*.064+.022*cls-(.17 if index in [4,7,11] else 0)
        top=1.196+style*.046-cls*.009+(.048 if index in [3,4,11] else 0)
        if muscle:shift=-.149;top=1.315+.02*(index%3)
        if electric:shift=.08;top=1.212+.032*style
        if hyper:shift=.135;top=1.086+.022*style
        roofkeys=[(-1.52,.54,.755),(-1.07,.555,.924),(-.68,.552,top-.048),(-.41,.541,top),(-.04,.526,top-.008),(.29,.561,top-.113),(.77,.657,.784),(1.036,.71,.639)]
        if muscle:roofkeys=[(z,w*1.14,h+.107 if z in [-1.07,.29] else h) for z,w,h in roofkeys]
        if electric:roofkeys=[(z,w*1.034,h+(.072 if z==-1.07 else 0)) for z,w,h in roofkeys]
        roofkeys=[(z,w*(1.042 if not muscle else 1.01),h+.026*max(0,1-abs(z))) for z,w,h in roofkeys]
        def cap(z):
            w,ht=cat(roofkeys,z)
            return [p(w*i/12,ht+.058*(1-(i/12)**2),z+shift-.133*(i/12)**2*max(0,z)) for i in range(13)]
        for z0,z1,mat in [(-1.52,-.605,7),(-.605,-.535,0),(-.535,.003,1 if index%2==0 else 0),(.003,1.036,2)]:
            line=[mix(z0,z1,i/19) for i in range(20)]
            rows=[cap(z) for z in line];sheet(body,mat,rows,(0,1,0))
            panels=[]
            for z,r in zip(line,rows):
                a=r[-1]
                b=p(.783-.104*abs(z)**2,.665+.064*max(0,-z),a[2])
                panels.append([a,p(abs(a[0])+.025,a[1]-.021,a[2]),lerp3(a,b,.29),lerp3(a,b,.91),b])
            sheet(body,7 if z0<-.6 else 2,panels,(side,0,0))
            strand(body,0 if z0<0 else 1,[v[0] for v in panels],.024)
            strand(body,7,[v[-1] for v in panels],.024)
            if z0==-.535:strand(body,0,panels[0],.037)
        for j in range(5):
            z=-1.45+.109*j
            strand(body,1,cap(z),.016)
        # Carbon gills in each quarter panel, with depth under their leading edge.
        for i in range(3 if not electric else 1):
            t=-.41-.028*i
            q=shell(t)
            strand(body,1,[(a,b+.006,c) for a,b,c in q[7:11]],.009)
        for zz in (front,back):
            for k in [-1,1]:
                z=zz+k*(R+.039)
                strand(body,1,[p(width*cat(stations,z/L)[0]-.008,h,z) for h in (.182,.266,R)],.009)
        # Streamlined mirrors
        strand(body,1,[p(.76,.69,.54),p(.91,.805,.44),p(.997,.826,.45)],.022)
        rings=[]
        for z,s in [(.383,.88),(.395,1),(.456,1.05),(.524,.64),(.545,.02)]:
            rings.append([p(1.009+.132*math.cos(i*TAU/24)*s,.835+.048*math.sin(i*TAU/24)*s,z) for i in range(25)])
        sheet(body,0,rings,(side,0,0))
        sheet(body,9,[rings[0],[p(1.009,.835,.386)]*25],(0,0,-1))
        # Swept headlight recesses, dual LED guides and projector lenses.
        def lens(u,v):
            t=.997-(.048 if muscle else .088 if hyper else .063)*u-.063*v
            a=shell(t);q=.604+.369*u
            loc=[0,.22,.43,.535,.57,.597,.65,.73,.804,.865,.92,.967,.991]
            k=next(i for i in range(12) if loc[i+1]>=q)
            x,y,z=lerp3(a[k],a[k+1],(q-loc[k])/(loc[k+1]-loc[k]))
            return (x,y+.023+.009*v,z+.022)
        sheet(body,7,[[lens(i/32,v) for i in range(33)] for v in [0,.18,.4,.57,.8,1]],(0,1,1))
        for j in range(3):
            a,b,c=lens(.39+j*.212,.52)
            body.tube(9,(a,b,c),'z',[(.002,.025),(.019,.026),(.029,.02)],12)
            body.tube(5,(a,b,c),'z',[(.03,.019),(.034,0)],12)
        for lev in [.12,.93]:
            strand(body,5,[lens(i/32,lev) for i in range(0 if lev<.5 else 6,33)],.013 if lev<.5 else .007)
        for j in range(4):strand(body,5,[lens(.55+j*.084,v) for v in [.36,.62]],.007)
        # End surfaces wrap around corners. Layer the intakes above their recessed base.
        for direction in [1,-1]:
            nose=direction==1;row=shell(direction)
            def face(u,y,lift=0):
                x=abs(row[-1][0])*u
                return p(x,y,edge(direction,u*.991)+direction*(lift+.021*math.sin(u*math.pi)))
            rows=[]
            for a in row:
                u=a[0]/row[-1][0];h=a[1]
                rows.append([a,face(u,h-.032,.011),face(u,.326 if nose else .613+high,.023),face(u,.236 if nose else .495,.006),face(u,.163,-.06)])
            sheet(body,0,rows,(0,0,direction))
            shoulder=rows[-1]
            # Close the corners all the way to the undertray.
            sheet(body,0,[[face(.93,.157,.069),face(.94,.323,.057),face(.96,.432 if nose else .663+high,.035)],
             [face(1.014,.16,.046),face(1.022,.317,.045),face(1.003,.448 if nose else .661+high,.02)],
             [face(1,.168,-.004),face(1,.321,-.009),shoulder[0]]],(side,0,direction))
            for topY,lowerY,mat,lift in ([(.368,.165,7,.027)] if nose else [(.732+high,.617+high,0,.056),(.462,.145,1,.077),(.345,.173,7,.099)]):
                sheet(body,mat,[[face(u,lowerY,lift),face(u,mix(topY,lowerY,.5),lift+.008),face(u,topY,lift)] for u in [k/20 for k in range(21)]],(0,0,direction))
            for y,col,d in [(.125,1,.115),(.161,1,.131),(.178,0,.102)]:
                strand(body,col,[face(i/30,y+.026*(i/30)**2,d) for i in range(31)],.022)
            if nose:
                # A continuous sculpted splitter, lower brake ducts and recessed mesh.
                for left,right in [(0,.528),(.601,.973)]:
                    rows=[]
                    for i in range(25):
                        f=i/24; u=mix(left,right,f)
                        lower=.183+.014*u*u
                        upper=(.321+.081*u*u+.012*family if not left else .362+.102*f+.009*family)
                        if electric and not left:upper-=.061
                        rows.append([face(u,lower,.089),face(u+(.047*(1-f) if left else -.084*f),upper,.08)])
                    sheet(body,7,rows,(0,0,1))
                    strand(body,1,[a[1] for a in rows],.013)
                    for j in range(4):
                        strand(body,1,[(a,b,c+.008) for a,b,c in [lerp3(x,y,(j+1)/5) for x,y in rows]],.005)
                    for j in range(7):
                        a,b=rows[2+j*3];strand(body,1,[a,b],.003)
                strand(body,0,[face(.545,.174,.125),face(.513,.248,.112),face(.475,.365,.099),face(.596,.415,.067)],.026)
                strand(body,0,[face(u,.343+.072*u*u+.012*family,.081) for u in [0,.13,.30,.451]],.017)
                strand(body,1,[face(u,y,.1) for u,y in [(.586,.187),(.666,.314),(.93,.402)]],.014)
                strand(body,5,[face(u,y,.107) for u,y in [(.77,.38),(.945,.415),(.928,.307)]],.0085)
                strand(body,9,[face(.003,.387,.105),face(.046,.423,.104)],.008)
                if muscle:
                    strand(body,5,[face(u,.49,.076) for u in (.57,.71,.913)],.014)
            else:
                rows=[]
                for i in range(41):
                    u=i/40
                    base=.526+.071*u**3+high
                    rows.append([face(u,.361+.09*u*u,.076),face(u,base,.071),face(u,base+.102,.063)])
                sheet(body,7,rows,(0,0,-1))
                for j in range(15):
                    a,b,_=rows[j*2+7];strand(body,1,[a,b],.006)
                for j in range(3):
                    strand(body,1,[face(i/40,.407+.03*j+.073*(i/40)**3,.094) for i in range(8,41)],.005)
                # central number panel and split V insignia
                body.box(7,p(.143,.414,-L-.105),(.286,.112,.026))
                for j in range(4):
                    strand(body,9,[p(.038+j*.009,.449,-L-.126),p(.007+j*.009,.381,-L-.126)],.004)
                strand(body,0,[face(u,.355+.04*u*u,.103) for u in [0,.23,.49,.65,.85,.97]],.019)
                # Centre stop bar, lower diffuser, edge lighting and rear side reflectors.
                strand(body,6,[face(u,.701+high,.105) for u in [0,.08,.124]],.006)
                strand(body,6,[face(u,.252+.014*u,.12) for u in [.852,.926,.977]],.008)
                strand(body,1,[face(u,.288-.078*u*u,.127) for u in [0,.19,.35,.45]],.016)
                for j in range(4):
                    x=.11+j*.115
                    body.box(1,p(x,.175,-L-.119+.085*x*x),(.009,.107,.106))
                if muscle:
                    for j in range(3):
                        u=.56+j*.135
                        for k in range(3):strand(body,6,[face(u+.014*k,.48+high,.093),face(u+.06+.014*k,.633+high,.093)],.009)
                elif hyper:
                    for j in range(2):
                        strand(body,6,[face(u,y+high+j*.037,.097) for u,y in [(.08,.585),(.39,.583),(.56,.507),(.94,.626)]],.012)
                else:
                    for k in ([0] if electric else [0,1]):
                        strand(body,6,[face(i/40,.587+high+.081*(i/40)**3-k*.034,.086) for i in range(0 if not k else 18,41)],.016 if electric else .009)
                if electric:strand(body,5,[face(i/40,.493+high+.058*(i/40)**3,.095) for i in range(15,41)],.006)
                strand(body,0,[face(i/40,.747+high-.022*(i/40)**2,.098) for i in range(41)],.026)
                strand(body,1,[face(i/40,.763+high-.022*(i/40)**2,.116) for i in range(41)],.013)
                for x in ([] if electric else [.59,.738]):
                    body.tube(9,p(x,.283,-L+.111*(x/.88)**2),'z',[(-.134,.058),(-.134,.066),(-.052,.066)],32)
                    body.tube(7,p(x,.283,-L+.111*(x/.88)**2),'z',[(-.133,.059),(-.118,0)],32)
                for x in [.12,.24,.365,.468,.836]:
                    body.box(1,p(x,.174,-L-.071+.111*(x/.88)**2),(.014,.127,.138))
        if style==2:
            for j in range(3):
                strand(body,1,[p(.803,.496+j*.03,1.94),p(.889,.534+j*.028,1.83)],.009)
        if cls%2==1:
            for a in [-.13,.13]:
                strand(body,1,[p(.18+a,.736,-1.54),p(.18+a,.786,-1.89)],.011)
        # Airfoil, uprights and end plates
        strand(wing,1,[p(.498,.726,-1.76),p(.525,.967,-1.90)],.027)
        sheet(wing,1,[[p(x,.954+.041*x*x,z) for x in [0,.45,.948]] for z in [-1.77,-1.865,-2.011]],(0,1,0))
        wing.box(1,p(.952,.995,-1.89),(.017,.119,.257))
    body.box(1,(0,.129,0),(1.5,.029,3.917))
    add('bonnet',bonnet,hingeF);add('boot',boot,hingeR);add('engine_bay',bay);add('coachwork',body);add('wing',wing);add('aero',kit)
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
        annulus(10,s*.078,s*.078,R*.635,.071,48)
        annulus(1,s*.089,s*.09,.072,.027,32)
        annulus(4,s*.139,s*.139,.071,0,32)
        for bolt in range(5):
            t=TAU*bolt/5
            wheel.tube(9,(0,.049*math.cos(t),.049*math.sin(t)),"x",
                       [(s*.14,.008),(s*.145,.006),(s*.145,0)],6)
        for slot in range(24):
            t=TAU*slot/24
            wheel.tube(7,(0,R*.55*math.cos(t),R*.55*math.sin(t)),"x",
                       [(s*.079,.006),(s*.088,0)],6)
        spokes=5+(index%5)
        for k in range(spokes):
            a=TAU*k/spokes
            for split in [-1,1]:
                b=a+split*(.19+cls*.008)+(.053 if index%2 else 0)
                def blade(theta,r,offset):return (s*(.112+.033*r/.26),r*math.cos(theta)+offset*math.sin(theta),r*math.sin(theta)-offset*math.cos(theta))
                wheel.quad(4,blade(a,.051,.012),blade(a,.051,-.012),blade(b,R*.70,-.009),blade(b,R*.70,.009),(s,0,0))
                for sign in (-1,1):
                    x1=blade(a,.051,sign*.012);x2=blade(b,R*.7,sign*.009)
                    wheel.quad(1,x1,x2,sub(x2,(s*.023,0,0)),sub(x1,(s*.022,0,0)))
        annulus(1,s*.103,s*.045,R*.675,R*.675,56)
        for radius,col in [(.83,11),(.925,11),(.752,9)]:
            annulus(col,s*.126,s*.127,R*radius,R*(radius+.011),56)
        annulus(1,s*.142,s*.143,.038,.015,32)
        annulus(9,s*.143,s*.145,.025,.022,32)
        annulus(1,s*.143,s*.144,.022,0,24)
        for k in range(24):
            t=TAU*k/24
            for phase in (0,.14):
                wheel.tube(7,(0,R*.47*math.cos(t+phase),R*.47*math.sin(t+phase)),"x",[(s*.079,.004),(s*.082,0)],5)
        for k in range(3):
            annulus(11,s*.119,s*.123,R*(.952+k*.012),R*(.954+k*.012),48)
    wm=doc.addmesh(wheel)
    for s,side in [(-1,"R"),(1,"L")]:
        for z,end in [(front,"F"),(back,"B")]:
            child=doc.node("spin_"+end+side,wm)
            caliper=Mesh()
            caliper.box(8,(s*.091,-R*.033,-R*.56),(.045,.159,.085))
            caliper.box(1,(s*.116,-R*.033,-R*.58),(.006,.069,.036))
            brake=doc.node("caliper_"+end+side,doc.addmesh(caliper))
            children.append(doc.node("axle_"+end+side,position=(s*(width-.104),R,z),children=[child,brake]))
    root=doc.node("Velocity_X_"+str(index+1),children=children)
    path=OUT/("vx-%02d.glb"%(index+1));doc.save(path,root)
    import gzip
    path.with_suffix(".vxz").write_bytes(gzip.compress(path.read_bytes(),mtime=0))
    path.unlink()
    return path.with_suffix('.vxz').stat().st_size

if __name__=="__main__":
    OUT.mkdir(parents=True,exist_ok=True)
    print("Built",len(NAMES),"original cars,",sum(make(i) for i in range(len(NAMES))),"bytes")
