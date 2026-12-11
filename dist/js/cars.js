import * as THREE from '../vendor/three.module.js';

const templates = new Map();
const shared = new Map();
let loader;
const PAINTS = ['#ff581c','#19bdcb','#a6b5cd','#a38aff','#f9bf35','#35bb89','#ba4267','#55769b','#1fb3df','#cddbef','#9b65ee','#ed8c43','#dbef58','#64dae9','#bdedef'];
const ALLOYS = ['#c4cdd5','#596774','#bc9060'];
const finite = (value, alternative=0) => Number.isFinite(Number(value)) ? Number(value) : alternative;
function asset(key, factory) {
  if (!shared.has(key)) shared.set(key,factory());
  return shared.get(key);
}
const box = () => asset('box',() => new THREE.BoxGeometry());
const cylinder = () => asset('cylinder',() => new THREE.CylinderGeometry(1,1,1,16));
function fixed(name,color,metalness,roughness,light=false) {
  return asset('mat_'+name,() => light ? new THREE.MeshBasicMaterial({color}) : new THREE.MeshStandardMaterial({color,metalness,roughness}));
}
function part(root, geo, mat, x,y,z, sx=1,sy=1,sz=1) {
  const m=new THREE.Mesh(geo,mat);
  m.position.set(x,y,z);m.scale.set(sx,sy,sz);
  m.castShadow=true;m.receiveShadow=true;root.add(m);return m;
}
function profile(index) {
  // Compact closed loft for distant cars and the first frame before the GLB resolves.
  return asset('shell_'+index,() => {
    const t=Math.floor(index/3);
    const rings=[[-2.00,.77,.54],[-1.72,.94,.68],[-1.32,.98,.76],[-.65,.91,.64],[.02,.85,.61],[.83,.91,.66],[1.36,.95,.69],[1.78,.86,.53],[2.04,.75,.43]];
    const pos=[],ids=[];
    for(const [z,w,h] of rings) {
      for(const [x,y] of [[-.82,.22],[-1,.50],[-.88,.87],[-.48,1],[0,.96],[.48,1],[.88,.87],[1,.50],[.82,.22],[0,.12]]) pos.push(x*w*(1+t*.018),.13+y*(h-.08),z*(1+t*.019));
    }
    const n=10;
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n,c=b+n,d=a+n;ids.push(a,c,b,a,d,c);
    }
    for(let i=1;i<n-1;i++){ids.push(0,i,i+1);const k=(rings.length-1)*n;ids.push(k,k+i+1,k+i)}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(ids);geo.computeVertexNormals();return geo;
  });
}
function cabin(index) {
  return asset('cabin_'+index,() => {
    const pos=[],ix=[],level=Math.floor(index/3),z=index%3*.05;
    for(const [p,w,y] of [[-1.35,.74,.65],[-.66,.53,1.23-level*.03],[-.04,.49,1.25-level*.03],[.89,.72,.66]]) {
      for(const [side,h] of [[-1,.63],[-w/.77,y],[w/.77,y],[1,.63]])pos.push(side*.77,h,p+z);
    }
    for(let j=0;j<3;j++)for(let i=0;i<3;i++){const a=j*4+i;ix.push(a,a+5,a+1,a,a+4,a+5)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();return g;
  });
}
function lowMesh(index,paint,rim,tail) {
  const g=new THREE.Group(),dark=fixed('carbon','#242a32',.28,.59),tire=fixed('tire','#121820',.05,.91),glass=fixed('glass','#42596d',.48,.18);
  glass.side=THREE.DoubleSide;
  part(g,profile(index),paint,0,0,0);part(g,cabin(index),glass,0,0,0);
  const wheelGroups=[];
  for(const side of [-1,1]) {
    for(const z of [-1.31,1.29]) {
      const wheel=new THREE.Group();wheel.position.set(side*(.865+Math.floor(index/3)*.014),.335,z);g.add(wheel);
      const ax=new THREE.Group();wheel.add(ax);ax.rotation.z=Math.PI/2;
      part(ax,cylinder(),tire,0,0,0,.335,.235,.335);
      part(ax,cylinder(),rim,0,-side*.121,0,.23,.012,.23);wheelGroups.push(wheel);
    }
    const f=part(g,box(),fixed('head','#d0f7ff',0,0,true),side*.55,.487,2.033,.37,.047,.047);f.rotation.z=-side*.14;
    part(g,box(),tail,side*.49,.481,-2.02,.49,.046,.04);
    part(g,box(),dark,side*.86,.215,0,.13,.07,1.80);
  }
  part(g,box(),dark,0,.251,-2.005,1.66,.144,.13);part(g,box(),dark,0,.233,2.012,1.52,.077,.15);
  const wing=new THREE.Group();
  part(wing,box(),dark,0,.834,-1.69,1.78,.056,.205);
  for(const s of [-1,1])part(wing,box(),dark,s*.52,.754,-1.69,.064,.15,.08);
  g.add(wing);
  return {g,wing,wheelGroups};
}
// Detail lives on the cached near model and shares geometry across the fleet.
function addCockpit(model,index){
  const cabin=new THREE.Group();
  cabin.name='cockpit_detail';
  const trim=fixed('cabin','#282b33',.12,.73);
  const leather=fixed('leather','#464750',.04,.82);
  const screen=fixed('display','#89d7ec',0,0,true);
  const seat=asset('seat',()=>new THREE.CapsuleGeometry(.19,.13,4,12));
  const steering=asset('steering',()=>new THREE.TorusGeometry(.105,.014,8,24));
  const offset=(index%3-1)*.095+Math.floor(index/3)*.025;
  for(const x of [-.28,.28]){
    part(cabin,box(),leather,x,.695,-.24+offset,.35,.07,.39);
    const back=part(cabin,seat,leather,x,.81,-.39+offset,.9,.63,.24);
    back.rotation.x=-.23;
    part(cabin,box(),trim,x,.978,-.44+offset,.19,.108,.12);
  }
  part(cabin,box(),trim,0,.82,.31+offset,1.07,.11,.22);
  part(cabin,box(),leather,0,.747,-.033+offset,.15,.10,.61);
  part(cabin,steering,trim,-.28,.86,.14+offset).rotation.x=.22;
  part(cabin,box(),trim,-.28,.86,.14+offset,.19,.026,.021);
  part(cabin,box(),screen,-.28,.895,.285+offset,.14,.030,.012);
  model.add(cabin);
}

function contactShadow(){
  const texture=asset('contact-shadow-texture',()=>{
    const size=32,pixels=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const radius=Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1);
      pixels[(y*size+x)*4+3]=Math.round(255*Math.max(0,1-radius*radius)**2);
    }
    const map=new THREE.DataTexture(pixels,size,size);
    map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
    return map;
  });
  const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,opacity:.73,polygonOffset:true,polygonOffsetFactor:-2});
  const shadow=new THREE.Mesh(asset('shadow-plane',()=>new THREE.PlaneGeometry(2.9,5.2)),material);
  shadow.name='contact_shadow';
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.012;
  return shadow;
}

async function template(index) {
  if(!templates.has(index)){
    const path='../assets/models/vx-'+String(index+1).padStart(2,'0')+'.glb';
    const promise=(async()=>{
      loader ||= import('../vendor/GLTFLoader.js').then(({GLTFLoader})=>new GLTFLoader());
      const model=(await (await loader).loadAsync(new URL(path,import.meta.url).href)).scene;
      addCockpit(model,index);
      return model;
    })();
    templates.set(index,promise);promise.catch(()=>templates.delete(index));
  }
  return templates.get(index);
}
function legitimateColor(value,fallback) {
  return typeof value==='string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}
function addExhaust(group) {
  const flame=asset('flame',()=>new THREE.ConeGeometry(.10,.75,8));
  const bloom=fixed('flame','#57d8ff',0,0,true),hot=fixed('core','#ecf8ff',0,0,true);
  const fire=new THREE.Group();
  for(const x of [-.56,.56]){
    const outer=part(fire,flame,bloom,x,.27,-2.35,1,1,1);
    outer.rotation.x=-Math.PI/2;outer.castShadow=false;
    const core=part(fire,flame,hot,x,.27,-2.22,.65,.58,.65);core.rotation.x=-Math.PI/2;core.castShadow=false;
  }
  fire.visible=false;group.add(fire);return fire;
}
/**
 * Returns a renderable metre-scale car synchronously. World-forward is local +Z.
 * The near model loads once per model index; geometry and neutral materials are shared.
 */
export function makeCar(spec={},custom={}) {
  const index=Math.max(0,Math.min(14,Math.floor(finite(spec.modelIndex)))),group=new THREE.Group();
  const hex=legitimateColor(custom.paint,legitimateColor(spec.color,PAINTS[index])),rimHex=ALLOYS[Math.max(0,Math.min(2,Math.floor(finite(custom.wheels))))];
  const finish=Math.floor(index/3);
  const paint=new THREE.MeshPhysicalMaterial({color:hex,metalness:.44+finish*.055,roughness:.23,clearcoat:1,clearcoatRoughness:.10,envMapIntensity:1.45,side:THREE.DoubleSide});
  const glazing=new THREE.MeshPhysicalMaterial({color:'#507089',metalness:.30,roughness:.12,clearcoat:1,clearcoatRoughness:.08,envMapIntensity:1.35,side:THREE.FrontSide,transparent:true,opacity:.52,depthWrite:false});
  const rim=new THREE.MeshStandardMaterial({color:rimHex,metalness:.73,roughness:.29,side:THREE.DoubleSide});
  const tail=new THREE.MeshStandardMaterial({color:'#5f1023',emissive:'#ff193a',emissiveIntensity:.85,roughness:.25});
  const low=lowMesh(index,paint,rim,tail),lod=new THREE.LOD();lod.addLevel(low.g,0);group.add(lod);
  const wing=custom.spoiler===undefined ? index>=7 : Boolean(custom.spoiler);low.wing.visible=wing;
  const state={index,low,lod,paint,rim,glazing,tail,hex:new THREE.Color(hex),wing,kit:finite(custom.bodyKit),exhaust:addExhaust(group),axles:[],spins:[],doors:[],doorFrac:0,wheelAngle:0,damage:-1,closed:false,high:null};
  if(!custom.ghost){
    state.shadow=contactShadow();
    group.add(state.shadow);
  }
  if(custom.ghost){
    state.ghostMaterial=new THREE.MeshBasicMaterial({
      color:'#d8a3ff',transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide
    });
    low.g.traverse(n=>{if(n.isMesh){n.material=state.ghostMaterial;n.castShadow=false}});
  }
  if(custom.neon) {
    const material=new THREE.MeshBasicMaterial({color:legitimateColor(custom.neon,'#33dfff'),transparent:true,opacity:.26,depthWrite:false});
    const g=asset('underlight',()=>new THREE.CircleGeometry(1,28));
    const halo=part(group,g,material,0,.039,0,.99,1.90,1);halo.rotation.x=-Math.PI/2;halo.castShadow=false;
    const strips=[];
    for(const s of [-1,1])strips.push(part(group,box(),material,s*.90,.185,0,.033,.027,1.69));
    state.glow=material;
  }
  group.name=spec.name||'Velocity X';group.userData.vehicle=state;
  // Callers can await readiness for photo mode or tests. Fallback stays usable on failure.
  group.userData.modelReady=template(index).then(base=>{
    if(state.closed)return false;
    const high=base.clone(true);
    high.traverse(n=>{
      if(n.name.startsWith('door_'))state.doors.push(n);
      if(n.name.startsWith('spin_'))state.spins.push(n);
      if(n.name.startsWith('axle_F'))state.axles.push(n);
      if(n.name==='wing')n.visible=state.wing;
      if(n.name==='aero')n.visible=state.kit>0;
      if(n.name==='cockpit_detail'&&state.ghostMaterial)n.visible=false;
      if(!n.isMesh)return;
      n.castShadow=!state.ghostMaterial;n.receiveShadow=!state.ghostMaterial;
      if(state.ghostMaterial){n.material=state.ghostMaterial;return}
      const customized=mat=>mat.name==='vx_paint'?paint:mat.name==='vx_rim'?rim:mat.name==='vx_glass'?glazing:mat.name==='vx_tail'?tail:mat;
      n.material=Array.isArray(n.material)?n.material.map(customized):customized(n.material);
      if(n.material===glazing)n.castShadow=false;
    });
    state.high=high;
    // Keep near and distant representations in separate LOD slots.
    lod.remove(low.g);lod.levels.length=0;lod.addLevel(high,0);lod.addLevel(low.g,custom.showroom?Infinity:48);
    return true;
  }).catch(()=>false);
  return group;
}
export function updateCarVisual(group,telemetry={},dt=1/60) {
  const s=group?.userData.vehicle;
  if(!s||s.closed)return;
  const elapsed=finite(telemetry.time),speed=finite(telemetry.speed);
  dt=Math.min(.15,Math.max(0,finite(dt)));
  s.wheelAngle=(s.wheelAngle+speed*dt/.34)%(Math.PI*2);
  for(const node of s.spins)node.rotation.x=s.wheelAngle;
  for(const node of s.axles)node.rotation.y=-finite(telemetry.steer)*.49;
  s.doorFrac+=((telemetry.doors?1:0)-s.doorFrac)*(1-Math.exp(-4*dt));
  for(const door of s.doors)door.rotation.x=1.10*s.doorFrac;
  const spring=speed>1 ? (Math.sin(elapsed*speed*.18)*.008+Math.cos(elapsed*13)*.003) : 0;
  s.lod.position.y=spring;s.lod.rotation.z+=(finite(telemetry.steer)*Math.min(.047,Math.abs(speed)*.00065)-s.lod.rotation.z)*(1-Math.exp(-5*dt));
  const damage=Math.min(1,Math.max(0,finite(telemetry.damage)));
  if(Math.abs(damage-s.damage)>.015){
    s.damage=damage;s.paint.color.copy(s.hex).multiplyScalar(1-damage*.42);s.paint.roughness=.23+.35*damage;s.paint.clearcoat=1-.76*damage;
    if(s.high){const body=s.high.getObjectByName('coachwork');if(body){body.scale.z=1-damage*.035;body.rotation.z=damage*.007}}
  }
  if(s.shadow){
    const height=Math.max(0,finite(telemetry.height));
    s.shadow.position.y=.012-height;
    s.shadow.material.opacity=.73/(1+height*1.5);
  }
  s.tail.emissiveIntensity=telemetry.brake?3.2:.85;
  s.exhaust.visible=Boolean(telemetry.boost);
  if(s.exhaust.visible){const pulse=.90+.12*Math.sin(elapsed*46);s.exhaust.scale.set(1,pulse,pulse);s.exhaust.position.z=-2.05*(1-pulse)}
}
export function disposeCar(group) {
  const s=group?.userData.vehicle;
  if(!s||s.closed)return;
  s.closed=true;group.removeFromParent();s.paint.dispose();s.rim.dispose();s.glazing.dispose();s.tail.dispose();s.shadow?.material.dispose();s.ghostMaterial?.dispose();s.glow?.dispose();group.clear();
}
