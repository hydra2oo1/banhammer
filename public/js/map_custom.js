// Exact ZERO-OVERLAP 2-level map built from the user's uploaded floorplan ("Dust Overpass")
// Generated from a strict 13x13 cell grid (cell = 7.5 x 7.5 world units -> 97.5 x 97.5 total)
// Because every cell is disjoint, NO walls, platforms, stairs, or spawns can overlap or Z-fight!

export const CELL = 7.5;
export const COLS = 13;
export const ROWS = 13;
export const MAP_HALF = (COLS * CELL) / 2; // 48.75
export const UPPER_Y = 3.0;
const DECK_H = 0.55;

// Legend:
//  '.'  = Solid full-height wall (white void on diagram)
//  'L'  = Lower level floor (y = 0.0)
//  'U'  = Upper level deck (y = 3.0)
//  'O'  = Overpass Bridge: Lower floor (y = 0.0) UNDERNEATH + Upper bridge deck (y = 3.0) ON TOP!
//  'A'  = Site A (Lower, y = 0.0)
//  'B'  = Site B (Upper, y = 3.0)
//  'C'  = CT Spawn (Lower, y = 0.0)
//  'T'  = T Spawn (Lower, y = 0.0)
//  'W'  = Stairs going UP toward West (-X)
//  'E'  = Stairs going UP toward East (+X)
//  'N'  = Stairs going UP toward North (-Z)
//  'S'  = Stairs going UP toward South (+Z)
export const GRID = [
  ['L','L','C','C','E','U','U','U','U','U','U','.','.'], // R0
  ['L','A','.','C','E','U','U','U','U','U','U','U','.'], // R1
  ['L','L','L','L','L','U','.','.','U','B','B','U','.'], // R2
  ['S','S','.','.','L','.','.','.','U','U','U','N','.'], // R3
  ['U','U','.','.','L','.','.','U','U','.','.','L','.'], // R4
  ['U','U','.','.','L','.','U','U','.','.','.','L','.'], // R5
  ['U','U','.','.','L','.','U','.','.','.','.','L','.'], // R6
  ['U','U','.','.','L','.','U','W','L','L','L','L','.'], // R7
  ['U','U','U','O','O','O','U','.','.','L','.','.','.'], // R8
  ['U','U','.','.','L','L','.','.','.','L','.','.','.'], // R9
  ['U','U','.','.','L','L','.','L','L','L','.','.','.'], // R10
  ['U','U','.','.','L','L','L','L','L','L','.','.','.'], // R11
  ['U','U','W','L','L','T','T','T','L','.','.','.','.'], // R12
];

export const PROPS = [
  { kind: 'crate',  r: 1, c: 1,  ox: -1.80, oz:  1.80, level: 'lower' },
  { kind: 'door_h', r: 5, c: 11, ox:  0.00, oz:  0.00, level: 'lower' },
  { kind: 'door_h', r: 7, c: 4,  ox:  0.00, oz:  0.00, level: 'lower' },
  { kind: 'door_h', r: 3, c: 4,  ox:  0.00, oz:  0.00, level: 'lower' },
  { kind: 'tall',   r: 6, c: 4,  ox: -2.85, oz: -2.85, level: 'lower' },
  { kind: 'tall',   r: 4, c: 4,  ox:  2.85, oz:  0.00, level: 'lower' },
  { kind: 'tall',   r: 9, c: 1,  ox:  2.85, oz: -2.85, level: 'upper' },
  { kind: 'crate',  r: 9, c: 1,  ox:  0.95, oz: -2.85, level: 'upper' },
  { kind: 'crate',  r: 9, c: 1,  ox: -0.95, oz: -2.85, level: 'upper' },
  { kind: 'tall',   r: 2, c: 8,  ox: -2.85, oz: -2.85, level: 'upper' },
  { kind: 'crate',  r: 2, c: 8,  ox: -0.95, oz: -2.85, level: 'upper' },
  { kind: 'crate',  r: 1, c: 8,  ox: -0.95, oz:  2.85, level: 'upper' },
  { kind: 'crate',  r: 1, c: 8,  ox:  0.95, oz:  2.85, level: 'upper' },
  { kind: 'tall',   r: 1, c: 11, ox: -2.85, oz: -2.85, level: 'upper' },
  { kind: 'crate',  r: 1, c: 11, ox: -2.85, oz: -0.95, level: 'upper' },
  { kind: 'crate',  r: 1, c: 11, ox: -2.85, oz:  0.95, level: 'upper' },
  { kind: 'tall',   r: 2, c: 2,  ox:  2.85, oz:  2.85, level: 'lower' },
  { kind: 'tall',   r: 4, c: 11, ox: -2.85, oz: -2.85, level: 'lower' },
  { kind: 'tall',   r: 8, c: 4,  ox:  2.85, oz: -2.85, level: 'upper' },
  { kind: 'tall',   r: 8, c: 5,  ox: -2.85, oz: -2.85, level: 'upper' },
  { kind: 'crate',  r: 8, c: 4,  ox: -2.85, oz:  2.85, level: 'upper' },
  { kind: 'crate',  r: 8, c: 4,  ox: -2.85, oz: -2.85, level: 'upper' },
  { kind: 'crate',  r: 8, c: 3,  ox:  2.85, oz: -2.85, level: 'upper' }
];

function cellCenter(col, row) {
  return {
    x: -MAP_HALF + (col + 0.5) * CELL,
    z: -MAP_HALF + (row + 0.5) * CELL
  };
}

function makeStairSteps(col, row, dir, steps = 6) {
  const { x, z } = cellCenter(col, row);
  const out = [];
  const stepSpan = CELL / steps;
  for (let i = 1; i <= steps; i++) {
    const topY = (i / steps) * UPPER_Y;
    const offset = -CELL / 2 + (i - 0.5) * stepSpan;
    if (dir === 'E') out.push({ x: x + offset, y: topY / 2, z, w: stepSpan, h: topY, d: CELL, type: 'plat' });
    else if (dir === 'W') out.push({ x: x - offset, y: topY / 2, z, w: stepSpan, h: topY, d: CELL, type: 'plat' });
    else if (dir === 'S') out.push({ x, y: topY / 2, z: z + offset, w: CELL, h: topY, d: stepSpan, type: 'plat' });
    else if (dir === 'N') out.push({ x, y: topY / 2, z: z - offset, w: CELL, h: topY, d: stepSpan, type: 'plat' });
  }
  return out;
}

// Build exact geometry strictly from GRID — ZERO overlapping walls or Z-fighting!
function buildFromGrid() {
  const boxes = [];
  const ctSpawns = [];
  const tSpawns = [];
  const waypoints = [];
  let siteA = { id: 'A', x: 0, y: 0, z: 0, radius: 4.8 };
  let siteB = { id: 'B', x: 0, y: UPPER_Y, z: 0, radius: 5.0 };
  const bCells = [];

  // Outer perimeter fence (just outside grid so it never overlaps any cell!)
  const borderH = 10;
  boxes.push({ x: 0, y: borderH / 2, z: -MAP_HALF - 1, w: MAP_HALF * 2 + 4, h: borderH, d: 2, type: 'border' });
  boxes.push({ x: 0, y: borderH / 2, z: MAP_HALF + 1, w: MAP_HALF * 2 + 4, h: borderH, d: 2, type: 'border' });
  boxes.push({ x: -MAP_HALF - 1, y: borderH / 2, z: 0, w: 2, h: borderH, d: MAP_HALF * 2, type: 'border' });
  boxes.push({ x: MAP_HALF + 1, y: borderH / 2, z: 0, w: 2, h: borderH, d: MAP_HALF * 2, type: 'border' });

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const ch = GRID[r][c];
      const { x, z } = cellCenter(c, r);

      if (ch === '.') {
        // Solid full-height sandstone wall block (white void on diagram)
        boxes.push({ x, y: 4.2, z, w: CELL, h: 8.4, d: CELL, type: 'wall' });
      } else if (ch === 'U' || ch === 'B') {
        boxes.push({ x, y: UPPER_Y / 2, z, w: CELL, h: UPPER_Y, d: CELL, type: 'plat' });
        waypoints.push({ x, y: UPPER_Y, z });
        if (ch === 'B') bCells.push({ x, z });
      } else if (ch === 'O') {
        // Overpass Bridge: thin upper slab ONLY at y = 2.45..3.0 (completely open underneath!)
        boxes.push({ x, y: UPPER_Y - DECK_H / 2, z, w: CELL, h: DECK_H, d: CELL, type: 'bridge' });
        // Low side parapets along North/South edges of bridge top
        boxes.push({ x, y: UPPER_Y + 0.55, z: z - CELL / 2 + 0.28, w: CELL, h: 1.1, d: 0.56, type: 'parapet' });
        boxes.push({ x, y: UPPER_Y + 0.55, z: z + CELL / 2 - 0.28, w: CELL, h: 1.1, d: 0.56, type: 'parapet' });
        waypoints.push({ x, y: 0, z });
        waypoints.push({ x, y: UPPER_Y, z });
      } else if (ch === 'N' || ch === 'S' || ch === 'E' || ch === 'W') {
        boxes.push(...makeStairSteps(c, r, ch, 6));
        waypoints.push({ x, y: UPPER_Y / 2, z });
      } else if (ch === 'L' || ch === 'A' || ch === 'C' || ch === 'T') {
        if ((r + c) % 2 === 0 || ch !== 'L') {
          waypoints.push({ x, y: 0, z });
        }
        if (ch === 'A') siteA = { id: 'A', x, y: 0, z, radius: 5.0 };
        if (ch === 'C') ctSpawns.push({ x, z });
        if (ch === 'T') tSpawns.push({ x, z });
      }
    }
  }

  // Center Site B between its two cells
  if (bCells.length > 0) {
    siteB = {
      id: 'B',
      x: bCells.reduce((s, p) => s + p.x, 0) / bCells.length,
      y: UPPER_Y,
      z: bCells.reduce((s, p) => s + p.z, 0) / bCells.length,
      radius: 5.0
    };
  }

  // Spread 5 spawns evenly across all 'C' and 'T' cells (no stacking in first cell!)
  const expandSpawns = (cells) => {
    if (!cells.length) return [];
    const out = [];
    const offsets = [[0, 0], [-1.8, -1.6], [1.8, 1.6], [-1.8, 1.6], [1.8, -1.6]];
    for (let i = 0; i < 5; i++) {
      const base = cells[i % cells.length];
      const pass = Math.floor(i / cells.length);
      const [ox, oz] = pass === 0 ? [0, 0] : offsets[pass % offsets.length];
      out.push({ x: base.x + ox, z: base.z + oz });
    }
    return out;
  };
  const finalCt = expandSpawns(ctSpawns);
  const finalT = expandSpawns(tSpawns);

  // Place user-authored cover crates & CS-style double wooden doors (zero-overlap 1.8m crate sizing!)
  for (const p of PROPS) {
    const { x, z } = cellCenter(p.c, p.r);
    const ch = GRID[p.r]?.[p.c];
    const baseY = p.level === 'upper' ? UPPER_Y : 0;
    const px = x + p.ox;
    let pz = z + p.oz;

    // On Overpass Bridge top ('O'), seat edge-snapped crates flush against the 0.56m parapet inner face (zero overlap / Z-fighting)
    if ((p.kind === 'crate' || p.kind === 'tall') && ch === 'O' && p.level === 'upper') {
      const maxOz = CELL / 2 - 0.56 - 0.9; // 2.29
      if (p.oz < -maxOz) pz = z - maxOz;
      else if (p.oz > maxOz) pz = z + maxOz;
    }

    if (p.kind === 'crate' || p.kind === 'tall') {
      const h = p.kind === 'tall' ? 2.6 : 1.8;
      boxes.push({ x: px, y: baseY + h / 2, z: pz, w: 1.8, h, d: 1.8, type: 'crate' });
    } else if (p.kind === 'door_h') {
      // Tight CS-style double doors leaving a crisp 1.8m tactical gap + overhead lintel
      const leafW = 2.85;
      const thick = 0.65;
      const dh = 2.85;
      boxes.push({ x: x - (CELL / 2 - leafW / 2), y: baseY + dh / 2, z, w: leafW, h: dh, d: thick, type: 'door' });
      boxes.push({ x: x + (CELL / 2 - leafW / 2), y: baseY + dh / 2, z, w: leafW, h: dh, d: thick, type: 'door' });
      boxes.push({ x, y: baseY + dh + 0.35, z, w: CELL, h: 0.7, d: thick, type: 'door' });
    } else if (p.kind === 'door_v') {
      const leafD = 2.85;
      const thick = 0.65;
      const dh = 2.85;
      boxes.push({ x, y: baseY + dh / 2, z: z - (CELL / 2 - leafD / 2), w: thick, h: dh, d: leafD, type: 'door' });
      boxes.push({ x, y: baseY + dh / 2, z: z + (CELL / 2 - leafD / 2), w: thick, h: dh, d: leafD, type: 'door' });
      boxes.push({ x, y: baseY + dh + 0.35, z, w: thick, h: 0.7, d: CELL, type: 'door' });
    }
  }

  return {
    boxes,
    ctSpawns: finalCt,
    tSpawns: finalT,
    waypoints,
    bombSites: { A: siteA, B: siteB }
  };
}

const BUILT = buildFromGrid();
export const MAP_BOXES = BUILT.boxes;
export const CT_SPAWNS = BUILT.ctSpawns;
export const T_SPAWNS = BUILT.tSpawns;
export const WAYPOINTS = BUILT.waypoints;
export const BOMB_SITES = BUILT.bombSites;

export const COLLIDERS = MAP_BOXES.map(b => ({
  minX: b.x - b.w / 2,
  maxX: b.x + b.w / 2,
  minY: b.y - b.h / 2,
  maxY: b.y + b.h / 2,
  minZ: b.z - b.d / 2,
  maxZ: b.z + b.d / 2,
  type: b.type
}));

export function getCallout(pos) {
  const c = Math.floor((pos.x + MAP_HALF) / CELL);
  const r = Math.floor((pos.z + MAP_HALF) / CELL);
  const ch = GRID[r]?.[c];
  if (ch === 'A') return 'A SITE';
  if (ch === 'B') return 'B SITE';
  if (ch === 'C') return 'CT SPAWN';
  if (ch === 'T') return 'T SPAWN';
  if (ch === 'O') return pos.y > 1.5 ? 'OVERPASS BRIDGE' : 'LOWER UNDERPASS';
  if (ch === 'N' || ch === 'S' || ch === 'E' || ch === 'W') return 'STAIRS';
  if (c <= 1 && r >= 4) return 'UPPER WEST';
  if (c === 4 && r >= 3 && r <= 9) return 'LOWER MID';
  if (r <= 2 && c >= 5) return 'UPPER NORTH';
  if (c >= 6 && c <= 8 && r >= 4 && r <= 8) return 'UPPER MID';
  if (c >= 9 && r >= 4) return 'LOWER EAST';
  return 'DUST OVERPASS';
}

export function buildMapMeshes(THREE, group, textures) {
  // Base desert lower-level cobblestone ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(MAP_HALF * 2, MAP_HALF * 2),
    textures.groundMat(16, 16)
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Outer wind-rippled desert sand apron
  const outer = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    textures.sandMat(14, 14)
  );
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.15;
  group.add(outer);

  // Bomb Site A (Lower) & Site B (Upper) painted decals + rings
  const decalGeo = new THREE.PlaneGeometry(5.0, 5.0);
  const ringGeo = new THREE.RingGeometry(4.65, 5.0, 40);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });

  for (const [key, tex] of [['A', textures.siteA], ['B', textures.siteB]]) {
    const s = BOMB_SITES[key];
    const decal = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95 }));
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(s.x, s.y + 0.03, s.z);
    group.add(decal);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(s.x, s.y + 0.04, s.z);
    group.add(ring);
  }

  // Painted CT / T spawn floor markers (centered on first primary spawn cell of each team)
  const spGeo = new THREE.PlaneGeometry(4.4, 4.4);
  if (CT_SPAWNS[0]) {
    const m = new THREE.Mesh(spGeo, new THREE.MeshBasicMaterial({ map: textures.spawnCT, transparent: true, opacity: 0.85 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(CT_SPAWNS[0].x, 0.025, CT_SPAWNS[0].z);
    group.add(m);
  }
  if (T_SPAWNS[1] || T_SPAWNS[0]) {
    const tp = T_SPAWNS[1] || T_SPAWNS[0];
    const m = new THREE.Mesh(spGeo, new THREE.MeshBasicMaterial({ map: textures.spawnT, transparent: true, opacity: 0.85 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(tp.x, 0.025, tp.z);
    group.add(m);
  }

  // Per-face PBR materials (proper top caps, bridge deck asphalt, concrete side fascia, wood doors, stairs!)
  const wallSide = textures.wallMat();
  const wallTop = textures.wallTopMat();
  const platTop = textures.platMat(1, 1);
  const platSide = textures.platSideMat();
  const bridgeSide = textures.tunnelMat(1, 1);
  const bridgeTop = textures.bridgeTopMat();
  const parapetSide = textures.parapetMat();
  const stairMat = textures.stairMat();
  const crateLow = textures.crateMat();
  const crateTall = textures.tallCrateMat();
  const doorWood = textures.doorMat();
  const borderMat = textures.borderMat();

  const wallFaces = [wallSide, wallSide, wallTop, wallTop, wallSide, wallSide];
  const platFaces = [platSide, platSide, platTop, bridgeSide, platSide, platSide];
  const bridgeFaces = [bridgeSide, bridgeSide, bridgeTop, bridgeSide, bridgeSide, bridgeSide];
  const parapetFaces = [parapetSide, parapetSide, wallTop, bridgeSide, parapetSide, parapetSide];

  for (const b of MAP_BOXES) {
    let mat = wallFaces;
    if (b.type === 'wall') mat = wallFaces;
    else if (b.type === 'plat') mat = b.h < UPPER_Y - 0.1 ? stairMat : platFaces;
    else if (b.type === 'bridge') mat = bridgeFaces;
    else if (b.type === 'parapet') mat = parapetFaces;
    else if (b.type === 'crate') mat = b.h > 2.1 ? crateTall : crateLow;
    else if (b.type === 'door') mat = doorWood;
    else if (b.type === 'border') mat = borderMat;

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
    mesh.position.set(b.x, b.y, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Painted orange crossing arrow right on the Overpass Bridge deck!
  const ov = cellCenter(4, 8);
  const ac = document.createElement('canvas');
  ac.width = 256; ac.height = 64;
  const actx = ac.getContext('2d');
  actx.fillStyle = '#ff7a1a';
  actx.fillRect(10, 22, 180, 20);
  actx.beginPath();
  actx.moveTo(190, 6); actx.lineTo(246, 32); actx.lineTo(190, 58);
  actx.closePath(); actx.fill();
  const arrow = new THREE.Mesh(
    new THREE.PlaneGeometry(CELL * 0.95, 1.9),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ac), transparent: true, opacity: 0.9 })
  );
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.set(ov.x, UPPER_Y + 0.03, ov.z);
  group.add(arrow);

  // Warm lantern under the Overpass Bridge
  const lamp = new THREE.PointLight(0xffbe6b, 4.5, 20);
  lamp.position.set(ov.x, 2.05, ov.z);
  group.add(lamp);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe4a8 }));
  bulb.position.set(ov.x, 2.32, ov.z);
  group.add(bulb);

  // Textured distant Moroccan skyline buildings beyond outer fence
  const pal = [0xf2e1c4, 0xe0c49a, 0xf7e8ce, 0xcfae82];
  [[-66,-56,18,24,14],[12,-66,22,28,14],[62,-54,20,22,16],[66,8,14,24,22],[-66,18,16,22,20],[0,66,26,20,14]].forEach(([x,z,w,h,d],i)=>{
    const fMat = textures.facadeMat(pal[i % pal.length]);
    const roof = textures.wallTopMat();
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [fMat, fMat, roof, roof, fMat, fMat]);
    m.position.set(x, h / 2, z);
    group.add(m);
  });
}
