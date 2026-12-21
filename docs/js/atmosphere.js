import * as T from '../vendor/three.module.js';

// Periodic value noise sampled into one shared height/roughness texture per race.
export function asphalt(rng, low) {
  const n = low ? 256 : 768,
    values = new Uint8Array(n * n * 4);
  const field = (k) => {
    const data = Array.from({ length: k * k }, rng);
    return (x, y) => {
      const u = (x * k) / n,
        v = (y * k) / n,
        i = Math.floor(u),
        j = Math.floor(v),
        a = u - i,
        b = v - j;
      const mix = (r) => data[r * k + i] * (1 - a) + data[r * k + ((i + 1) % k)] * a;
      return mix(j) * (1 - b) + mix((j + 1) % k) * b;
    };
  };
  const broad = field(8),
    fine = field(41);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let t = (j * n + i) * 4;
      const grain = rng(),
        level = broad(i, j) * 0.69 + fine(i, j) * 0.18 + 0.13 * grain;
      values[t] = grain * 255;
      values[t + 1] = Math.min(245, 55 + Math.max(0, level - 0.29) * 349);
      values[t + 2] = level * 255;
      values[t + 3] = 255;
    }
  const map = new T.DataTexture(values, n, n);
  map.wrapT = map.wrapS = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
export function street(material, wet, night) {
  material.customProgramCacheKey = () => 'apex-road-' + Number(wet) + '-' + Number(night);
  material.onBeforeCompile = (shader) => {
    if (!wet)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      roughnessFactor=.76+.21*texture2D(roughnessMap,vRoughnessMapUv).r;`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
  #include <color_fragment>
  vec2 roadUV=vMapUv;
  float aggregate=texture2D(roughnessMap,roadUV*vec2(3.,2.)).r;
  float noiseB = texture2D(roughnessMap,roadUV*vec2(5.,.7)).b;
  diffuseColor.rgb*=.49+aggregate*.69+noiseB*.17;
  float rubber=smoothstep(.55,.97,abs(sin(roadUV.x*25.13+.24*sin(roadUV.y))));
  // Longitudinal grooves and a broken seal line in the asphalt.
  float crack=abs(roadUV.x-.362-.003*sin(roadUV.y*13.)-.006*noiseB);
  float join=1.-smoothstep(.0004,.002+min(.01,fwidth(roadUV.x)),crack);
  diffuseColor.rgb*=1.-rubber*.16-join*.38*smoothstep(.3,.75,aggregate);
  float seam=abs(fract(roadUV.y*.24+0.002*sin(roadUV.x*24.))-.5);
  diffuseColor.rgb*=.81+.19*smoothstep(.0007,.002,seam);
  ${
    wet && night
      ? `
    float wetPatch=texture2D(roughnessMap,roadUV).b;
    float x=roadUV.x+(aggregate-.5)*.018;
    float k=sin(roadUV.y*2.3+roadUV.x*4.);
    float a=pow(max(0.,1.-abs(x-.15-.07*k)*4.),3.);
    float b=pow(max(0.,1.-abs(x-.86+.04*k)*5.),2.);
    float trail=pow(.5+.5*sin(roadUV.x*115.+.68*k+2.9*(noiseB-.5)),6.);
    totalEmissiveRadiance+=vec3(.19,.25,.28)*trail*(a+b)*(.7+aggregate)*(1.-wetPatch);
    totalEmissiveRadiance+=(a*vec3(.012,.15,.45)+b*vec3(.45,.01,.109))*(1.-wetPatch)*aggregate;
    `
      : ''
  }
  `,
    );
  };
}
export function highRise(c, w, h, k, night, rng) {
  c.fillStyle = night ? '#081024' : '#3e5968';
  c.fillRect(0, 0, w, h);
  const cols = 10 + k * 2,
    rows = 24 + k * 4,
    cw = w / cols,
    rh = h / rows;
  for (let i = 0; i < cols; i++) {
    const warm = rng();
    for (let j = 0; j < rows; j++) {
      let x = i * cw,
        y = j * rh;
      const n = rng(),
        lit = n > 0.78;
      c.fillStyle = night
        ? lit
          ? warm < 0.42
            ? '#ffd4a2'
            : n > 0.96
              ? '#ebfcff'
              : '#95cfff'
          : n > 0.46
            ? '#214365'
            : '#132440'
        : n > 0.65
          ? '#8fb6c9'
          : '#537a92';
      c.fillRect(x + 1, y + 2, cw - 2, rh - 4);
      c.fillStyle = '#06091880';
      c.fillRect(x + cw * 0.5, y + 1, 1, rh - 2);
      c.fillRect(x + 2, y + rh * 0.75, cw - 3, rh * 0.18);
      if (lit) {
        c.fillStyle = '#fffbde';
        c.fillRect(x + 2, y + 3, cw - 4, 1);
        c.fillStyle = '#111726a6';
        for (let a = 0; a < 4; a++)
          c.fillRect(x + rng() * cw, y + rh * 0.78, 1 + rng() * 4, -rng() * rh * 0.36);
      }
    }
  }
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#bed9ff5c');
  g.addColorStop(0.4, '#03142433');
  g.addColorStop(0.9, '#060d2499');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let j = 0; j <= rows; j += 6) {
    c.fillStyle = '#040b17';
    c.fillRect(0, j * rh, w, 4);
  }
  if (night) {
    c.fillStyle = ['#22ceff', '#ff2d68', '#c796ff', '#50b4ff'][k];
    for (let i = 0; i < 2; i++) c.fillRect(i === 0 ? 4 : w - 6, 0, 2, h);
  }
}
export const skyShader = `
uniform vec3 top,bottom,sun;
uniform float clock,alt,cloud;
varying vec3 dir;
float noise(vec2 p) {
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 vec4 a=fract(sin(dot(i,vec2(45.7,74.3))+vec4(0.,45.7,74.3,120.))*4673.21);
 return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);
}
void main(){
 vec3 d=normalize(dir);
 float s=max(0.,dot(d,normalize(vec3(.42,alt,1.))));
 vec3 c=mix(bottom,top,smoothstep(-.04,.6,d.y));
 if(d.y>.001){
  vec2 p=1.7*d.xz/(d.y+.11)+vec2(clock*.009,0.);
  float n=noise(p)*.5+noise(p*2.2)*.27+noise(p*5.)*.13+noise(p*11.)*.07+noise(p*22.)*.03;
  c=mix(c,sun*1.4,cloud*smoothstep(.42,.74,n)*smoothstep(.01,.22,d.y)*1.65);
 }
 float haze=pow(1.-abs(d.y),8.);
 c+=vec3(.29,.23,.17)*haze*pow(s,5.);
 c+=sun*(pow(s,14.)*.09+pow(s,230.)*.28+pow(s,2700.)*.4+smoothstep(.9995,.99978,s)*2.);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
