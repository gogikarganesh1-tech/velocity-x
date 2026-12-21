import * as T from '../vendor/three.module.js';

// Ultra only. The depth buffer keeps road reflections off the sky and bodywork.
export function finishPass(renderer, camera, wet, options = {}) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return null;
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const size = new T.Vector2(),
    quad = new T.PlaneGeometry(2, 2),
    pass = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    image: { value: target.texture },
    depth: { value: target.depthTexture },
    size: { value: size },
    inv: { value: camera.projectionMatrixInverse },
    proj: { value: camera.projectionMatrix },
    up: { value: new T.Vector3() },
    wet: { value: wet },
    filmTime: { value: 0 },
    rainLevel: { value: 0 },
    blur: { value: 0 },
    focusAt: { value: 0 },
    aperture: { value: 0 },
    bloomOn: { value: options.bloom !== false },
    aoOn: { value: options.ao !== false },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
 varying vec2 v;
 uniform sampler2D image,depth;
 uniform mat4 inv,proj;
 uniform vec2 size;
 uniform vec3 up;
 uniform bool wet,bloomOn,aoOn;
 uniform float blur,filmTime,rainLevel,focusAt,aperture;
 vec3 point(vec2 uv){
  vec4 p=inv*vec4(uv*2.-1.,texture2D(depth,uv).x*2.-1.,1.);
  return p.xyz/p.w;
 }
 vec3 reflection(vec3 p,vec3 n){
  vec3 ray=reflect(normalize(p),n);
  for(int i=1;i<=18;i++){
   float s=float(i);
   vec3 q=p+ray*(.16*s+.055*s*s);
   vec4 clip=proj*vec4(q,1.);
   vec2 a=.5+.5*clip.xy/clip.w;
   if(clip.w<=0.||any(lessThan(a,vec2(0.)))||any(greaterThan(a,vec2(1.))))break;
   float diff=point(a).z-q.z;
   if(diff>0.&&diff<.35+.11*s){
    float edge=smoothstep(0.,.09,min(min(a.x,a.y),min(1.-a.x,1.-a.y)));
    return texture2D(image,a).rgb*edge*(1.-s/20.);
   }
  }
  return vec3(0.);
 }
 void main(){
  vec3 p=point(v);
  vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
  vec3 base=texture2D(image,v).rgb;
  if(wet&&dot(normal,up)>.96&&dot(p,up)<-.6&&p.z> -65.)base+=.22*reflection(p,normal);
  vec2 radial=v-vec2(.5,.52);
  float speed=blur*smoothstep(.18,.64,length(radial));
  vec3 bloom=vec3(0.);
  for(int i=0;i<8;i++){
    float a=float(i)*.785398;
    vec2 offset=vec2(sin(a),cos(a))*(i%2==0?3.:7.)/size;
    if(aoOn){vec3 gap=point(v+offset*1.7)-p;float occlusion=max(0.,dot(normal,normalize(gap))-.16)*(1.-smoothstep(.06,1.55,length(gap)));base*=1.-.083*occlusion;}
    if(bloomOn)bloom+=max(texture2D(image,v+offset).rgb-vec3(.85),vec3(0.));
    if(speed>.001)base=mix(base,texture2D(image,v-radial*speed*float(i)).rgb,.11);
  }
  if(rainLevel>.02){
    vec2 cell=v*vec2(37.,21.)+vec2(.0,filmTime*.34);
    vec2 i=floor(cell);
    float seed=fract(sin(dot(i,vec2(127.1,311.7)))*43758.545);
    vec2 local=fract(cell)-vec2(.24+.49*seed,.38+.19*sin(seed*68.));
    float len=length(local*vec2(1.,.77));
    float mask=(1.-smoothstep(.06,.102,len))*smoothstep(.86,.98,seed)*rainLevel;
    vec3 shifted=texture2D(image,v+local*.122).rgb+vec3(.23)*smoothstep(.046,.091,len);
    base=mix(base,shifted,mask*.86);
  }
  if(aperture>0.){
    float blurRadius=clamp(abs(-p.z-focusAt)/max(.01,-p.z)-.17,0.,1.)*aperture;
    vec3 field=base;
    for(int j=0;j<12;j++){
       float angle=2.39996*float(j);
       vec2 pt=v+vec2(cos(angle),sin(angle))*sqrt(float(j)+1.)*blurRadius*3.8/size;
       field+=texture2D(image,pt).rgb;
    }
    base=mix(base,field/13.,smoothstep(.005,.18,blurRadius));
  }
  gl_FragColor=vec4((base+.046*bloom)*(1.-dot(radial,radial)*.33),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`,
  });
  pass.add(new T.Mesh(quad, material));
  return {
    weather(time, level) {
      uniforms.filmTime.value = time;
      uniforms.rainLevel.value = level;
    },
    draw(scene, speed, range = 0, aperture = 0) {
      uniforms.focusAt.value = range;
      uniforms.aperture.value = aperture;
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
      camera.updateMatrixWorld();
      uniforms.up.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
      uniforms.blur.value = options.blur === false ? 0 : Math.max(0, speed - 0.54) * 0.015;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(pass, ortho);
    },
    dispose() {
      target.dispose();
      material.dispose();
      quad.dispose();
    },
  };
}
