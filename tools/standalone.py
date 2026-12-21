"""Pack the complete single-player game for double-click use. Requires esbuild on PATH."""
from pathlib import Path
import re,base64,json,gzip,subprocess,sys
root=Path(__file__).resolve().parents[1]
dist=root/'dist'
def b64(data):return base64.b64encode(data).decode()
def text(path):return (dist/path).read_text()
html=text('index.html')
html=re.sub(r'\s*<link [^>]+>','',html)
css=text('style.css')+'\n'+text('tour.css')+'\n'+text('apex.css')
for font in (dist/'vendor').glob('*.woff2'):
 css=css.replace('./vendor/'+font.name,'data:font/woff2;base64,'+b64(font.read_bytes()))
html=html.replace('</head>','<style>'+css+'</style></head>')
files={}
for file in sorted((dist/'assets').rglob('*')):
 if file.suffix not in ('.vxz','.webp'):continue
 data=file.read_bytes()
 files['./'+file.relative_to(dist).as_posix()]=b64(data)
boot="""const packed=ASSETS;
const raw=path=>Uint8Array.from(atob(packed[path]),x=>x.charCodeAt(0));
const urls=new Map();
window.VX_PACK={
 url(p){
  if(!urls.has(p)) urls.set(p,URL.createObjectURL(new Blob([raw(p)],{type:'image/webp'})));
  return urls.get(p);
 },
 async read(p){
   const stream=new Blob([raw(p)]).stream().pipeThrough(new DecompressionStream('gzip'));
   return new Response(stream).arrayBuffer();
 }
};
""".replace('ASSETS',json.dumps(files))
bundle=subprocess.check_output(['esbuild','js/app.js','--bundle','--format=iife','--target=es2022','--minify','--legal-comments=inline'],cwd=dist).decode()
html=html.replace('<script type="module" src="./js/app.js"></script>','<script>'+boot+bundle.replace('</script','<\\/script')+'</script>')
license_text='\n'.join(p.read_text() for p in (dist/'vendor').glob('LICENSE*'))
html+='\n<!--\n'+license_text.replace('--','- -')+'\n-->'
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'Velocity-X-6-Play.html'
out.write_text(html)
print(out,out.stat().st_size)
