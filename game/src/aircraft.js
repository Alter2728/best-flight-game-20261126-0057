// The Skylark: a small high-wing bush plane assembled from coloured boxes.
// Geometry is generated once; the propeller is a separate spinning mesh.
function addBox(parts, cx, cy, cz, sx, sy, sz, color, taper = 1) {
  const x0 = cx - sx / 2, x1 = cx + sx / 2;
  const y0 = cy - sy / 2, y1 = cy + sy / 2;
  const z0 = cz - sz / 2, z1 = cz + sz / 2;
  const tx0 = cx - (sx / 2) * taper, tx1 = cx + (sx / 2) * taper;
  const ty0 = cy - (sy / 2) * taper, ty1 = cy + (sy / 2) * taper;
  const faces = [
    // nose cap (+z, tapered), tail cap (-z), top, bottom, left, right
    [[tx0, ty0, z1], [tx1, ty0, z1], [tx1, ty1, z1], [tx0, ty1, z1], 1.0],
    [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], 0.72],
    [[x0, y1, z0], [tx0, ty1, z1], [tx1, ty1, z1], [x1, y1, z0], 1.08],
    [[x0, y0, z0], [x1, y0, z0], [tx1, ty0, z1], [tx0, ty0, z1], 0.6],
    [[x0, y0, z0], [tx0, ty0, z1], [tx0, ty1, z1], [x0, y1, z0], 0.85],
    [[x1, y0, z0], [x1, y1, z0], [tx1, ty1, z1], [tx1, ty0, z1], 0.92],
  ];
  for (const [a, b, c, d, shade] of faces) {
    for (const v of [a, b, c, a, c, d]) {
      parts.positions.push(v[0], v[1], v[2]);
      parts.colors.push(color[0] * shade, color[1] * shade, color[2] * shade);
    }
  }
}

export function buildAircraftMesh() {
  const parts = { positions: [], colors: [] };
  const cream = [0.96, 0.93, 0.86];
  const crimson = [0.78, 0.16, 0.20];
  const teal = [0.10, 0.42, 0.48];
  const glass = [0.16, 0.34, 0.46];
  const dark = [0.12, 0.12, 0.14];

  addBox(parts, 0, 0, 0.4, 1.15, 1.25, 5.6, cream, 0.72);        // fuselage
  addBox(parts, 0, 0.06, 2.55, 0.9, 0.9, 1.1, crimson, 0.8);     // engine cowling
  addBox(parts, 0, 0.62, 0.9, 0.95, 0.55, 1.7, glass, 0.85);      // canopy
  addBox(parts, 0, 0.78, 0.55, 8.6, 0.16, 1.5, crimson);          // main wing
  addBox(parts, 0, 0.78, 0.55, 8.6, 0.05, 0.35, cream);           // wing stripe
  addBox(parts, 0, 0.35, -2.9, 3.1, 0.13, 0.95, teal);            // tailplane
  addBox(parts, 0, 0.85, -2.95, 0.13, 1.15, 0.95, crimson);       // fin
  addBox(parts, 0, 0.85, -2.95, 0.15, 0.3, 0.5, cream);           // fin flash
  addBox(parts, -0.62, -0.85, 1.15, 0.14, 0.7, 0.14, dark);       // gear legs
  addBox(parts, 0.62, -0.85, 1.15, 0.14, 0.7, 0.14, dark);
  addBox(parts, -0.62, -1.22, 1.15, 0.3, 0.34, 0.5, dark);        // wheels
  addBox(parts, 0.62, -1.22, 1.15, 0.3, 0.34, 0.5, dark);
  addBox(parts, 0, -0.5, -2.8, 0.12, 0.4, 0.12, dark);            // tail wheel
  addBox(parts, -1.9, 0.62, 0.55, 0.08, 0.5, 0.08, dark);         // wing struts
  addBox(parts, 1.9, 0.62, 0.55, 0.08, 0.5, 0.08, dark);
  addBox(parts, -4.28, 0.78, 0.55, 0.1, 0.12, 0.3, [1, 0.25, 0.2]);  // nav lights
  addBox(parts, 4.28, 0.78, 0.55, 0.1, 0.12, 0.3, [0.2, 1, 0.35]);

  return {
    positions: new Float32Array(parts.positions),
    colors: new Float32Array(parts.colors),
  };
}

export function buildPropellerMesh() {
  const parts = { positions: [], colors: [] };
  addBox(parts, 0, 0, 0, 0.22, 2.5, 0.07, [0.16, 0.14, 0.12]);
  addBox(parts, 0, 1.18, 0, 0.24, 0.28, 0.08, [0.95, 0.8, 0.25]);
  addBox(parts, 0, -1.18, 0, 0.24, 0.28, 0.08, [0.95, 0.8, 0.25]);
  addBox(parts, 0, 0, 0.08, 0.3, 0.3, 0.24, [0.78, 0.16, 0.20]);
  return {
    positions: new Float32Array(parts.positions),
    colors: new Float32Array(parts.colors),
  };
}
