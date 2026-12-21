"""Optional browser capture tasks for Velocity X. Run from the project root."""
import base64, functools, http.server, os, threading, argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

cli = argparse.ArgumentParser(description=__doc__)
cli.add_argument("action",choices=["tracks","fleet","benchmark"])
cli.add_argument("--swiftshader",action="store_true",help="Use CPU-based WebGL 2 for headless testing")
args=cli.parse_args()
os.chdir(Path(__file__).resolve().parents[1])
Path('screenshots').mkdir(exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,format,*a):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory="dist"))
threading.Thread(target=server.serve_forever,daemon=True).start()
pw=sync_playwright().start()
flags=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] if args.swiftshader else []
b=pw.chromium.launch(executable_path=os.environ.get("VX_CHROMIUM"),args=flags)
page=b.new_page(viewport={"width":1280,"height":760},service_workers="block")
errors=[]
page.on("pageerror",lambda e:errors.append(str(e)))
page.on("console",lambda m:errors.append(m.text[:1700]) if m.type=="error" else None)
page.goto(f"http://127.0.0.1:{server.server_port}/")
page.wait_for_timeout(1250)
if args.action=="tracks":
 page.set_viewport_size(dict(width=1040,height=584))
 page.evaluate("""async()=>{
  const {Visuals}=await import('./js/render.js'),{CARS,stats}=await import('./js/data.js'),{Simulation}=await import('./js/simulation.js');
  const v=new Visuals();window.v=v;const host=document.getElementById('view');document.getElementById('drive').hidden=false;
  window.run=async(id,dist)=>{
  const c=CARS[{mountain:0,desert:13,paradise:6,valley:15,warangal:18,mumbai:19,hyderabad:24,london:20,paris:22,rainforest:23,iceland:21}[id]||0];
  const tr=v.race(host,id,c,{},{quality:'Medium'}),s=new Simulation(tr,'free',stats(c),{assist:true});
  s.player.s=dist*tr.length;
  v.populate(s,c,{bodyKit:2,spoiler:1});
  await Promise.all(v.cars.map(car=>car.userData.modelReady));
  v.first=true;v.cameraIndex=['desert','paradise','mumbai','warangal','hyderabad','london','paris','iceland','rainforest'].includes(id)?0:3;v.renderRace(s,.02);
  };
 }""")
 for track,d in [('mountain',.023),('neon',.024),('tokyo',.11),('europe',.12),('newyork',.027),('island',.12),('coast',.081),('cyber',.072),('dubai',.51),('himalaya',.15),('valley',.035),('desert',.035),('paradise',.28),('mumbai',.013),('warangal',.018),('hyderabad',.017),('london',.021),('paris',.015),('rainforest',.042),('iceland',.038)]:
  if os.environ.get("VX_ONLY") and track not in os.environ["VX_ONLY"].split(","): continue
  page.evaluate(f"run('{track}',{d})")
  page.screenshot(path=f'screenshots/{track}.jpg',quality=95)
  print(track)
if args.action=='fleet':
 page.evaluate("""async()=>{
 const T=await import('./vendor/three.module.js'),{makeCar,updateCarVisual,disposeCar}=await import('./js/cars.js'),{CARS}=await import('./js/data.js'),{softBoxes}=await import('./js/studio.js');
 const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 r.setSize(490,245);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.35;
 const camera=new T.PerspectiveCamera(33,2,.05,30),scene=new T.Scene();scene.environment=softBoxes();
 scene.add(new T.HemisphereLight(0xffffee,0x7582a2,1.05));
 const l=new T.DirectionalLight(0xffe4d3,2);l.position.set(-1,4,4);scene.add(l);
 window.build=async i=>{
  let c=CARS[i],car=makeCar(c,c.rounds?{spoiler:1,bodyKit:2,wheels:1}:{});
  if(!await car.userData.modelReady)throw Error(c.name);
  scene.add(car);
  camera.position.set(4,1.75,3.5);
  camera.lookAt(0,.53,.23);
  updateCarVisual(car,{time:0},0);r.render(scene,camera);const s=r.domElement.toDataURL('image/webp',.93).split(',')[1];
  camera.position.set(0,1.71,-6.35);camera.lookAt(0,.65,-.82);r.render(scene,camera);
  const t=document.createElement('canvas');t.width=490;t.height=245;const g=t.getContext('2d');g.drawImage(r.domElement,0,0);const pixels=g.getImageData(0,0,490,245).data;
  let l=490,top=245,right=0,bot=0;
  for(let y=0;y<245;y++)for(let x=0;x<490;x++)if(pixels[(490*y+x)*4+3]>120){
   l=Math.min(l,x);right=Math.max(right,x);top=Math.min(top,y);bot=Math.max(bot,y)
  }
  let out=document.createElement('canvas');out.width=right-l+5;out.height=bot-top+5;out.getContext('2d').drawImage(t,2-l,2-top);
  disposeCar(car);return [s,out.toDataURL('image/webp',.93).split(',')[1]];
 }
 }""")
 for i in range(25):
  data=page.evaluate(f"build({i})")
  open(f'dist/assets/models/rear-{i+1:02d}.webp','wb').write(base64.b64decode(data[0]))
  open(f'dist/assets/models/chase-{i+1:02d}.webp','wb').write(base64.b64decode(data[1]))
  print('ok',i,len(data))
if args.action=='benchmark':
 page.set_viewport_size(dict(width=640,height=360))
 print(page.evaluate("""async()=>{
  const {Visuals}=await import('./js/render.js'),{CARS,stats}=await import('./js/data.js'),{Simulation}=await import('./js/simulation.js');
  const v=new Visuals();window.v=v;
  const host=document.getElementById('view');document.getElementById('drive').hidden=false;
  const gl=v.renderer.getContext();
  const card=gl.getExtension('WEBGL_debug_renderer_info');
  window.bench=async(quality)=>{
  const c=CARS[0],start=performance.now();
  const tr=v.race(host,'neon',c,{},{quality,dayCycle:true}),s=new Simulation(tr,'quick',stats(c),{assist:true});
  v.populate(s,c,{});for(let i=0;i<144;i++)s.step(1/60,{gas:1,steer:0,brake:0,drift:false});
  const models=await Promise.all(v.cars.map(car=>car.userData.modelReady));
  const data=new Uint8Array(4);
  const eco=quality==='Eco';
  if(eco)await Promise.allSettled([v.roadCanvas.art,...v.roadCanvas.baked.values()].map(img=>img.decode()));
  const frame=()=>{
  s.step(1/60,{gas:1,steer:0,brake:0,drift:false});
  v.renderRace(s,1/60);
  if(eco)v.ctx.getImageData(320,180,1,1);else gl.readPixels(320,180,1,1,gl.RGBA,gl.UNSIGNED_BYTE,data);
  };
  frame();frame();
  const loadMs=performance.now()-start;
  const frames=eco?120:10,t=performance.now();for(let i=0;i<frames;i++)frame();
  const elapsed=performance.now()-t;
  return {quality,models,loadMs,elapsed,frames,fps:frames*1000/elapsed,res:eco?[v.canvas.width,v.canvas.height]:[gl.drawingBufferWidth,gl.drawingBufferHeight],glError:gl.getError()};
  };
  return gl.getParameter(card?card.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
 }"""))
 for q in ['Eco','Low','Medium','High','Ultra','Extreme']:
  print(page.evaluate(f"bench('{q}')"))

b.close()
pw.stop()
server.shutdown()
if errors:raise RuntimeError(str(errors))
