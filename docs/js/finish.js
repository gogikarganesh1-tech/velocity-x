import * as T from '../vendor/three.module.js';

// Ultra only. The depth buffer keeps road reflections off the sky and bodywork.
export function finishPass(renderer, camera, wet) {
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
    blur: { value: 0 },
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
 uniform bool wet;
 uniform float blur;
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
    bloom+=max(texture2D(image,v+offset).rgb-vec3(.85),vec3(0.));
    if(speed>.001)base=mix(base,texture2D(image,v-radial*speed*float(i)).rgb,.11);
  }
  gl_FragColor=vec4((base+.046*bloom)*(1.-dot(radial,radial)*.33),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`,
  });
  pass.add(new T.Mesh(quad, material));
  return {
    draw(scene, speed) {
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
      camera.updateMatrixWorld();
      uniforms.up.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
      uniforms.blur.value = Math.max(0, speed - 0.54) * 0.015;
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
