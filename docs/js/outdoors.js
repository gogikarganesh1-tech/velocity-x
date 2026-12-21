import * as T from '../vendor/three.module.js';

// Two overlapping, closed ridgelines, built around the bounds of each route.
export function horizon(track, low) {
  const { theme, mapPoints } = track;
  const winter = theme === 'snow',
    alpine = theme === 'country',
    sand = theme === 'desert';
  const xx = mapPoints.map((p) => p.x),
    zz = mapPoints.map((p) => p.z);
  const cx = (Math.max(...xx) + Math.min(...xx)) * 0.5,
    cz = (Math.max(...zz) + Math.min(...zz)) * 0.5;
  const r = Math.max(...mapPoints.map((p) => Math.hypot(p.x - cx, p.z - cz))) + 70;
  const N = low ? 180 : 420,
    M = low ? 9 : 20,
    positions = [],
    indices = [],
    colors = [];
  const stone = new T.Color(sand ? '#994725' : winter ? '#42516c' : alpine ? '#485056' : '#44636a');
  const foot = new T.Color(sand ? '#efb36b' : winter ? '#94adce' : alpine ? '#315c47' : '#236755');
  const snow = new T.Color('#f6fbff');
  for (let band = 0; band < 2; band++) {
    let first = positions.length / 3;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2 + band * 0.6 + track.index * 0.4;
      const z = Math.sin(a),
        x = Math.cos(a);
      const f =
        0.56 +
        0.17 * Math.sin(7 * a) +
        0.12 * Math.sin(13 * a + 0.3) +
        0.08 * Math.sin(23 * a) +
        0.055 * Math.sin(39 * a) +
        0.025 * Math.sin(83 * a);
      const peak = (winter ? 328 : alpine ? 261 : sand ? 84 : 98) * (band ? 0.99 : 0.54) * (f + 0.12);
      for (let j = 0; j <= M; j++) {
        const t = j / M,
          noise =
            Math.sin(85 * a + Math.sin(t * 6 + a * 27)) +
            Math.sin(153 * a - 4 * t) * 0.45 +
            Math.cos(46 * a + t * 4);
        const range =
          r + band * 85 + t * 134 + Math.cos(8 * a) * 22 + noise * 7 + Math.sin(28 * a + t * 7) * 9;
        const y = -15 + t * (peak + 15) + (sand ? 2 : 8) * noise * t;
        positions.push(cx + x * range, y, cz + z * range);
        const shade = foot
          .clone()
          .lerp(stone, Math.min(1, t * 1.35))
          .multiplyScalar(1 + 0.21 * noise);
        if (winter || alpine)
          shade.lerp(snow, T.MathUtils.smoothstep(y + noise * 17, winter ? 26 : 112, winter ? 66 : 157));
        colors.push(shade.r, shade.g, shade.b);
        if (j && i) {
          const n = first + i * (M + 1) + j;
          indices.push(n, n - 1, n - M - 1, n - 1, n - M - 2, n - M - 1);
        }
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function needles(c, w, h, rng, winter) {
  c.fillStyle = '#312c2a';
  c.fillRect(w * 0.48, h * 0.085, w * 0.04, h * 0.915);
  for (let j = 0; j < 120; j++) {
    const v = j / 120,
      y = h * (0.024 + v * 0.79),
      side = j % 2 ? 1 : -1;
    const l = (0.036 + 0.405 * v ** 0.82) * (0.49 + rng() * 0.6);
    const points = [];
    for (let i = 0; i < 27; i++) {
      const f = i / 26;
      points.push([w * (0.5 + side * f * l), y + h * l * (0.45 * f - 0.2 * f * f) + rng() * 7]);
    }
    c.lineWidth = 1.7;
    for (let k = 0; k < 2; k++) {
      c.strokeStyle = k === 1 && winter ? '#e4eff9' : k ? '#386450' : '#152e30';
      c.beginPath();
      for (const [x, z] of points) {
        const tip = z - k * 3;
        c.moveTo(x, tip);
        c.lineTo(x + side * (rng() * 10 + 1), tip + (k ? -1 : 1) * rng() * 16);
      }
      c.stroke();
    }
  }
}
export function palmLeaf() {
  const pos = [],
    idx = [];
  for (let i = 0; i < 24; i++) {
    const t = i / 24,
      d = Math.sin(t * 3.14) * 0.17 + 0.044,
      h = 0.23 * Math.sin(3.5 * t) - t * t * 0.32;
    for (let s of [-1, 1]) {
      let k = pos.length / 3;
      pos.push(
        0,
        h,
        t,
        s * d,
        h - 0.07,
        t + 0.088,
        0,
        h + 0.006,
        t + 0.06,
        s * d * 0.92,
        h - 0.095,
        t + 0.109,
      );
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function ripple(mat, time, kind) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.localTime = time;
    const waves = kind === 'sea';
    shader.vertexShader =
      'uniform float localTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   ${waves ? 'transformed.z+=sin(position.y*.42+localTime*1.7)*.31+sin(position.x*.57+localTime*1.5)*.13;' : 'transformed.x+=.045*position.z*sin(localTime*1.8+position.z*3.);'}`,
      );
  };
  mat.customProgramCacheKey = () => kind;
}
export function glacier(seed) {
  const g = new T.IcosahedronGeometry(0.5, 3),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const d = 1 + Math.sin(y * 38 + seed) * 0.088 + Math.cos(z * 24 + x * 12) * 0.075;
    p.setXYZ(i, x * d, Math.sign(y) * Math.pow(Math.abs(y) * 2, 0.51) * 0.5, z * d);
  }
  g.computeVertexNormals();
  return g;
}

// Rock veins follow the slope in world space. Reuse the asphalt noise field.
export function weatherRock(material, texture, winter, desert) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.noiseField = { value: texture };
    shader.vertexShader =
      'varying vec3 ridgePos;varying float slope;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
  #include <begin_vertex>
  vec4 ridgeVertex=vec4(transformed,1.);
  #ifdef USE_INSTANCING
   ridgeVertex=instanceMatrix*ridgeVertex;
  #endif
  ridgePos=ridgeVertex.xyz;slope=abs(normal.y);`,
      );
    shader.fragmentShader =
      'varying vec3 ridgePos;varying float slope;uniform sampler2D noiseField;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec2 st=vec2(ridgePos.x+ridgePos.z*.671,ridgePos.y+.12*ridgePos.z);
   float fold=texture2D(noiseField,st*.009).b;
   st+=vec2(fold*18.,fold*5.);
   float flecks=texture2D(noiseField,st*.051).b;
   float strata=texture2D(noiseField,st*vec2(.027,.15)).b;
   float glint=smoothstep(.48,.69,strata*.55+.45*fold);
   diffuseColor.rgb*=.24+.7*flecks+.4*strata+.45*glint;
   ${
     winter
       ? `float snowLine=smoothstep(.38,.63,fold*.58+flecks*.42+slope*.24);
     diffuseColor.rgb=mix(vec3(.09,.142,.22)*(.39+strata),diffuseColor.rgb,snowLine);`
       : ''
   }
   ${desert ? `diffuseColor.rgb*=.76+.28*smoothstep(-.72,.23,sin(st.y*3.+fold));` : ''}
  `,
      );
  };
  material.customProgramCacheKey = () => 'ridge' + winter + desert;
  return material;
}
export function brush(ctx, w, h, rng, dry) {
  for (let i = 0; i < 240; i++) {
    let x = w * (0.1 + 0.8 * rng()),
      dx = w * (rng() - 0.5) * 0.38,
      y = h * (0.03 + rng() * 0.78) + Math.abs(x - w * 0.5) * 0.26;
    ctx.fillStyle = dry
      ? ['#825029', '#ac7037', '#e9c486'][i % 3]
      : ['#182f21', '#294e23', '#5d782e', '#9bac46'][i % 4];
    ctx.beginPath();
    ctx.moveTo(x - 4, h);
    ctx.quadraticCurveTo(x, 0.65 * h, x + dx, y);
    ctx.quadraticCurveTo(x + 4, 0.68 * h, x + 3, h);
    ctx.fill();
  }
}

// Layered canopy for the deciduous groves in the heritage district.
export function broadleaf(c, w, h, rng) {
  c.fillStyle = '#3c3029';
  c.fillRect(0.466 * w, 0.35 * h, 0.068 * w, h * 0.65);
  for (let i = 0; i < 19; i++) {
    const angle = i * 2.401,
      dist = Math.sqrt(i / 19);
    const x = w / 2 + Math.cos(angle) * dist * w * 0.37,
      y = h * (0.34 + Math.sin(angle) * dist * 0.245);
    c.strokeStyle = i % 3 ? '#4f402e' : '#2c3327';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(w * 0.5, h * 0.72);
    c.quadraticCurveTo(w * 0.54, h * 0.52, x, y);
    c.stroke();
    for (let j = 0; j < 400; j++) {
      let f = rng() * Math.PI * 2,
        r = Math.sqrt(rng()),
        u = Math.sin(f) * r,
        v = Math.cos(f) * r;
      c.fillStyle = 'hsl(' + (76 + rng() * 38) + ' 39% ' + (24 - 10 * v + rng() * 16) + '%)';
      c.beginPath();
      c.ellipse(x + u * 37, y + v * 47, 4 + rng() * 6, 2 + rng() * 3, f, 0, Math.PI * 2);
      c.fill();
    }
  }
}
