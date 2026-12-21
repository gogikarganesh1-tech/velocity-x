import * as T from '../vendor/three.module.js';
// Clockwise perimeter routes, each separated from opposing lanes.
export function bayTraffic(density) {
  const n = { Off: 0, Light: 4, Normal: 9, Busy: 14 }[density] ?? 9;
  return Array.from({ length: n }, (_, i) => ({
    i,
    r: 112 * (1 + (i % 4)) + (i % 2 ? 5 : -5),
    speed: 9 + ((i * 5) % 7),
  }));
}
export function moveTraffic(fleet, t) {
  for (const v of fleet) {
    const { r, i } = v;
    const d = (t * v.speed + i * 391 + 64) % (8 * r),
      leg = Math.floor(d / (2 * r)),
      a = (d % (2 * r)) - r;
    v.x = [a, r, -a, -r][leg];
    v.z = [-r, a, r, -a][leg];
    v.yaw = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][leg];
  }
}
export function streetLife(scene, blocks, cars, low) {
  // Animate people and cars in two batches regardless of block count.
  const n = low ? 26 : 80;
  const people = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.85 }),
    n * 6,
  );
  const fleet = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ metalness: 0.34, roughness: 0.25 }),
    Math.max(1, cars.length * 8),
  );
  fleet.count = cars.length * 8;
  scene.add(people, fleet);
  people.frustumCulled = fleet.frustumCulled = false;
  const m = new T.Object3D(),
    c = new T.Color();
  let colored = false;
  function put(mesh, id, x, y, z, w, h, l, yaw, r, color) {
    m.position.set(x, y, z);
    m.rotation.set(r, yaw, 0, 'YXZ');
    m.scale.set(w, h, l);
    m.updateMatrix();
    mesh.setMatrixAt(id, m.matrix);
    if (!colored) mesh.setColorAt(id, c.setHex(color));
  }
  return (t) => {
    for (let i = 0; i < n; i++) {
      const b = blocks[(i * 17 + 3) % blocks.length],
        k = i * 6;
      const a = t * (1.2 + (i % 3) * 0.15) + i * 17,
        walk = 29 - Math.abs((a % 116) - 58),
        dir = a % 116 < 58 ? 1 : -1;
      const x = b.x + (i % 2 ? 38.2 : -38.2),
        z = b.z + walk;
      const swing = 0.46 * Math.sin(a * 3.7) * dir,
        up = 0.038 * Math.abs(swing);
      const cloth = [0xd59841, 0x497a92, 0xbabac1, 0xae524e, 0x485068][i % 5];
      put(people, k, x, 1.26 + up, z, 0.41, 0.66, 0.25, 0, 0, cloth);
      put(
        people,
        k + 1,
        x,
        1.75 + up,
        z,
        0.245,
        0.29,
        0.24,
        0,
        0,
        [0x946247, 0xc69576, 0xf4cbb0][i % 3],
      );
      for (let j = 0; j < 2; j++) {
        const d = j ? 1 : -1;
        put(
          people,
          k + 2 + j,
          x + d * 0.108,
          0.61,
          z + 0.18 * d * swing,
          0.156,
          0.78,
          0.17,
          0,
          -d * swing,
          0x182436,
        );
        put(
          people,
          k + 4 + j,
          x + d * 0.253,
          1.24,
          z - 0.22 * d * swing,
          0.116,
          0.61,
          0.13,
          0,
          d * swing,
          cloth,
        );
      }
    }
    for (const v of cars) {
      const { x, z, yaw, i } = v,
        k = i * 8;
      const part = (j, dx, y, dz, w, h, l, color) =>
        put(
          fleet,
          k + j,
          x + Math.cos(yaw) * dx + Math.sin(yaw) * dz,
          y,
          z + Math.cos(yaw) * dz - Math.sin(yaw) * dx,
          w,
          h,
          l,
          yaw,
          0,
          color,
        );
      part(0, 0, 0.56, 0, 1.86, 0.67, 4.3, [0x93adb8, 0xc98644, 0x596373, 0xc2b9ad][i % 4]);
      part(1, 0, 1.14, -0.12, 1.57, 0.5, 2.44, 0x223143);
      part(2, 0, 0.61, 2.16, 1.52, 0.124, 0.028, 0xd9fefe);
      part(3, 0, 0.61, -2.16, 1.52, 0.124, 0.028, 0xff132f);
      for (let j = 0; j < 4; j++)
        part(j + 4, j % 2 ? 0.874 : -0.874, 0.31, j > 1 ? 1.37 : -1.37, 0.24, 0.6, 0.6, 0x0c0c11);
    }
    people.instanceMatrix.needsUpdate = fleet.instanceMatrix.needsUpdate = true;
    colored = true;
  };
}
