// Multi-map manager supporting both Dust 2 Pro ("dust2") and the uploaded 2-level map ("overpass")
import * as CUSTOM from './map_custom.js';

export let ACTIVE_MAP_ID = 'overpass';
export let MAP_HALF = 48;
export let BOMB_SITES = {
  A: { id: 'A', x: 30, y: 1.0, z: -26, radius: 5.4 },
  B: { id: 'B', x: -31, y: 0.0, z: -25, radius: 5.2 }
};

function getDust2Callout(pos) {
  const { x, z } = pos;
  if (z > 31 && x > -16 && x < 16) return 'T SPAWN';
  if (z > 14 && z <= 31 && Math.abs(x) <= 6) return 'SUICIDE';
  if (x > 21 && z > 20) return 'LONG DOORS';
  if (x > 21 && z > -14 && z <= 20) return 'LONG A';
  if (x > 20 && z <= -14) return 'A SITE';
  if (x >= 9 && x <= 21 && z <= -2 && z > -28) return 'SHORT A / CAT';
  if (x > -18 && x < 14 && z <= -30) return 'CT SPAWN';
  if (x > -14 && x < 12 && z <= -3 && z > -30) return 'CT MID';
  if (x > -14 && x < 12 && z > -3 && z <= 14) return 'MID / XBOX';
  if (x <= -20 && z > 2) return 'UPPER B TUNNELS';
  if (x <= -14 && x > -24 && z > -6 && z <= 10) return 'LOWER TUNNELS';
  if (x <= -20 && z <= 2) return 'B SITE';
  return 'de_dust2';
}

export function getCallout(pos) {
  return ACTIVE_MAP_ID === 'overpass' ? CUSTOM.getCallout(pos) : getDust2Callout(pos);
}

const DUST2_BOXES = [
  // ============ OUTER BOUNDARIES ============
  { x: 0, y: 5.5, z: -MAP_HALF, w: MAP_HALF * 2, h: 11, d: 2, type: 'border' },
  { x: 0, y: 5.5, z: MAP_HALF, w: MAP_HALF * 2, h: 11, d: 2, type: 'border' },
  { x: -MAP_HALF, y: 5.5, z: 0, w: 2, h: 11, d: MAP_HALF * 2, type: 'border' },
  { x: MAP_HALF, y: 5.5, z: 0, w: 2, h: 11, d: MAP_HALF * 2, type: 'border' },

  // ============ T SPAWN & SUICIDE ============
  { x: -12, y: 3.4, z: 32, w: 14, h: 6.8, d: 2.2, type: 'wall' },
  { x: 14, y: 3.4, z: 32, w: 16, h: 6.8, d: 2.2, type: 'wall' },
  { x: 4, y: 0.9, z: 36, w: 2.6, h: 1.8, d: 2.6, type: 'crate' },
  { x: -5.5, y: 3.0, z: 24, w: 2, h: 6.0, d: 14, type: 'wall' },
  { x: 5.5, y: 3.0, z: 24, w: 2, h: 6.0, d: 14, type: 'wall' },
  { x: 0, y: 5.6, z: 18, w: 12, h: 1.3, d: 2.4, type: 'roof' },

  // ============ MID & MID DOORS ============
  { x: -12.5, y: 3.4, z: -6, w: 17, h: 6.8, d: 2.2, type: 'wall' },
  { x: 12.5, y: 3.4, z: -6, w: 17, h: 6.8, d: 2.2, type: 'wall' },
  // Iconic double green steel Mid Doors + overhead lintel arch
  { x: -2.4, y: 2.4, z: -6, w: 2.2, h: 4.8, d: 0.75, type: 'door' },
  { x: 2.4, y: 2.4, z: -6, w: 2.2, h: 4.8, d: 0.75, type: 'door' },
  { x: 0, y: 5.8, z: -6, w: 8.6, h: 2.0, d: 2.2, type: 'wall' },
  // Iconic XBOX in Mid
  { x: 3.6, y: 0.95, z: 6.5, w: 3.0, h: 1.9, d: 3.0, type: 'crate' },
  { x: -3.8, y: 0.85, z: 12, w: 2.4, h: 1.7, d: 2.4, type: 'crate' },
  // Mid flanking walls
  { x: -14, y: 3.4, z: 16, w: 2.2, h: 6.8, d: 14, type: 'wall' },
  { x: 14, y: 3.4, z: 16, w: 2.2, h: 6.8, d: 14, type: 'wall' },

  // ============ ELEVATED SHORT A / CATWALK ============
  { x: 11.5, y: 0.25, z: -2.0, w: 6.0, h: 0.5, d: 4.0, type: 'plat' },
  { x: 11.5, y: 0.5,  z: -6.0, w: 6.0, h: 1.0, d: 4.0, type: 'plat' },
  { x: 14.5, y: 0.5,  z: -16.0, w: 6.5, h: 1.0, d: 16.0, type: 'plat' },
  { x: 19.0, y: 0.5,  z: -24.5, w: 7.5, h: 1.0, d: 7.5, type: 'plat' },
  { x: 10.5, y: 3.2, z: -16, w: 1.8, h: 5.4, d: 12, type: 'wall' },
  { x: 19, y: 1.8, z: -22, w: 2.2, h: 1.6, d: 2.2, type: 'crate' },

  // ============ CT SPAWN ============
  { x: -1.5, y: 0.95, z: -22, w: 2.8, h: 1.9, d: 2.8, type: 'crate' },
  { x: 16, y: 3.2, z: -34, w: 2.2, h: 6.4, d: 11, type: 'wall' },
  { x: 6, y: 5.8, z: -28, w: 18, h: 1.4, d: 3.2, type: 'roof' },
  { x: -9, y: 0.9, z: -16, w: 2.6, h: 1.8, d: 2.6, type: 'crate' },
  { x: -20, y: 3.4, z: -24, w: 2.2, h: 6.8, d: 12, type: 'wall' },
  { x: -20, y: 3.4, z: -40, w: 2.2, h: 6.8, d: 10, type: 'wall' },
  { x: -20, y: 2.4, z: -15.5, w: 0.75, h: 4.8, d: 2.6, type: 'door' },
  { x: -20, y: 5.8, z: -15.5, w: 2.2, h: 2.0, d: 5.2, type: 'wall' },

  // ============ LONG A & RAISED A SITE PLAT (EAST / +X) ============
  { x: 26, y: 3.4, z: 24, w: 12, h: 6.8, d: 2.2, type: 'wall' },
  { x: 39, y: 3.4, z: 24, w: 10, h: 6.8, d: 2.2, type: 'wall' },
  { x: 32.5, y: 2.4, z: 24, w: 1.8, h: 4.8, d: 0.75, type: 'door' },
  { x: 32.5, y: 5.8, z: 24, w: 7.0, h: 2.0, d: 2.2, type: 'wall' },
  { x: 32.5, y: 6.6, z: 28, w: 18, h: 0.9, d: 9.0, type: 'roof' },

  { x: 28, y: 1.0, z: 10, w: 3.0, h: 2.0, d: 3.0, type: 'crate' },
  { x: 40, y: 1.1, z: 11, w: 3.2, h: 2.2, d: 2.6, type: 'crate' },
  { x: 22, y: 3.4, z: 4, w: 2.2, h: 6.8, d: 18, type: 'wall' },
  { x: 23, y: 3.2, z: -18, w: 8, h: 6.4, d: 2.2, type: 'wall' },

  // Raised A Site Platform + stepped wide A Ramp
  { x: 32.5, y: 0.5, z: -28.0, w: 22.0, h: 1.0, d: 18.0, type: 'plat' },
  { x: 32.5, y: 0.25, z: -17.0, w: 12.0, h: 0.5, d: 4.2, type: 'plat' },

  // A Site Default & Goose crates
  { x: 29, y: 2.0, z: -24, w: 2.9, h: 2.0, d: 2.9, type: 'crate' },
  { x: 33.5, y: 1.9, z: -27, w: 2.6, h: 1.8, d: 2.6, type: 'crate' },
  { x: 38, y: 1.9, z: -34, w: 3.4, h: 1.8, d: 2.4, type: 'crate' },

  // ============ ENCLOSED B TUNNELS & B SITE (WEST / -X) ============
  { x: -34, y: 3.4, z: 22, w: 24, h: 6.8, d: 2.2, type: 'tunnel' },
  { x: -24, y: 3.4, z: 6, w: 2.2, h: 6.8, d: 18, type: 'tunnel' },
  { x: -38, y: 3.4, z: 4, w: 12, h: 6.8, d: 2.2, type: 'tunnel' },
  { x: -38, y: 3.4, z: -6, w: 14, h: 6.8, d: 2.2, type: 'tunnel' },
  { x: -34.5, y: 6.5, z: 13.0, w: 22.0, h: 1.0, d: 19.0, type: 'roof' },
  { x: -31, y: 1.0, z: 12, w: 2.6, h: 2.0, d: 2.6, type: 'crate' },
  { x: -19, y: 0.95, z: 3, w: 2.6, h: 1.9, d: 2.6, type: 'crate' },

  // Raised B Back Plat
  { x: -35, y: 0.45, z: -39, w: 22, h: 0.9, d: 9.0, type: 'plat' },
  { x: -35, y: 0.22, z: -32.8, w: 12, h: 0.44, d: 3.4, type: 'plat' },

  // B Site cover boxes
  { x: -31, y: 1.1, z: -23, w: 3.0, h: 2.2, d: 3.0, type: 'crate' },
  { x: -35, y: 1.0, z: -27, w: 2.8, h: 2.0, d: 2.8, type: 'crate' },
  { x: -26, y: 0.95, z: -34, w: 2.8, h: 1.9, d: 2.4, type: 'crate' },
  { x: -39, y: 1.85, z: -38, w: 3.6, h: 1.9, d: 3.0, type: 'crate' }
];

const DUST2_CT_SPAWNS = [
  { x: -3, z: -38 }, { x: 2, z: -38 }, { x: 7, z: -38 }, { x: -8, z: -38 }, { x: 0, z: -42 }
];

const DUST2_T_SPAWNS = [
  { x: -3, z: 41 }, { x: 2, z: 41 }, { x: 7, z: 41 }, { x: -8, z: 41 }, { x: 0, z: 43 }
];

const DUST2_WAYPOINTS = [
  { x: 0, z: 36 }, { x: 0, z: 24 }, { x: 0, z: 14 },
  { x: 0, z: 4 }, { x: 0, z: -12 }, { x: 6, z: 2 }, { x: -6, z: 2 },
  { x: 0, z: -26 }, { x: 0, z: -35 }, { x: -12, z: -24 }, { x: 10, z: -30 },
  { x: 22, z: 34 }, { x: 34, z: 30 }, { x: 34, z: 16 }, { x: 34, z: 2 },
  { x: 34, z: -10 }, { x: 32, z: -18 }, { x: 30, z: -26 }, { x: 36, z: -30 },
  { x: 11.5, z: 0 }, { x: 14.5, z: -12 }, { x: 19, z: -24 },
  { x: -24, z: 34 }, { x: -32, z: 28 }, { x: -32, z: 18 }, { x: -30, z: 4 },
  { x: -28, z: -12 }, { x: -30, z: -22 }, { x: -34, z: -30 }, { x: -24, z: -28 },
  { x: -14, z: 2 }
];

const DUST2_BOMB_SITES = {
  A: { id: 'A', x: 30, y: 1.0, z: -26, radius: 5.4 },
  B: { id: 'B', x: -31, y: 0.0, z: -25, radius: 5.2 }
};

export let MAP_BOXES = DUST2_BOXES;
export let CT_SPAWNS = DUST2_CT_SPAWNS;
export let T_SPAWNS = DUST2_T_SPAWNS;
export let WAYPOINTS = DUST2_WAYPOINTS;
export let COLLIDERS = [];

let activeMapGroup = null;
let lastThreeRef = null;
let lastSceneRef = null;
let lastTexturesRef = null;

function syncMapData(mapId) {
  ACTIVE_MAP_ID = mapId === 'dust2' ? 'dust2' : 'overpass';
  if (ACTIVE_MAP_ID === 'overpass') {
    MAP_HALF = CUSTOM.MAP_HALF;
    BOMB_SITES = CUSTOM.BOMB_SITES;
    MAP_BOXES = CUSTOM.MAP_BOXES;
    CT_SPAWNS = CUSTOM.CT_SPAWNS;
    T_SPAWNS = CUSTOM.T_SPAWNS;
    WAYPOINTS = CUSTOM.WAYPOINTS;
    COLLIDERS = CUSTOM.COLLIDERS;
  } else {
    MAP_HALF = 48;
    BOMB_SITES = DUST2_BOMB_SITES;
    MAP_BOXES = DUST2_BOXES;
    CT_SPAWNS = DUST2_CT_SPAWNS;
    T_SPAWNS = DUST2_T_SPAWNS;
    WAYPOINTS = DUST2_WAYPOINTS;
    COLLIDERS = DUST2_BOXES.map(b => ({
      minX: b.x - b.w / 2, maxX: b.x + b.w / 2,
      minY: b.y - b.h / 2, maxY: b.y + b.h / 2,
      minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2,
      type: b.type
    }));
  }
}
syncMapData('overpass');

export function setActiveMap(mapId) {
  syncMapData(mapId);
  if (lastThreeRef && lastSceneRef && lastTexturesRef) {
    buildMapMeshes(lastThreeRef, lastSceneRef, lastTexturesRef);
  }
}

// ---- Architectural & atmospheric prop helpers ----
function addSkylineBuildings(THREE, scene) {
  const palette = [0xd8b88c, 0xc9a374, 0xe4cca3, 0xb89265, 0xd0ae80];
  const winMat = new THREE.MeshBasicMaterial({ color: 0x3b3530 });
  const specs = [
    [-58, -56, 16, 22, 14], [-34, -60, 20, 16, 16], [12, -62, 18, 28, 14], [46, -58, 22, 18, 16],
    [60, -28, 14, 24, 18], [62, 8, 16, 17, 20], [58, 42, 18, 22, 14],
    [-60, -18, 14, 19, 18], [-62, 18, 16, 24, 18], [-54, 52, 20, 16, 16],
    [-18, 60, 22, 20, 14], [22, 62, 18, 26, 14]
  ];
  specs.forEach(([x, z, w, h, d], idx) => {
    const mat = new THREE.MeshStandardMaterial({ color: palette[idx % palette.length], roughness: 0.92 });
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    bldg.position.set(x, h / 2, z);
    scene.add(bldg);
    // Decorative rooftop parapet trim
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.9, d + 0.8), mat);
    cap.position.set(x, h + 0.45, z);
    scene.add(cap);
    // Dark window bands
    for (let wy = 7; wy < h - 3; wy += 5) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 1.3, d + 0.15), winMat);
      win.position.set(x, wy, z);
      scene.add(win);
    }
  });
}

function addPalmTree(THREE, scene, x, z) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.4, 7.6, 8),
    new THREE.MeshStandardMaterial({ color: 0x6f4f30, roughness: 0.92 })
  );
  trunk.position.y = 3.8;
  trunk.castShadow = true;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x366e2c, roughness: 0.82, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 3.6), leafMat);
    leaf.position.set(0, 7.5, 0);
    leaf.rotation.y = (i / 7) * Math.PI * 2;
    leaf.rotation.x = 0.44;
    leaf.translateZ(1.55);
    g.add(leaf);
  }
  g.position.set(x, 0, z);
  scene.add(g);
}

function addCarProp(THREE, scene, x, z, rotY = 0) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.95, 4.4),
    new THREE.MeshPhysicalMaterial({ color: 0x5c6f7a, roughness: 0.45, metalness: 0.25, clearcoat: 0.6 })
  );
  body.position.y = 0.65;
  body.castShadow = true;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.95, 0.72, 2.1),
    new THREE.MeshStandardMaterial({ color: 0x3a4750, roughness: 0.4, metalness: 0.35 })
  );
  cabin.position.set(0, 1.42, 0.1);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.92 });
  for (const [wx, wz] of [[-1.12, -1.3], [1.12, -1.3], [-1.12, 1.3], [1.12, 1.3]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.42, wz);
    g.add(w);
  }
  g.add(body, cabin);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  scene.add(g);
}

function addBarrel(THREE, scene, x, y, z, color = 0x265985) {
  const b = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 1.25, 12),
    new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.65 })
  );
  b.position.set(x, y + 0.625, z);
  b.castShadow = true;
  scene.add(b);
}

function addShadeCanopy(THREE, scene, x, y, z, w, d, color = 0xb85232) {
  const fabric = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide })
  );
  fabric.rotation.x = -Math.PI / 2;
  fabric.position.set(x, y, z);
  fabric.castShadow = true;
  scene.add(fabric);
}

function addSandbags(THREE, scene, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xa68d65, roughness: 0.95 });
  for (let row = 0; row < 2; row++) {
    for (let i = -1; i <= 1; i++) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.34, 0.46), bagMat);
      bag.position.set(i * 0.72 + (row === 1 ? 0.25 : 0), row * 0.32 + 0.17, 0);
      bag.castShadow = true;
      g.add(bag);
    }
  }
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  scene.add(g);
}

export function buildMapMeshes(THREE, scene, textures) {
  lastThreeRef = THREE;
  lastSceneRef = scene;
  lastTexturesRef = textures;

  if (activeMapGroup) {
    scene.remove(activeMapGroup);
    activeMapGroup = null;
  }

  const group = new THREE.Group();
  activeMapGroup = group;
  scene.add(group);

  if (ACTIVE_MAP_ID === 'overpass') {
    CUSTOM.buildMapMeshes(THREE, group, textures);
    return;
  }

  // Ground plane
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(MAP_HALF * 2, MAP_HALF * 2), textures.groundMat(24, 24));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Outer desert sand apron around skyline
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ color: 0xcab082, roughness: 0.98 })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.15;
  group.add(outerGround);

  // Bomb Site decals & pulsing zone rings
  const decalGeo = new THREE.PlaneGeometry(5.2, 5.2);
  const ringGeo = new THREE.RingGeometry(4.95, 5.3, 40);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f, side: THREE.DoubleSide, transparent: true, opacity: 0.8 });

  const siteA = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({ map: textures.siteA, transparent: true, opacity: 0.95 }));
  siteA.rotation.x = -Math.PI / 2;
  siteA.position.set(BOMB_SITES.A.x, BOMB_SITES.A.y + 0.03, BOMB_SITES.A.z);
  group.add(siteA);
  const ringA = new THREE.Mesh(ringGeo, ringMat);
  ringA.rotation.x = -Math.PI / 2;
  ringA.position.set(BOMB_SITES.A.x, BOMB_SITES.A.y + 0.04, BOMB_SITES.A.z);
  group.add(ringA);

  const siteB = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({ map: textures.siteB, transparent: true, opacity: 0.95 }));
  siteB.rotation.x = -Math.PI / 2;
  siteB.position.set(BOMB_SITES.B.x, BOMB_SITES.B.y + 0.03, BOMB_SITES.B.z);
  group.add(siteB);
  const ringB = new THREE.Mesh(ringGeo, ringMat);
  ringB.rotation.x = -Math.PI / 2;
  ringB.position.set(BOMB_SITES.B.x, BOMB_SITES.B.y + 0.04, BOMB_SITES.B.z);
  group.add(ringB);

  const mats = {
    wall: textures.wallMat(),
    plat: textures.platMat(2, 2),
    tunnel: textures.tunnelMat(2, 1),
    roof: textures.roofMat(3, 3),
    crate: textures.crateMat(),
    door: textures.doorMat(),
    border: textures.borderMat()
  };

  for (const b of MAP_BOXES) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mats[b.type] || mats.wall);
    mesh.position.set(b.x, b.y, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // City skyline silhouette beyond outer walls
  addSkylineBuildings(THREE, group);

  // Palm trees & canopies for real CS2 sunlit atmosphere
  addPalmTree(THREE, group, -14, 38);
  addPalmTree(THREE, group, 18, 36);
  addPalmTree(THREE, group, 42, -39);
  addPalmTree(THREE, group, -12, -36);

  addShadeCanopy(THREE, group, 32, 6.2, -10, 12, 8, 0xb85232);
  addShadeCanopy(THREE, group, -6, 6.0, 4, 10, 7, 0xc98a3a);

  // Warm hanging tunnel lights inside Upper B Tunnels
  const tunnelLamp1 = new THREE.PointLight(0xffb86b, 4.5, 22);
  tunnelLamp1.position.set(-34, 5.4, 14);
  group.add(tunnelLamp1);
  const bulbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffdf99 }));
  bulbMesh.position.set(-34, 5.75, 14);
  group.add(bulbMesh);

  // Cars, barrels & sandbags
  addCarProp(THREE, group, 42, -6, 0.08);
  addCarProp(THREE, group, -41, -15, -0.15);
  addBarrel(THREE, group, 41, 0, 14, 0x265985);
  addBarrel(THREE, group, 42.3, 0, 13.4, 0x7d3d28);
  addBarrel(THREE, group, 36.5, 1.0, -32, 0x265985);
  addBarrel(THREE, group, -38, 0, -24, 0x265985);
  addBarrel(THREE, group, -39.2, 0, -23.1, 0x7d3d28);
  addSandbags(THREE, group, 26, 1.0, -20, 0.2);
  addSandbags(THREE, group, -23, 0, -20, -0.3);

  // Overhead cables across Mid
  const wireMat = new THREE.LineBasicMaterial({ color: 0x2c2824 });
  for (const z of [-10, 8, 22]) {
    const pts = [new THREE.Vector3(-18, 6.2, z), new THREE.Vector3(0, 5.3, z), new THREE.Vector3(18, 6.2, z)];
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
  }
}

export function raycastMap(ox, oy, oz, dx, dy, dz, maxDist = 140) {
  let closest = maxDist;
  for (let i = 0; i < COLLIDERS.length; i++) {
    const b = COLLIDERS[i];
    let tmin = 0;
    let tmax = closest;

    if (Math.abs(dx) < 1e-6) {
      if (ox < b.minX || ox > b.maxX) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (b.minX - ox) * inv;
      let t2 = (b.maxX - ox) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dy) < 1e-6) {
      if (oy < b.minY || oy > b.maxY) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (b.minY - oy) * inv;
      let t2 = (b.maxY - oy) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dz) < 1e-6) {
      if (oz < b.minZ || oz > b.maxZ) continue;
    } else {
      const inv = 1 / dz;
      let t1 = (b.minZ - oz) * inv;
      let t2 = (b.maxZ - oz) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0 && tmin < closest) {
      closest = tmin;
    }
  }
  return closest;
}

export function resolveCircleCollisions(pos, radius, height) {
  for (let i = 0; i < COLLIDERS.length; i++) {
    const b = COLLIDERS[i];
    if (b.maxY <= pos.y + 0.56 || b.minY >= pos.y + height) continue;

    const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 1e-4) {
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        const penLeft = Math.abs(pos.x - b.minX);
        const penRight = Math.abs(b.maxX - pos.x);
        const penFront = Math.abs(pos.z - b.minZ);
        const penBack = Math.abs(b.maxZ - pos.z);
        const m = Math.min(penLeft, penRight, penFront, penBack);
        if (m === penLeft) pos.x = b.minX - radius;
        else if (m === penRight) pos.x = b.maxX + radius;
        else if (m === penFront) pos.z = b.minZ - radius;
        else pos.z = b.maxZ + radius;
      }
    }
  }
  const lim = MAP_HALF - 1.2 - radius;
  pos.x = Math.max(-lim, Math.min(lim, pos.x));
  pos.z = Math.max(-lim, Math.min(lim, pos.z));
}

export function getFloorHeight(x, z, radius, currentY) {
  let maxFloor = 0;
  for (let i = 0; i < COLLIDERS.length; i++) {
    const b = COLLIDERS[i];
    if (x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
      if (b.maxY <= currentY + 0.6 && b.maxY > maxFloor) {
        maxFloor = b.maxY;
      }
    }
  }
  return maxFloor;
}
