import * as THREE from 'three';
import { bakeFlags, MATERIALS, pennantClothGeometry, std } from './modelKit.js';

// Turns the storybook kit's plain geometry (cosyKit.js) into three.js meshes: one per kind of material, coloured by
// vertex. Banners use the side's material, so withTeam() recolours them for the enemy castle.

const coloured = (opts = {}) => std({ vertexColors: true, side: THREE.DoubleSide, ...opts });
const PLAIN = coloured();
const METAL = coloured({ metalness: 0.45, roughness: 0.4 });
const GLOW = coloured({ emissive: 0xc07a1c, emissiveIntensity: 0.55 });
const CRYSTAL = coloured({ emissive: 0x7a35d8, emissiveIntensity: 0.75, roughness: 0.3 });

const FIRE = coloured({ emissive: 0xff7a18, emissiveIntensity: 0.9 });

/** Colours that belong to a side come from MATERIALS, which withTeam() and createEnemyModel() swap while building. */
const SIDE = { 12: 'bannerRed', 13: 'livery', 14: 'liveryTrim', 15: 'teamCloth' };
const materialFor = (code) => (SIDE[code] ? MATERIALS[SIDE[code]] : code === 9 ? FIRE : code === 10 ? METAL : code === 5 ? CRYSTAL : code === 2 ? GLOW : PLAIN);

const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/**
 * Meshes for `kit`. `shade`: darken the foot of the model a little, so it sits on the ground. The pennants' cloths
 * (kit.flags) are included only where pennant() would include them: in UI portraits.
 */
export function cosyMesh(kit, { shade = true, group = new THREE.Group() } = {}) {
  const { v, i: index } = kit;
  const parts = new Map(); // material → { position, normal, color }
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 11, index[t + 1] * 11, index[t + 2] * 11];
    const [ux, uy, uz] = [v[b] - v[a], v[b + 1] - v[a + 1], v[b + 2] - v[a + 2]];
    const [wx, wy, wz] = [v[c] - v[a], v[c + 1] - v[a + 1], v[c + 2] - v[a + 2]];
    const [nx, ny, nz] = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    if (nx * nx + ny * ny + nz * nz < 1e-16) continue; // no area
    // The kit's normals say which side is out; the winding has to agree, or a double-sided material flips them.
    const out = nx * (v[a + 3] + v[b + 3] + v[c + 3]) + ny * (v[a + 4] + v[b + 4] + v[c + 4]) + nz * (v[a + 5] + v[b + 5] + v[c + 5]);
    const material = materialFor(v[a + 6]);
    if (!parts.has(material)) parts.set(material, { position: [], normal: [], color: [] });
    const p = parts.get(material);
    for (const o of out >= 0 ? [a, b, c] : [a, c, b]) {
      p.position.push(v[o], v[o + 1], v[o + 2]);
      p.normal.push(v[o + 3], v[o + 4], v[o + 5]);
      const k = shade ? 0.74 + 0.26 * THREE.MathUtils.smoothstep(v[o + 1], 0, 0.7) : 1;
      p.color.push(linear(v[o + 7]) * k, linear(v[o + 8]) * k, linear(v[o + 9]) * k);
    }
  }
  for (const [material, p] of parts) {
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) g.setAttribute(name, new THREE.Float32BufferAttribute(p[name], 3));
    group.add(new THREE.Mesh(g, material));
  }
  if (bakeFlags.pennantCloth) {
    for (const [x, y, z] of kit.flags) {
      const cloth = new THREE.Mesh(pennantClothGeometry(0.34), MATERIALS.bannerRed);
      cloth.position.set(x, y, z);
      group.add(cloth);
    }
  }
  return group;
}
