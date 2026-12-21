import * as T from '../vendor/three.module.js';

// Linear radiance map. The narrow softboxes put highlights along the fenders even in shadow.
export function softBoxes(night = false) {
  const w = 512,
    h = 256,
    pix = new Uint16Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = (x / w) * Math.PI * 2,
        b = y / h;
      const side = Math.abs(Math.sin(a * 2)),
        ceiling = b > 0.54;
      const strip = Math.abs(b - 0.65 - 0.066 * Math.sin(2 * a)) < 0.022 && side > 0.24;
      const panel = b > 0.74 && b < 0.86 && Math.cos(3 * a) > 0.19;
      const rim = b > 0.42 && b < 0.64 && Math.cos(11 * a) > 0.983;
      const intensity = strip
        ? 7
        : panel
          ? 4
          : rim
            ? 2.8
            : ceiling
              ? 0.16 + 0.25 * side
              : b > 0.43
                ? 0.035
                : 0.11;
      const col = night
        ? Math.cos(3 * a) > 0.1
          ? [0.055, 0.51, 1]
          : [1, 0.09, 0.19]
        : Math.cos(3 * a) > 0.03
          ? [0.79, 0.91, 1]
          : [1, 0.91, 0.82];
      for (let i = 0; i < 3; i++) pix[4 * (y * w + x) + i] = T.DataUtils.toHalfFloat(intensity * col[i]);
      pix[4 * (y * w + x) + 3] = 15360;
    }
  const map = new T.DataTexture(pix, w, h, T.RGBAFormat, T.HalfFloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
export function studio(scene, mini, quality) {
  scene.background = new T.Color(0x121417);
  scene.environment = softBoxes();
  scene.add(new T.HemisphereLight(0xf7f5ff, 0x393334, 0.84));
  for (const [c, x, y, z, p] of [
    [0xffedda, -5, 5, 4, 1.72],
    [0xc0d3ff, 4, 3, -5, 1.82],
    [0xfff5e8, 1, 5, 2, 1.1],
  ]) {
    const l = new T.DirectionalLight(c, p);
    l.position.set(x, y, z);
    scene.add(l);
  }
  const bg = new T.Mesh(
    new T.CylinderGeometry(11, 11, 12, 112, 1, true),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader:
        'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 st;
   void main(){
    float x=st.x*6.28318,y=st.y-.5;
    float glow=.5+.5*cos(3.*x-1.);
    float fin=abs(fract(st.x*210.)-.5);
    float panel=smoothstep(.03,.052,fin)*(.4+.45*fin);
    vec3 rgb=vec3(.024,.029,.038)*(.4+1.8*glow)*(.35+panel);
    rgb+=vec3(.32,.39,.5)*exp(-abs(y-.046)*14.)*glow*(.55+panel);
    float beam=smoothstep(.934,.996,cos(x*12.))*.4+.6;
    rgb*=mix(.84,1.,beam);
    rgb+=vec3(1.,.018,.012)*exp(-abs(y-.021)*150.)*(.22+glow*.44);
    rgb+=vec3(2.1,.012,.009)*(1.-smoothstep(.001,.0016,abs(y-.021)));
    float slat=abs(fract(7.*st.x-y*.41)-.5);
    rgb+=vec3(.64,.71,.88)*exp(-slat*26.)*smoothstep(.05,.28,y)*.9;
    rgb+=vec3(.9,.94,1.)*(1.-smoothstep(.002,.006,slat))*smoothstep(.045,.055,y)*3.;
    rgb+=vec3(.84,.92,1.)*exp(-abs(y-.29)*230.)*1.3;
    gl_FragColor=vec4(rgb,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
    }),
  );
  scene.add(bg);
  const mirror = new T.WebGLRenderTarget(1, 1),
    virtual = new T.PerspectiveCamera();
  const floor = new T.Mesh(
    new T.PlaneGeometry(90, 90),
    new T.ShaderMaterial({
      uniforms: {
        reflection: { value: mirror.texture },
        hasMirror: { value: quality !== 'Low' },
      },
      vertexShader: `varying vec4 screen;varying vec3 pos;void main(){pos=(modelMatrix*vec4(position,1.)).xyz;screen=projectionMatrix*viewMatrix*vec4(pos,1.);gl_Position=screen;}`,
      fragmentShader: `varying vec4 screen;varying vec3 pos;uniform sampler2D reflection;uniform bool hasMirror;
    void main(){
     vec2 p=pos.xz;
     float r=length(p);
     vec2 grid=abs(fract(p/1.6)-.5);
     float edge=smoothstep(.495,.5,max(grid.x,grid.y));
     vec3 c=vec3(.034,.036,.041)*(.71+.73*smoothstep(1.,6.,r));
     if(hasMirror){
      vec2 uv=screen.xy/screen.w*vec2(.5,-.5)+.5;
      vec3 color=vec3(0.);
      float width=.001+max(0.,r-1.2)*.002;
      for(int j=-3;j<=3;j++)color+=texture2D(reflection,uv+vec2(0.,float(j)*width)).rgb;
      c+=color/7.*.40;
     }
     c*=1.-edge*.32;
     c+=vec3(.1,.105,.11)*(1.-smoothstep(.004,.018,abs(r-3.7)));
     c+=vec3(.19,.20,.22)*exp(-abs(r-3.7)*1.8)*.15;
     c*=.945+.055*fract(4749.5*sin(dot(floor(p*132.),vec2(32.51,64.2))));
     c*=.16+.84*smoothstep(.55,1.37,length(p/vec2(1.16,2.26)));
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.01;
  scene.add(floor);
  const target = new T.Vector3();
  return {
    render(renderer, camera) {
      if (!floor.material.uniforms.hasMirror.value) return;
      camera.updateMatrixWorld();
      const scale = Math.min(1, 900 / renderer.domElement.width);
      mirror.setSize(
        Math.max(1, Math.round(renderer.domElement.width * scale)),
        Math.max(1, Math.round(renderer.domElement.height * scale)),
      );
      virtual.copy(camera, false);
      virtual.position.y *= -1;
      camera.getWorldDirection(target);
      target.y *= -1;
      virtual.lookAt(target.add(virtual.position));
      floor.visible = false;
      renderer.setRenderTarget(mirror);
      renderer.render(scene, virtual);
      renderer.setRenderTarget(null);
      floor.visible = true;
    },
    dispose() {
      mirror.dispose();
    },
  };
}
