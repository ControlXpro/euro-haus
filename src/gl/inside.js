// What you see when the panels come off: a V12 behind the seats, a carbon tub, two bucket seats. Built from code, metres, car facing +z.
import * as THREE from 'three';
import { ss, lerp } from './util.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function bucket() { // one seat as a single swept shell with side bolsters
  const path = new THREE.CatmullRomCurve3([V3(0, .30, .56), V3(0, .31, .40), V3(0, .24, .12), V3(0, .25, .0), V3(0, .42, -.10), V3(0, .66, -.18), V3(0, .82, -.23), V3(0, .92, -.25)], false, 'catmullrom', .5);
  const U = 40, V = 18, p = [], idx = [], T = V3(0, 0, 0);
  for (let i = 0; i <= U; i++) { const u = i / U, c = path.getPoint(u); path.getTangent(u, T); const n = V3(0, -T.z, T.y); if (n.y < 0 && u < .4) n.negate(); if (n.z < 0 && u >= .4) n.negate(); const head = ss(.84, .92, u), W = lerp(.25, .15, head) * (1 - .12 * ss(.75, .84, u)), B = lerp(.095 + .05 * Math.sin(Math.min(1, u * 1.5) * Math.PI), .03, head);
    for (let j = 0; j <= V; j++) { const v = j / V * 2 - 1, b = B * Math.pow(Math.abs(v), 2.6); p.push(c.x + v * W, c.y + n.y * b, c.z + n.z * b); } }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildInside(patch, carbon) {
  const G = new THREE.Group(); G.name = 'Inside'; const S = (o) => patch(new THREE.MeshStandardMaterial(o));
  const alloy = S({ color: '#8f8f93', metalness: 1, roughness: .38 }), dark = S({ color: '#121215', metalness: .5, roughness: .55, side: THREE.DoubleSide }), black = S({ color: '#1b1b1f', metalness: .75, roughness: .36 }), org = S({ color: '#ff4a0c', metalness: .25, roughness: .35 }), steel = S({ color: '#c4c2bd', metalness: 1, roughness: .22 }), cloth = S({ color: '#17161a', metalness: 0, roughness: .92, side: THREE.DoubleSide }), hide = S({ color: '#c33c08', metalness: 0, roughness: .62 });
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); G.add(o); return o; }; const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (r, l, n = 20, r2 = r) => new THREE.CylinderGeometry(r, r2, l, n), tube = (pts, r, m, seg = 26) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => V3(...q)), false, 'catmullrom', .4), seg, r, 10), m);
  // ---- V12
  const zc = -.86, pitch = .108; add(box(.34, .26, .78), alloy, 0, .36, zc); add(box(.46, .07, .84), black, 0, .22, zc); add(box(.42, .40, .30), black, 0, .38, -1.42); add(box(.24, .22, .16), black, 0, .36, -1.62);
  for (const s of [1, -1]) {
    add(box(.20, .20, .76), alloy, s * .19, .52, zc, 0, 0, -s * .52); add(box(.185, .075, .78), org, s * .245, .635, zc, 0, 0, -s * .52);
    for (let i = 0; i < 6; i++) { const z = zc + (2.5 - i) * pitch; tube([[s * .15, .60, z], [s * .13, .72, z], [s * .05, .80, z], [-s * .02, .815, z]], .023, steel, 16); add(cyl(.013, .03, 10), black, s * .262, .682, z, 0, 0, -s * .52); }
    add(new THREE.CapsuleGeometry(.062, .62, 6, 20), carbon, s * .085, .84, zc, Math.PI / 2); add(cyl(.05, .24, 20), black, s * .30, .80, -.50, Math.PI / 2, 0, 0); tube([[s * .085, .84, -.52], [s * .16, .86, -.42], [s * .30, .80, -.40]], .042, black, 18);
    // carbon cross brace
    const b = add(box(.06, .025, 1.02), carbon, s * .0, .935, -1.0, 0, s * .82, 0); b.renderOrder = 0; tube([[s * .42, .30, -1.25], [s * .44, .52, -1.36], [s * .36, .74, -1.5]], .02, black, 12);
    // front boot tub, radiators, dampers
    add(box(.36, .26, .05), black, s * .66, .34, 1.72, 0, s * .5, 0); const cw = add(cyl(.045, .30, 22), org, s * .46, .60, -1.46, .0, 0, s * .5); cw.scale.set(1, 1, 1); add(cyl(.018, .40, 14), steel, s * .46, .60, -1.46, 0, 0, s * .5); add(cyl(.042, .28, 22), org, s * .46, .54, 1.24, 0, 0, s * .38); add(cyl(.017, .38, 14), steel, s * .46, .54, 1.24, 0, 0, s * .38);
    // seats
    const g = bucket(); const seat = add(g, cloth, s * .36, 0, -.06); seat.scale.set(1, .98, 1); const pad = add(g, hide, s * .36, .012, -.052); pad.scale.set(.52, .985, 1); for (const k of [-1, 1]) add(box(.03, .05, .42), black, s * .36 + k * .17, .17, .12);
  }
  for (let i = 0; i < 3; i++) { const a = [[0, .30, .11], [-.13, .50, .06], [.12, .52, .05]][i]; add(cyl(a[2], .03, 30), i ? steel : black, a[0], a[1], -.45, Math.PI / 2); }
  // ---- tub, dash, wheel
  add(box(1.30, .05, 1.72), dark, 0, .13, .36); add(box(1.30, .55, .05), carbon, 0, .42, -.40, -.18); add(box(1.24, .46, .05), dark, 0, .37, 1.22, .3); for (const s of [1, -1]) add(box(.12, .20, 1.72), carbon, s * .66, .22, .36);
  add(box(.20, .24, 1.35), dark, 0, .27, .42); add(box(.19, .02, .56), hide, 0, .40, .30); const dash = add(new THREE.CapsuleGeometry(.105, 1.06, 6, 20), cloth, 0, .62, .98, 0, 0, Math.PI / 2); dash.scale.set(1, 1, 1.5); add(box(.26, .10, .03), black, .36, .69, .86, -.3);
  const w = new THREE.Group(); w.position.set(.36, .60, .68); w.rotation.x = -.42; G.add(w); const ring = new THREE.Mesh(new THREE.TorusGeometry(.165, .017, 12, 44), cloth); w.add(ring); const hub = new THREE.Mesh(cyl(.05, .04, 24), black); hub.rotation.x = Math.PI / 2; w.add(hub); for (const a of [0, Math.PI, -Math.PI / 2]) { const q = new THREE.Mesh(box(.13, .032, .012), a ? black : black); q.position.set(Math.cos(a) * .10, Math.sin(a) * .10, 0); q.rotation.z = a; w.add(q); }
  // front boot
  add(box(.92, .30, .62), dark, 0, .40, 1.74); add(box(.74, .02, .46), cloth, 0, .562, 1.72, .12); return G;
}
