// High-detail CS tactical character models & animated multi-part 1st-person weapon viewmodels
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ================== PROGRAMMATIC AUTO-RIGGED GLB CHARACTERS ==================
const GLB_MODEL_PATHS = {
  CT: '/models/CT%20side%20model.glb',
  T: '/models/T%20side%20model.glb'
};
const _glbTemplates = { CT: null, T: null };
const _pendingGlbModels = [];
let _glbLoadStarted = false;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function buildAutoRiggedTemplate(THREE, gltf, team) {
  gltf.scene.updateMatrixWorld(true);
  let srcMesh = null;
  gltf.scene.traverse((obj) => {
    if (!srcMesh && obj.isMesh && obj.geometry && obj.geometry.attributes.position) {
      srcMesh = obj;
    }
  });
  if (!srcMesh) return null;

  const geo = srcMesh.geometry.clone();
  geo.applyMatrix4(srcMesh.matrixWorld);
  // Sketchfab Z-up models face +X after matrixWorld; rotate +90deg around Y so toes/face point -Z!
  geo.rotateY(Math.PI / 2);
  geo.computeBoundingBox();

  const rawBox = geo.boundingBox;
  const rawH = Math.max(0.01, rawBox.max.y - rawBox.min.y);
  const targetH = 1.86;
  const scale = targetH / rawH;

  // Measure ankle center X and chest center Z before translating so model pivots cleanly at (0,0,0)
  const posArr = geo.attributes.position.array;
  const vCount = geo.attributes.position.count;
  const minY = rawBox.min.y;
  let ankleL = [], ankleR = [], chestZSum = 0, chestCount = 0;
  let rawMidX = (rawBox.min.x + rawBox.max.x) * 0.5;
  for (let i = 0; i < vCount; i++) {
    const x = posArr[i * 3];
    const y = (posArr[i * 3 + 1] - minY) / rawH;
    const z = posArr[i * 3 + 2];
    if (y > 0.04 && y < 0.14) {
      if (x < rawMidX) ankleL.push(x);
      else ankleR.push(x);
    }
    if (y > 0.55 && y < 0.80 && Math.abs(x - rawMidX) < rawH * 0.14) {
      chestZSum += z;
      chestCount++;
    }
  }
  const avg = (a) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : rawMidX;
  const centerX = (avg(ankleL) + avg(ankleR)) * 0.5;
  const centerZ = chestCount > 0 ? chestZSum / chestCount : (rawBox.min.z + rawBox.max.z) * 0.5;

  geo.translate(-centerX, -minY, -centerZ);
  geo.scale(scale, scale, scale);
  geo.computeBoundingBox();

  // Measure anatomical joint landmarks on normalized character (feet y=0, crown y=1.86, facing -Z)
  const np = geo.attributes.position.array;
  const avgVec = (arr) => {
    if (!arr.length) return null;
    let sx = 0, sy = 0, sz = 0;
    for (const p of arr) { sx += p[0]; sy += p[1]; sz += p[2]; }
    return new THREE.Vector3(sx / arr.length, sy / arr.length, sz / arr.length);
  };
  const armBand = (side, y0, y1, minAbsX) => {
    const pts = [];
    for (let i = 0; i < vCount; i++) {
      const x = np[i * 3], y = np[i * 3 + 1], z = np[i * 3 + 2];
      if (y >= y0 && y <= y1 && Math.abs(x) >= minAbsX && ((side < 0 && x < 0) || (side > 0 && x > 0))) {
        pts.push([x, y, z]);
      }
    }
    return avgVec(pts);
  };
  const legBand = (side, y0, y1) => {
    const pts = [];
    for (let i = 0; i < vCount; i++) {
      const x = np[i * 3], y = np[i * 3 + 1], z = np[i * 3 + 2];
      if (y >= y0 && y <= y1 && ((side < 0 && x < 0) || (side > 0 && x > 0))) {
        pts.push([x, y, z]);
      }
    }
    return avgVec(pts);
  };

  const hipY = 0.90;
  const waistY = 1.00;
  const chestY = 1.24;
  const kneeY = 0.49;
  const shoulderY = 1.46;
  const neckY = 1.56;
  const headY = 1.61;

  const thighLPos = legBand(-1, 0.72, 0.86) || new THREE.Vector3(-0.12, hipY - 0.02, 0);
  const thighRPos = legBand(1, 0.72, 0.86) || new THREE.Vector3(0.12, hipY - 0.02, 0);
  const kneeLPos = legBand(-1, 0.43, 0.55) || new THREE.Vector3(thighLPos.x, kneeY, 0);
  const kneeRPos = legBand(1, 0.43, 0.55) || new THREE.Vector3(thighRPos.x, kneeY, 0);

  const shLPos = new THREE.Vector3(-0.20, shoulderY, 0.0);
  const shRPos = new THREE.Vector3(0.20, shoulderY, 0.0);
  const elLPos = armBand(-1, 1.18, 1.32, 0.25) || new THREE.Vector3(-0.37, 1.25, 0.03);
  const elRPos = armBand(1, 1.18, 1.32, 0.25) || new THREE.Vector3(0.37, 1.25, 0.03);
  const wrLPos = armBand(-1, 0.94, 1.08, 0.44) || new THREE.Vector3(-0.56, 1.02, -0.02);
  const wrRPos = armBand(1, 0.94, 1.08, 0.44) || new THREE.Vector3(0.56, 1.02, -0.02);
  const armRest = {
    u0L: elLPos.clone().sub(shLPos),
    f0L: wrLPos.clone().sub(elLPos),
    u0R: elRPos.clone().sub(shRPos),
    f0R: wrRPos.clone().sub(elRPos)
  };

  // 12-bone humanoid layout (split waist + chest for natural torso twist & lean!):
  // 0:hips, 1:spine(waist), 2:chest, 3:head, 4:thighL, 5:shinL, 6:thighR, 7:shinR, 8:upperArmL, 9:forearmL, 10:upperArmR, 11:forearmR
  const boneSpecs = [
    { name: 'hips',      parent: -1, pos: [0, hipY, 0] },
    { name: 'spine',     parent: 0,  pos: [0, waistY - hipY, 0] },
    { name: 'chest',     parent: 1,  pos: [0, chestY - waistY, 0] },
    { name: 'head',      parent: 2,  pos: [0, headY - chestY, 0] },
    { name: 'thighL',    parent: 0,  pos: [thighLPos.x, -0.02, thighLPos.z] },
    { name: 'shinL',     parent: 4,  pos: [kneeLPos.x - thighLPos.x, kneeY - (hipY - 0.02), kneeLPos.z - thighLPos.z] },
    { name: 'thighR',    parent: 0,  pos: [thighRPos.x, -0.02, thighRPos.z] },
    { name: 'shinR',     parent: 6,  pos: [kneeRPos.x - thighRPos.x, kneeY - (hipY - 0.02), kneeRPos.z - thighRPos.z] },
    { name: 'upperArmL', parent: 2,  pos: [shLPos.x, shLPos.y - chestY, shLPos.z] },
    { name: 'forearmL',  parent: 8,  pos: [elLPos.x - shLPos.x, elLPos.y - shLPos.y, elLPos.z - shLPos.z] },
    { name: 'upperArmR', parent: 2,  pos: [shRPos.x, shRPos.y - chestY, shRPos.z] },
    { name: 'forearmR',  parent: 10, pos: [elRPos.x - shRPos.x, elRPos.y - shRPos.y, elRPos.z - shRPos.z] }
  ];

  // Compute smooth linear-blend skinning weights (4 influences per vertex)
  const skinIndices = new Uint16Array(vCount * 4);
  const skinWeights = new Float32Array(vCount * 4);

  const assignWeights = (i, pairs) => {
    const valid = pairs.filter(([, w]) => w > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4);
    if (!valid.length) valid.push([0, 1]);
    let sum = 0;
    for (const [, w] of valid) sum += w;
    for (let k = 0; k < 4; k++) {
      skinIndices[i * 4 + k] = k < valid.length ? valid[k][0] : 0;
      skinWeights[i * 4 + k] = k < valid.length ? valid[k][1] / sum : 0;
    }
  };

  for (let i = 0; i < vCount; i++) {
    const vx = np[i * 3], vy = np[i * 3 + 1], vz = np[i * 3 + 2];
    const ax = Math.abs(vx);

    // Arm envelope boundary cleanly separates A-pose arms from torso & hip pouches
    const armStartX = 0.20 + Math.max(0, shoulderY - vy) * 0.22;
    const inArmY = vy > 0.88 && vy < shoulderY + 0.11;
    const armBlend = inArmY ? smoothstep(armStartX - 0.04, armStartX + 0.045, ax) : 0;

    if (armBlend > 0.001 && ax > 0.16) {
      const isLeft = vx < 0;
      const sh = isLeft ? shLPos : shRPos;
      const el = isLeft ? elLPos : elRPos;
      const wr = isLeft ? wrLPos : wrRPos;
      const uIdx = isLeft ? 8 : 10;
      const fIdx = isLeft ? 9 : 11;

      // Project along shoulder->wrist axis to determine elbow blend cleanly
      const dEl = ((vx - el.x) * (wr.x - sh.x) + (vy - el.y) * (wr.y - sh.y) + (vz - el.z) * (wr.z - sh.z)) / (Math.hypot(wr.x - sh.x, wr.y - sh.y, wr.z - sh.z) || 0.5);
      const forearmT = smoothstep(-0.075, 0.075, dEl);
      const chestW = 1 - armBlend;
      const upperW = armBlend * (1 - forearmT);
      const foreW = armBlend * forearmT;
      assignWeights(i, [[2, chestW], [uIdx, upperW], [fIdx, foreW]]);
      continue;
    }

    // Head & neck (clean 100% head above neck so BigHead scales helmet cleanly!)
    if (vy >= neckY - 0.06 && ax < 0.22) {
      const headW = smoothstep(neckY - 0.06, neckY + 0.045, vy);
      assignWeights(i, [[2, 1 - headW], [3, headW]]);
      continue;
    }

    // Legs & pelvis
    if (vy < hipY + 0.07) {
      const isLeft = vx < 0;
      const thighIdx = isLeft ? 4 : 6;
      const shinIdx = isLeft ? 5 : 7;
      const hipToLeg = 1 - smoothstep(hipY - 0.14, hipY + 0.06, vy);
      // Keep midline crotch anchored lightly to hips so legs never split apart
      const midAnchor = vy > hipY - 0.17 ? (1 - smoothstep(0.015, 0.065, ax)) * 0.55 : 0;
      const legTotal = hipToLeg * (1 - midAnchor);
      const kneeT = 1 - smoothstep(kneeY - 0.08, kneeY + 0.08, vy);
      const thighW = legTotal * (1 - kneeT);
      const shinW = legTotal * kneeT;
      const hipsW = 1 - legTotal;
      assignWeights(i, [[0, hipsW], [thighIdx, thighW], [shinIdx, shinW]]);
      continue;
    }

    // Smooth 3-way torso blend: hips -> spine (waist) -> chest (ribcage/shoulders)
    const hipsW = 1 - smoothstep(waistY - 0.12, waistY + 0.10, vy);
    const chestW = smoothstep(chestY - 0.12, chestY + 0.12, vy);
    const spineW = Math.max(0, 1 - hipsW - chestW);
    assignWeights(i, [[0, hipsW], [1, spineW], [2, chestW]]);
  }

  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

  // Fix Sketchfab emissive blowout so sunlit tactical lighting hits the uniforms realistically
  const rawMat = Array.isArray(srcMesh.material) ? srcMesh.material[0] : srcMesh.material;
  const mat = rawMat.clone();
  if (mat.emissiveIntensity !== undefined) mat.emissiveIntensity = 0.06;
  if (mat.roughness !== undefined) mat.roughness = 0.84;
  if (mat.metalness !== undefined) mat.metalness = 0.08;
  if (mat.envMapIntensity !== undefined) mat.envMapIntensity = 0.85;
  if (mat.map) mat.map.anisotropy = 4;

  return { geo, mat, boneSpecs, hipY, armRest, team };
}

// Per-weapon 3rd-person grip poses (gun-local rHand/lHand targets solved via exact 2-bone IK!)
const GLB_WEAPON_POSES = {
  ak47:    { scale: 0.86, gunPos: [0.12, 0.14, -0.24], gunRot: [0, 0, 0],     rHand: [0.00, -0.08, 0.12],  lHand: [-0.01, -0.01, -0.21], rPole: [0.38, -0.18, 0.12], lPole: [-0.30, -0.16, -0.06] },
  fcar:    { scale: 0.86, gunPos: [0.12, 0.14, -0.24], gunRot: [0, 0, 0],     rHand: [0.00, -0.085, 0.12], lHand: [-0.01, -0.015, -0.20],rPole: [0.38, -0.18, 0.12], lPole: [-0.30, -0.16, -0.06] },
  lewis:   { scale: 0.84, gunPos: [0.13, 0.12, -0.25], gunRot: [0, 0, 0],     rHand: [0.00, -0.08, 0.085], lHand: [-0.01, -0.02, -0.22], rPole: [0.40, -0.18, 0.12], lPole: [-0.30, -0.18, -0.06] },
  lh1:     { scale: 0.86, gunPos: [0.11, 0.14, -0.23], gunRot: [0, 0, 0],     rHand: [0.00, -0.07, 0.11],  lHand: [-0.01, -0.015, -0.20],rPole: [0.38, -0.18, 0.12], lPole: [-0.30, -0.16, -0.06] },
  awp:     { scale: 0.84, gunPos: [0.11, 0.14, -0.22], gunRot: [0, 0, 0],     rHand: [0.00, -0.065, 0.12], lHand: [-0.01, -0.02, -0.20], rPole: [0.38, -0.18, 0.12], lPole: [-0.30, -0.16, -0.06] },
  p90:     { scale: 0.90, gunPos: [0.11, 0.14, -0.26], gunRot: [0, 0, 0],     rHand: [0.00, -0.06, 0.08],  lHand: [-0.01, -0.045, -0.14],rPole: [0.36, -0.18, 0.10], lPole: [-0.28, -0.18, -0.06] },
  m11:     { scale: 0.92, gunPos: [0.09, 0.15, -0.34], gunRot: [0, 0, 0],     rHand: [0.00, -0.09, 0.03],  lHand: [-0.01, -0.02, -0.12], rPole: [0.35, -0.16, 0.08], lPole: [-0.28, -0.18, -0.08] },
  shotgun: { scale: 0.88, gunPos: [0.12, 0.13, -0.26], gunRot: [0, 0, 0],     rHand: [0.00, -0.06, 0.11],  lHand: [-0.01, -0.02, -0.18], rPole: [0.38, -0.18, 0.12], lPole: [-0.30, -0.18, -0.06] },
  sa1216:  { scale: 0.86, gunPos: [0.12, 0.13, -0.26], gunRot: [0, 0, 0],     rHand: [0.00, -0.09, 0.035], lHand: [-0.01, -0.015, -0.19],rPole: [0.38, -0.18, 0.12], lPole: [-0.30, -0.18, -0.06] },
  deagle:  { scale: 0.88, gunPos: [0.04, 0.18, -0.44], gunRot: [0, 0, 0],     rHand: [0.01, -0.075, 0.065],lHand: [-0.02, -0.085, 0.055],rPole: [0.34, -0.10, -0.04],lPole: [-0.34, -0.10, -0.04] },
  v9s:     { scale: 0.88, gunPos: [0.04, 0.18, -0.44], gunRot: [0, 0, 0],     rHand: [0.01, -0.08, 0.075], lHand: [-0.02, -0.09, 0.065], rPole: [0.34, -0.10, -0.04],lPole: [-0.34, -0.10, -0.04] },
  knife:   { scale: 0.92, gunPos: [0.28, 0.05, -0.34], gunRot: [0.4, 0, -0.2],rHand: [0.00, -0.04, 0.02],  lHandWorld: [-0.26, -0.08, -0.22], rPole: [0.40, -0.14, 0.05], lPole: [-0.38, -0.12, 0.10] },
  he:      { scale: 1.05, gunPos: [0.26, 0.08, -0.36], gunRot: [0, 0, 0],     rHand: [0.00, -0.02, 0.00],  lHandWorld: [-0.26, -0.08, -0.22], rPole: [0.40, -0.14, 0.05], lPole: [-0.38, -0.12, 0.10] },
  flash:   { scale: 1.05, gunPos: [0.26, 0.08, -0.36], gunRot: [0, 0, 0],     rHand: [0.00, -0.02, 0.00],  lHandWorld: [-0.26, -0.08, -0.22], rPole: [0.40, -0.14, 0.05], lPole: [-0.38, -0.12, 0.10] },
  smoke:   { scale: 1.00, gunPos: [0.26, 0.08, -0.36], gunRot: [0, 0, 0],     rHand: [0.00, -0.02, 0.00],  lHandWorld: [-0.26, -0.08, -0.22], rPole: [0.40, -0.14, 0.05], lPole: [-0.38, -0.12, 0.10] },
  pyro:    { scale: 1.05, gunPos: [0.26, 0.08, -0.36], gunRot: [0, 0, 0],     rHand: [0.00, -0.02, 0.00],  lHandWorld: [-0.26, -0.08, -0.22], rPole: [0.40, -0.14, 0.05], lPole: [-0.38, -0.12, 0.10] }
};

function solveTwoBoneIK(upperBone, foreBone, u0, f0, targetLocal, poleLocal, _v) {
  const S = upperBone.position;
  const L1 = u0.length();
  const L2 = f0.length();
  const toT = _v.toT.copy(targetLocal).sub(S);
  const rawDist = toT.length();
  if (rawDist < 1e-4) return;

  const minD = Math.abs(L1 - L2) + 0.025;
  const maxD = L1 + L2 - 0.015;
  const d = Math.max(minD, Math.min(maxD, rawDist));
  const dir = _v.dir.copy(toT).multiplyScalar(1 / rawDist);
  const clampedT = _v.t.copy(S).addScaledVector(dir, d);

  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  // Project pole vector perpendicular to shoulder->target direction
  const pVec = _v.p.copy(poleLocal).sub(S);
  const bend = _v.bend.copy(pVec).addScaledVector(dir, -pVec.dot(dir));
  if (bend.lengthSq() < 1e-5) {
    bend.set(0, -1, 0).addScaledVector(dir, dir.y);
  }
  bend.normalize();

  const elbow = _v.elbow.copy(S).addScaledVector(dir, L1 * cosA).addScaledVector(bend, L1 * sinA);
  const uDir = _v.uDir.copy(elbow).sub(S).normalize();
  const fDir = _v.fDir.copy(clampedT).sub(elbow).normalize();

  const u0Norm = _v.u0n.copy(u0).normalize();
  const f0Norm = _v.f0n.copy(f0).normalize();

  upperBone.quaternion.setFromUnitVectors(u0Norm, uDir);
  _v.invQ.copy(upperBone.quaternion).invert();
  fDir.applyQuaternion(_v.invQ).normalize();
  foreBone.quaternion.setFromUnitVectors(f0Norm, fDir);
}

function createIkScratch(THREE) {
  return {
    toT: new THREE.Vector3(),
    dir: new THREE.Vector3(),
    t: new THREE.Vector3(),
    p: new THREE.Vector3(),
    bend: new THREE.Vector3(),
    elbow: new THREE.Vector3(),
    uDir: new THREE.Vector3(),
    fDir: new THREE.Vector3(),
    u0n: new THREE.Vector3(),
    f0n: new THREE.Vector3(),
    rTarget: new THREE.Vector3(),
    lTarget: new THREE.Vector3(),
    rPole: new THREE.Vector3(),
    lPole: new THREE.Vector3(),
    gunPos: new THREE.Vector3(),
    gunQuat: new THREE.Quaternion(),
    gunEuler: new THREE.Euler(0, 0, 0, 'YXZ'),
    invQ: new THREE.Quaternion()
  };
}

let _ikScratch = null;

function ensureGlbWeapon(THREE, model, weaponId) {
  if (!model || !model.isGLB || !model.glbGunPivot) return;
  const want = GLB_WEAPON_POSES[weaponId] ? weaponId : (model.team === 'CT' ? 'fcar' : 'ak47');
  if (model.glbWeaponId === want && model.glbGun) return;
  if (!model.glbWeaponCache) model.glbWeaponCache = {};
  if (model.glbGun) model.glbGun.visible = false;
  if (!model.glbWeaponCache[want]) {
    const mesh = buildWeaponProp(THREE, want);
    model.glbGunPivot.add(mesh);
    model.glbWeaponCache[want] = mesh;
  }
  model.glbGun = model.glbWeaponCache[want];
  model.glbGun.visible = true;
  model.glbWeaponId = want;
}

function attachGlbRigToModel(THREE, model, team) {
  const tpl = _glbTemplates[team];
  if (!tpl || !model) return false;

  // Clean up any previous GLB rig if swapping team (e.g. localModel)
  if (model.glbRoot) {
    model.group.remove(model.glbRoot);
    model.glbRoot = null;
    model.glbBones = null;
    model.glbGun = null;
  }

  // Hide procedural body parts (keep outline & bombPack references working cleanly)
  if (model.hips) model.hips.visible = false;

  const glbRoot = new THREE.Group();
  const boneArr = tpl.boneSpecs.map((spec) => {
    const b = new THREE.Bone();
    b.name = spec.name;
    b.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    return b;
  });
  tpl.boneSpecs.forEach((spec, idx) => {
    if (spec.parent >= 0) boneArr[spec.parent].add(boneArr[idx]);
  });

  const skel = new THREE.Skeleton(boneArr);
  const skinned = new THREE.SkinnedMesh(tpl.geo, tpl.mat);
  skinned.castShadow = true;
  skinned.receiveShadow = true;
  skinned.frustumCulled = false;
  skinned.add(boneArr[0]);
  glbRoot.add(skinned);
  glbRoot.updateMatrixWorld(true);
  skinned.bind(skel);

  const bones = {
    hips: boneArr[0],
    spine: boneArr[1],
    chest: boneArr[2],
    head: boneArr[3],
    thighL: boneArr[4],
    shinL: boneArr[5],
    thighR: boneArr[6],
    shinR: boneArr[7],
    upperArmL: boneArr[8],
    forearmL: boneArr[9],
    upperArmR: boneArr[10],
    forearmR: boneArr[11]
  };

  // Pivot for real 3rd-person equipped weapon mounted on chest (swapped dynamically + IK hands!)
  const glbGunPivot = new THREE.Group();
  bones.chest.add(glbGunPivot);
  const initWpn = team === 'CT' ? 'fcar' : 'ak47';
  const glbGun = buildWeaponProp(THREE, initWpn);
  glbGunPivot.add(glbGun);

  // Move C4 bomb pack onto GLB back if present
  if (model.bombPack) {
    model.bombPack.position.set(0, 0.08, 0.22);
    bones.chest.add(model.bombPack);
  }

  model.group.add(glbRoot);
  model.glbRoot = glbRoot;
  model.glbBones = bones;
  model.glbGunPivot = glbGunPivot;
  model.glbGun = glbGun;
  model.glbWeaponId = initWpn;
  model.glbWeaponCache = { [initWpn]: glbGun };
  model.glbArmRest = tpl.armRest;
  model.glbBaseHipY = tpl.hipY;
  model.glbTHREE = THREE;
  model.head = bones.head; // BigHead cheat scales the real GLB head/helmet automatically!
  model.isGLB = true;
  model.team = team;
  if (!_ikScratch) _ikScratch = createIkScratch(THREE);
  // Apply an immediate ready-stance pose so the model never flashes in raw T/A-pose on frame 1
  animateCharacter(model, {
    targetYaw: model.animState?.facingYaw ?? 0,
    pitch: 0,
    speed: 0,
    dt: 0.016,
    time: 0,
    crouch: false,
    grounded: true
  });
  return true;
}

export function setCharacterTeam(THREE, model, team) {
  if (!model) return;
  model.team = team === 'T' ? 'T' : 'CT';
  if (_glbTemplates[model.team]) {
    attachGlbRigToModel(THREE, model, model.team);
  } else if (model.torso?.material?.color) {
    model.torso.material.color.setHex(model.team === 'CT' ? 0x2f5f9e : 0xa86f28);
  }
}

export function preloadCharacterModels(THREE) {
  if (_glbLoadStarted) return;
  _glbLoadStarted = true;
  const loader = new GLTFLoader();
  for (const team of ['CT', 'T']) {
    loader.load(
      GLB_MODEL_PATHS[team],
      (gltf) => {
        const tpl = buildAutoRiggedTemplate(THREE, gltf, team);
        if (!tpl) return;
        _glbTemplates[team] = tpl;
        // Upgrade any characters spawned before the GLB finished downloading
        for (let i = _pendingGlbModels.length - 1; i >= 0; i--) {
          const m = _pendingGlbModels[i];
          if (m.team === team) {
            attachGlbRigToModel(THREE, m, team);
            _pendingGlbModels.splice(i, 1);
          }
        }
      },
      undefined,
      (err) => {
        console.warn(`[MODELS] Could not load ${team} GLB, keeping procedural model:`, err?.message || err);
      }
    );
  }
}

// Lightweight rounded-box helper (zero extra imports, low-poly smooth bevels!)
function roundedBoxGeo(THREE, w, h, d, r = 0.02, segs = 2) {
  const rad = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
  const hw = w / 2 - rad;
  const hh = h / 2 - rad;
  const s = new THREE.Shape();
  s.moveTo(-hw, -h / 2);
  s.lineTo(hw, -h / 2);
  s.absarc(hw, -hh, rad, -Math.PI / 2, 0, false);
  s.lineTo(w / 2, hh);
  s.absarc(hw, hh, rad, 0, Math.PI / 2, false);
  s.lineTo(-hw, h / 2);
  s.absarc(-hw, hh, rad, Math.PI / 2, Math.PI, false);
  s.lineTo(-w / 2, -hh);
  s.absarc(-hw, -hh, rad, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.002, d - rad * 2),
    bevelEnabled: true,
    bevelThickness: rad,
    bevelSize: rad * 0.02,
    bevelSegments: segs,
    curveSegments: segs + 1
  });
  g.center();
  return g;
}

// Cached procedural PBR surface micro-textures (ripstop fabric, brushed gunmetal, stippled grip)
let _sharedPbr = null;
function getSharedPbrTextures(THREE) {
  if (_sharedPbr) return _sharedPbr;
  const make = (size, draw) => {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    return t;
  };
  const fabricBump = make(128, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? '#969696' : '#6c6c6c';
      ctx.fillRect(0, y, s, 2);
    }
    for (let x = 0; x < s; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? 'rgba(220,220,220,0.35)' : 'rgba(60,60,60,0.35)';
      ctx.fillRect(x, 0, 2, s);
    }
    // Ripstop grid threads
    ctx.strokeStyle = 'rgba(240,240,240,0.4)';
    ctx.lineWidth = 1;
    for (let i = 0; i < s; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
    }
  });
  fabricBump.repeat.set(2, 2);

  const steelBump = make(128, (ctx, s) => {
    ctx.fillStyle = '#828282';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 420; i++) {
      const y = (i * 19) % s;
      const v = 96 + ((i * 53) % 72);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, s, 1);
    }
    for (let i = 0; i < 160; i++) {
      const x = (i * 37) % s, y = (i * 23) % s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.18)';
      ctx.fillRect(x, y, 18, 1);
    }
  });
  steelBump.repeat.set(2, 1);

  const gripBump = make(128, (ctx, s) => {
    ctx.fillStyle = '#606060';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 8) {
      const off = (y / 8) % 2 === 0 ? 0 : 4;
      for (let x = -4; x < s; x += 8) {
        ctx.fillStyle = '#d4d4d4';
        ctx.fillRect(x + off, y + 1, 5, 5);
        ctx.fillStyle = '#303030';
        ctx.fillRect(x + off + 5, y + 6, 3, 2);
      }
    }
  });
  gripBump.repeat.set(3, 3);

  _sharedPbr = { fabricBump, steelBump, gripBump };
  return _sharedPbr;
}

export const KNIFE_SKINS = [
  { id: 'batwing',     name: 'BAT-WING DAGGER' },
  { id: 'ornate',      name: 'DAMASCUS DAGGER' },
  { id: 'carrot',      name: 'TACTICAL CARROT' },
  { id: 'pencil',      name: 'NO. 2 PENCIL' },
  { id: 'bone',        name: 'BONE FANG' },
  { id: 'mini',        name: 'POCKET STUBBY' },
  { id: 'spiral',      name: 'SPIRAL DAGGER' },
  { id: 'icicle',      name: 'FROZEN ICICLE' },
  { id: 'marshmallow', name: 'MARSHMALLOW STICK' },
  { id: 'tactical',    name: 'STEALTH COMBAT' },
  { id: 'cheese',      name: 'CHEESE SLICER' }
];

function buildKnifeSkinMesh(THREE, skinId, mats) {
  const { gunMetal, darkSteel, chrome, rubber, brass } = mats;
  const g = new THREE.Group();

  if (skinId === 'ornate') {
    // Redesigned Damascus Gold-Guard Dagger (matches uploaded reference precisely!)
    // Rich engraved Damascus scroll texture + bump map for twin central fullers
    const dc = document.createElement('canvas');
    dc.width = 128; dc.height = 256;
    const dctx = dc.getContext('2d');
    dctx.fillStyle = '#5a6068';
    dctx.fillRect(0, 0, 128, 256);
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 5; col++) {
        const cx = 14 + col * 24 + (row % 2) * 10;
        const cy = 12 + row * 21;
        dctx.strokeStyle = '#9aa2ab';
        dctx.lineWidth = 2;
        dctx.beginPath(); dctx.arc(cx, cy, 8, 0, Math.PI * 1.65); dctx.stroke();
        dctx.strokeStyle = '#383d44';
        dctx.lineWidth = 1.4;
        dctx.beginPath(); dctx.arc(cx, cy, 4.5, 0.4, Math.PI * 1.9); dctx.stroke();
      }
    }
    const damTex = new THREE.CanvasTexture(dc);
    damTex.colorSpace = THREE.SRGBColorSpace;
    const damFullerMat = new THREE.MeshStandardMaterial({
      map: damTex,
      bumpMap: damTex,
      bumpScale: 0.004,
      color: 0x808892,
      roughness: 0.34,
      metalness: 0.88,
      envMapIntensity: 1.35
    });

    // Ornate antique gold-filigree texture for crossguard & brass trim
    const gc = document.createElement('canvas');
    gc.width = 128; gc.height = 64;
    const gctx = gc.getContext('2d');
    gctx.fillStyle = '#d4a644';
    gctx.fillRect(0, 0, 128, 64);
    gctx.strokeStyle = '#6c4d14';
    gctx.lineWidth = 2.2;
    for (let i = 0; i < 10; i++) {
      gctx.beginPath(); gctx.arc(8 + i * 13, 32, 9, 0, Math.PI * 2); gctx.stroke();
      gctx.beginPath(); gctx.arc(14 + i * 13, 18, 5, 0, Math.PI * 1.5); gctx.stroke();
    }
    const goldFilTex = new THREE.CanvasTexture(gc);
    goldFilTex.colorSpace = THREE.SRGBColorSpace;
    const goldFilMat = new THREE.MeshStandardMaterial({
      map: goldFilTex,
      bumpMap: goldFilTex,
      bumpScale: 0.006,
      color: 0xe3b954,
      roughness: 0.3,
      metalness: 0.9,
      envMapIntensity: 1.45
    });
    const goldSmooth = new THREE.MeshStandardMaterial({ color: 0xe8c45d, roughness: 0.22, metalness: 0.95, envMapIntensity: 1.6 });
    const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xaead9f, roughness: 0.42, metalness: 0.06, envMapIntensity: 0.85 });
    const edgeSilver = new THREE.MeshStandardMaterial({ color: 0xe4eaf0, roughness: 0.16, metalness: 0.96, envMapIntensity: 1.65 });

    // Sculpted wavy hourglass pale-ivory handle w/ flared mid finger horns & bulbous pommel!
    // (In Shape XY rotated -PI/2 around X: +Y -> -Z forward, -Y -> +Z back toward pommel)
    const hiltShape = new THREE.Shape();
    hiltShape.moveTo(-0.017, 0.02);    // collar neck left
    hiltShape.lineTo(0.017, 0.02);     // collar neck right
    hiltShape.quadraticCurveTo(0.022, -0.018, 0.038, -0.044); // flare out to sharp right horn
    hiltShape.quadraticCurveTo(0.024, -0.068, 0.023, -0.095); // pinch waist right
    hiltShape.quadraticCurveTo(0.025, -0.118, 0.036, -0.138); // swell into rounded pommel right
    hiltShape.absarc(0, -0.148, 0.036, 0.25, Math.PI - 0.25, true); // rounded pommel butt!
    hiltShape.quadraticCurveTo(-0.025, -0.118, -0.023, -0.095); // pinch waist left
    hiltShape.quadraticCurveTo(-0.024, -0.068, -0.038, -0.044); // flare out to sharp left horn
    hiltShape.quadraticCurveTo(-0.022, -0.018, -0.017, 0.02);

    // Warm gold brass tang liner sandwiched slightly wider around handle edge
    const tangGeo = new THREE.ExtrudeGeometry(hiltShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.0028,
      bevelSegments: 2
    });
    tangGeo.translate(0, 0, -0.004);
    const tang = new THREE.Mesh(tangGeo, goldFilMat);
    tang.rotation.x = -Math.PI / 2;
    tang.position.set(0, 0.002, 0.0);

    // Sculpted pale-ivory grip scales sitting neatly over the gold tang
    const hiltGeo = new THREE.ExtrudeGeometry(hiltShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.001,
      bevelSegments: 3
    });
    hiltGeo.translate(0, 0, -0.011);
    const hilt = new THREE.Mesh(hiltGeo, ivoryMat);
    hilt.rotation.x = -Math.PI / 2;
    hilt.position.set(0, 0.002, 0.0);

    // Flared ornate gold collar bolster joining grip & crossguard
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.021, 0.028, 14), goldSmooth);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.002, -0.022);

    // Exact 4 gold inlays down both faces of the handle (pin -> BIG medallion -> pin -> BIG pommel medallion)
    for (const [mz, mr, mat] of [
      [0.004, 0.0055, goldSmooth],
      [0.044, 0.012,  goldFilMat],
      [0.092, 0.0055, goldSmooth],
      [0.148, 0.0135, goldFilMat]
    ]) {
      const inlay = new THREE.Mesh(new THREE.CylinderGeometry(mr, mr, 0.0345, 16), mat);
      inlay.position.set(0, 0.002, mz);
      g.add(inlay);
    }

    // Crisp symmetric FORWARD-sweeping crescent gold-filigree crossguard w/ pointed central chevron!
    const guardShape = new THREE.Shape();
    guardShape.moveTo(0, -0.018); // rear chevron peak pointing at collar
    guardShape.quadraticCurveTo(0.045, -0.002, 0.092, 0.052); // right crescent outer sweep forward!
    guardShape.quadraticCurveTo(0.098, 0.068, 0.088, 0.072);  // sharp upturned right wing tip
    guardShape.quadraticCurveTo(0.052, 0.026, 0, 0.014);      // inner curve hugging blade base
    guardShape.quadraticCurveTo(-0.052, 0.026, -0.088, 0.072);// left inner curve
    guardShape.quadraticCurveTo(-0.098, 0.068, -0.092, 0.052);// sharp upturned left wing tip
    guardShape.quadraticCurveTo(-0.045, -0.002, 0, -0.018);
    const guardGeo = new THREE.ExtrudeGeometry(guardShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.002,
      bevelSegments: 2
    });
    guardGeo.translate(0, 0, -0.009);
    const guard = new THREE.Mesh(guardGeo, goldFilMat);
    guard.rotation.x = -Math.PI / 2;
    guard.position.set(0, 0.002, -0.036);

    // Wide gleaming double-edged silver blade tapering cleanly to a spear point
    const bShape = new THREE.Shape();
    bShape.moveTo(-0.048, 0);
    bShape.lineTo(0.048, 0);
    bShape.lineTo(0.029, 0.21);
    bShape.lineTo(0, 0.305);
    bShape.lineTo(-0.029, 0.21);
    bShape.closePath();
    const bGeo = new THREE.ExtrudeGeometry(bShape, {
      depth: 0.006,
      bevelEnabled: true,
      bevelThickness: 0.0045,
      bevelSize: 0.0025,
      bevelSegments: 2
    });
    bGeo.translate(0, 0, -0.003);
    const blade = new THREE.Mesh(bGeo, edgeSilver);
    blade.rotation.x = -Math.PI / 2;
    blade.position.set(0, 0.002, -0.046);

    // Twin recessed scrolled Damascus engraved fullers flanking the bright raised center spine!
    for (const side of [-1, 1]) {
      const fShape = new THREE.Shape();
      fShape.moveTo(side * 0.008, 0);
      fShape.lineTo(side * 0.034, 0);
      fShape.lineTo(side * 0.018, 0.215);
      fShape.lineTo(side * 0.005, 0.255);
      fShape.closePath();
      const fGeo = new THREE.ExtrudeGeometry(fShape, { depth: 0.0158, bevelEnabled: false });
      fGeo.translate(0, 0, -0.0079);
      const fuller = new THREE.Mesh(fGeo, damFullerMat);
      fuller.rotation.x = -Math.PI / 2;
      fuller.position.set(0, 0.002, -0.05);
      g.add(fuller);
    }

    // Crisp bright raised central silver ridge dividing the twin Damascus fullers
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.295, 4), edgeSilver);
    spine.rotation.x = -Math.PI / 2;
    spine.scale.set(0.65, 1.0, 1.15);
    spine.position.set(0, 0.002, -0.195);

    g.add(tang, hilt, collar, guard, blade, spine);
  } else if (skinId === 'carrot') {
    // Tapered textured orange carrot with leafy green stems!
    const cc = document.createElement('canvas');
    cc.width = 64; cc.height = 128;
    const cctx = cc.getContext('2d');
    cctx.fillStyle = '#eb7c28';
    cctx.fillRect(0, 0, 64, 128);
    cctx.strokeStyle = 'rgba(145, 62, 12, 0.45)';
    cctx.lineWidth = 2;
    for (let y = 8; y < 128; y += 10) {
      cctx.beginPath(); cctx.moveTo(4, y); cctx.lineTo(28 + (y % 18), y + 1); cctx.stroke();
    }
    const carTex = new THREE.CanvasTexture(cc);
    carTex.colorSpace = THREE.SRGBColorSpace;
    const carrotMat = new THREE.MeshStandardMaterial({ map: carTex, roughness: 0.72, metalness: 0.02 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4b752c, roughness: 0.85, metalness: 0.02 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.036, 0.44, 14), carrotMat);
    body.rotation.x = -Math.PI / 2;
    body.position.set(0, 0.005, -0.09);
    const butt = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), carrotMat);
    butt.scale.set(1, 1, 0.55);
    butt.position.set(0, 0.005, 0.13);
    g.add(body, butt);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.005, 0.11, 6), stemMat);
      stem.position.set(Math.cos(a) * 0.012, 0.005 + Math.sin(a) * 0.012, 0.18);
      stem.rotation.x = Math.PI / 2 + Math.sin(a) * 0.25;
      stem.rotation.z = Math.cos(a) * 0.25;
      g.add(stem);
    }
  } else if (skinId === 'pencil') {
    // Classic Yellow Hexagonal #2 Pencil w/ sharpened tip, graphite lead, gold ferrule & pink eraser!
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf0be26, roughness: 0.48, metalness: 0.08 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xdab07b, roughness: 0.78 });
    const leadMat = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.45, metalness: 0.35 });
    const eraserMat = new THREE.MeshStandardMaterial({ color: 0xe37c7c, roughness: 0.88 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.39, 6), yellowMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0.005, -0.045);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.068, 12), woodMat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(0, 0.005, -0.274);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0055, 0.022, 8), leadMat);
    tip.rotation.x = -Math.PI / 2;
    tip.position.set(0, 0.005, -0.308);
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.046, 12), brass);
    ferrule.rotation.x = Math.PI / 2;
    ferrule.position.set(0, 0.005, 0.165);
    const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.032, 12), eraserMat);
    eraser.rotation.x = Math.PI / 2;
    eraser.position.set(0, 0.005, 0.198);
    g.add(shaft, cone, tip, ferrule, eraser);
  } else if (skinId === 'bone') {
    // Redesigned Curved Ivory Bone Fang w/ weathered amber-to-ivory tusk, braided twine & carved C-hook wood handle!
    // 1. Weathered Bone Tusk gradient + porous lengthwise grain & bump map
    const bc = document.createElement('canvas');
    bc.width = 128; bc.height = 256;
    const bctx = bc.getContext('2d');
    const bGrad = bctx.createLinearGradient(0, 0, 0, 256);
    bGrad.addColorStop(0.0, '#7a452d');  // warm russet-brown bone root
    bGrad.addColorStop(0.28, '#965c3e');
    bGrad.addColorStop(0.38, '#b5a28c'); // calcified mottled transition
    bGrad.addColorStop(0.55, '#dcd3c0'); // aged pale ivory
    bGrad.addColorStop(1.0, '#ece6d8');  // bright worn tusk tip
    bctx.fillStyle = bGrad;
    bctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 42; i++) {
      bctx.strokeStyle = i % 2 === 0 ? 'rgba(65,42,26,0.22)' : 'rgba(255,250,235,0.2)';
      bctx.lineWidth = 1 + (i % 2);
      const sx = (i * 19) % 128;
      bctx.beginPath();
      bctx.moveTo(sx, 0);
      bctx.bezierCurveTo(sx + Math.sin(i) * 5, 85, sx - Math.cos(i) * 5, 170, sx + Math.sin(i * 2) * 3, 256);
      bctx.stroke();
    }
    const boneTex = new THREE.CanvasTexture(bc);
    boneTex.colorSpace = THREE.SRGBColorSpace;
    const boneMat = new THREE.MeshStandardMaterial({
      map: boneTex,
      bumpMap: boneTex,
      bumpScale: 0.0045,
      roughness: 0.62,
      metalness: 0.03,
      envMapIntensity: 0.75
    });

    // 2. Tribal carved dark-walnut wood texture + bump map
    const wc = document.createElement('canvas');
    wc.width = 128; wc.height = 256;
    const wctx = wc.getContext('2d');
    wctx.fillStyle = '#533522';
    wctx.fillRect(0, 0, 128, 256);
    wctx.strokeStyle = '#2c190e';
    wctx.lineWidth = 3;
    wctx.strokeRect(10, 18, 108, 220);
    // Tribal spiral & diamond motifs matching the photo's carved handle panel
    wctx.strokeStyle = '#734b31';
    wctx.lineWidth = 2.5;
    for (const cy of [62, 130, 198]) {
      wctx.beginPath();
      wctx.arc(64, cy, 24, 0, Math.PI * 1.65);
      wctx.stroke();
      wctx.beginPath();
      wctx.arc(64, cy, 13, 0.5, Math.PI * 2);
      wctx.stroke();
    }
    wctx.strokeStyle = '#382214';
    wctx.lineWidth = 2;
    wctx.beginPath(); wctx.moveTo(20, 96); wctx.lineTo(108, 96); wctx.stroke();
    wctx.beginPath(); wctx.moveTo(20, 164); wctx.lineTo(108, 164); wctx.stroke();
    const woodTex = new THREE.CanvasTexture(wc);
    woodTex.colorSpace = THREE.SRGBColorSpace;
    const woodCarvedMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      bumpMap: woodTex,
      bumpScale: 0.008,
      color: 0x624029,
      roughness: 0.78,
      metalness: 0.04
    });
    const twineMat = new THREE.MeshStandardMaterial({ color: 0x3a281a, roughness: 0.96 });

    // 3. Smooth lofted curved ivory tusk BufferGeometry (continuous organic horn bend!)
    const segU = 18;
    const segV = 14;
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= segU; i++) {
      const t = i / segU; // 0 = base at twine wrap, 1 = sharp curved tip
      // Centerline curves gracefully forward (-Z) and upward (+Y)
      const cz = -0.045 - t * 0.305;
      const cy = 0.004 + t * t * 0.056;
      const rx = 0.0255 * Math.pow(1 - t, 0.78) * (1 + Math.sin(t * Math.PI) * 0.14);
      const ry = 0.029 * Math.pow(1 - t, 0.72) * (1 + Math.sin(t * Math.PI) * 0.12);
      // Local tangent slope for clean cross-section tilt
      const slopeY = 2 * t * 0.056 / 0.305;
      const tilt = Math.atan(slopeY);
      const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
      for (let j = 0; j <= segV; j++) {
        const a = (j / segV) * Math.PI * 2;
        const lx = Math.cos(a) * rx;
        const ly = Math.sin(a) * ry;
        const wx = lx;
        const wy = cy + ly * cosT;
        const wz = cz + ly * sinT;
        positions.push(wx, wy, wz);
        uvs.push(j / segV, t);
      }
    }
    for (let i = 0; i < segU; i++) {
      for (let j = 0; j < segV; j++) {
        const a = i * (segV + 1) + j;
        const b = a + segV + 1;
        indices.push(a, b, a + 1);
        indices.push(b, b + 1, a + 1);
      }
    }
    const tuskGeo = new THREE.BufferGeometry();
    tuskGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    tuskGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    tuskGeo.setIndex(indices);
    tuskGeo.computeVertexNormals();
    const tusk = new THREE.Mesh(tuskGeo, boneMat);

    // 4. Tightly stacked braided hemp twine collar (5 twisted cord rings)
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.027 - Math.abs(i - 2) * 0.001, 0.0048, 7, 16), twineMat);
      ring.position.set(0, 0.003, -0.022 - i * 0.0082);
      g.add(ring);
    }

    // 5. Seamless single-piece curved tribal carved wood handle w/ signature open C-hook pommel!
    // Drawn in side profile XY -> rotated so X maps to Z (handle extending back +Z) and Y is vertical curve
    const hShape = new THREE.Shape();
    hShape.moveTo(0.0, 0.027);                                // top collar neck
    hShape.quadraticCurveTo(0.08, 0.029, 0.145, 0.015);       // top grip spine curve
    hShape.quadraticCurveTo(0.185, 0.008, 0.218, 0.028);      // outer upper lip before hook cutout
    hShape.quadraticCurveTo(0.24, 0.04, 0.215, 0.032);        // tiny sharp top hook beak!
    hShape.quadraticCurveTo(0.258, 0.015, 0.262, -0.018);     // outer curved C-hook back!
    hShape.quadraticCurveTo(0.252, -0.058, 0.205, -0.062);    // bottom hook belly
    hShape.quadraticCurveTo(0.155, -0.056, 0.115, -0.042);    // lower handle curve back forward
    hShape.quadraticCurveTo(0.05, -0.028, 0.0, -0.025);       // bottom collar neck
    hShape.closePath();

    // Open circular/teardrop pommel cutout inside the curved C-hook!
    const hHole = new THREE.Path();
    hHole.absellipse(0.212, -0.016, 0.026, 0.024, 0, Math.PI * 2, true, 0);
    hShape.holes.push(hHole);

    const hGeo = new THREE.ExtrudeGeometry(hShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.0065,
      bevelSize: 0.004,
      bevelSegments: 3,
      curveSegments: 14
    });
    hGeo.translate(0, 0, -0.012);
    const handle = new THREE.Mesh(hGeo, woodCarvedMat);
    // Map Shape +X -> +Z (backward to pommel), thickness along X!
    handle.rotation.y = -Math.PI / 2;
    handle.position.set(0, 0.002, -0.022);

    g.add(tusk, handle);
  } else if (skinId === 'mini') {
    // Ultra-short chunky matte-black textured pocket grip + wide shiny drop-point stubby blade!
    const polyMat = new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.78, metalness: 0.18 });
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.092, 0.128), polyMat);
    grip.position.set(0, -0.006, 0.032);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 12), chrome);
    loop.position.set(0, -0.028, 0.098);
    for (const [by, bz] of [[0.026, -0.016], [0.026, 0.072], [-0.034, -0.012]]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.036, 6), darkSteel);
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(0, by, bz);
      g.add(bolt);
    }
    const bShape = new THREE.Shape();
    bShape.moveTo(0, -0.032); bShape.lineTo(0.115, -0.032); bShape.lineTo(0.17, 0.012); bShape.lineTo(0.125, 0.048); bShape.lineTo(0, 0.044); bShape.closePath();
    const bGeo = new THREE.ExtrudeGeometry(bShape, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.002, bevelSegments: 2 });
    bGeo.translate(0, 0, -0.004);
    const blade = new THREE.Mesh(bGeo, chrome);
    blade.rotation.y = Math.PI / 2;
    blade.position.set(0, 0.002, -0.025);
    g.add(grip, loop, blade);
  } else if (skinId === 'spiral') {
    // Futuristic Black/Red twisted helical tri-blade dagger w/ flared steel pommel!
    const blackGrip = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.72, metalness: 0.2 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.35, metalness: 0.25 });
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.175, 10), blackGrip);
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0, 0, 0.055);
    const redRingMid = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.018, 10), redMat);
    redRingMid.rotation.x = Math.PI / 2;
    redRingMid.position.set(0, 0, 0.055);
    const guardCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.026, 0.036, 8), blackGrip);
    guardCollar.rotation.x = Math.PI / 2;
    guardCollar.position.set(0, 0, -0.038);
    const redLipF = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.004, 6, 12), redMat);
    redLipF.position.set(0, 0, -0.052);
    const redLipR = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.004, 6, 12), redMat);
    redLipR.position.set(0, 0, 0.138);
    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.042, 12), gunMetal);
    pommel.rotation.x = Math.PI / 2;
    pommel.position.set(0, 0, 0.165);
    g.add(grip, redRingMid, guardCollar, redLipF, redLipR, pommel);
    // Twisted helical 3-fin steel blade!
    for (let fin = 0; fin < 3; fin++) {
      const baseA = (fin / 3) * Math.PI * 2;
      for (let s = 0; s < 10; s++) {
        const t = s / 10;
        const a = baseA + t * Math.PI * 1.65;
        const r = 0.015 * (1 - t * 0.72);
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.018 * (1 - t * 0.6), 0.034), chrome);
        seg.position.set(Math.cos(a) * r, Math.sin(a) * r, -0.072 - t * 0.25);
        seg.rotation.z = a;
        g.add(seg);
      }
    }
    const coreTip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.06, 6), chrome);
    coreTip.rotation.x = -Math.PI / 2;
    coreTip.position.set(0, 0, -0.34);
    g.add(coreTip);
  } else if (skinId === 'icicle') {
    // Translucent jagged pale-cyan frozen icicle crystal spike!
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0xaee6ff,
      roughness: 0.12,
      metalness: 0.05,
      transmission: 0.55,
      transparent: true,
      opacity: 0.88,
      emissive: 0x3b8fb8,
      emissiveIntensity: 0.25,
      clearcoat: 1.0
    });
    const segs = [
      [0.025, 0.028, 0.12, 0.09],
      [0.021, 0.025, 0.12, -0.03],
      [0.016, 0.021, 0.11, -0.145],
      [0.011, 0.016, 0.1, -0.25]
    ];
    for (const [rt, rb, h, z] of segs) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 7), iceMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, 0.004, z);
      g.add(m);
    }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.11, 6), iceMat);
    tip.rotation.x = -Math.PI / 2;
    tip.position.set(0, 0.004, -0.355);
    g.add(tip);
  } else if (skinId === 'marshmallow') {
    // Forked wooden twig skewering 2 toasted white marshmallows!
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x45352b, roughness: 0.94 });
    const mallowMat = new THREE.MeshStandardMaterial({ color: 0xf4eee4, roughness: 0.82 });
    const toastMat = new THREE.MeshStandardMaterial({ color: 0xb87a38, roughness: 0.85 });
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.013, 0.36, 8), barkMat);
    stick.rotation.x = Math.PI / 2;
    stick.position.set(0, 0.002, -0.02);
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.085, 6), barkMat);
    branch.position.set(0.022, 0.022, -0.05);
    branch.rotation.x = 0.85;
    branch.rotation.z = -0.4;
    const m1 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.055, 14), mallowMat);
    m1.rotation.x = Math.PI / 2;
    m1.position.set(0, 0.002, -0.22);
    const m1Toast = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.018, 14), toastMat);
    m1Toast.rotation.x = Math.PI / 2;
    m1Toast.position.set(0, 0.002, -0.195);
    const m2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.055, 14), mallowMat);
    m2.rotation.x = Math.PI / 2;
    m2.position.set(0, 0.002, -0.28);
    g.add(stick, branch, m1, m1Toast, m2);
  } else if (skinId === 'tactical') {
    // Stealth All-Black Serrated Combat Knife w/ cutaway slot, finger choil & silver hex screws!
    const matteBlk = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.62, metalness: 0.32 });
    const edgeSteel = new THREE.MeshStandardMaterial({ color: 0xc2cbd4, roughness: 0.25, metalness: 0.92 });
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.056, 0.165), matteBlk);
    grip.position.set(0, 0, 0.05);
    for (const sz of [0.005, 0.105]) {
      const scr = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.032, 8), chrome);
      scr.rotation.z = Math.PI / 2;
      scr.position.set(0, 0.002, sz);
      g.add(scr);
    }
    const pommel = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.036, 4), darkSteel);
    pommel.rotation.x = Math.PI / 2;
    pommel.position.set(0, 0, 0.145);
    const bShape = new THREE.Shape();
    bShape.moveTo(0, -0.024); bShape.lineTo(0.075, -0.032); bShape.lineTo(0.11, -0.01); bShape.lineTo(0.155, -0.028); bShape.lineTo(0.245, 0.005); bShape.lineTo(0.195, 0.045); bShape.lineTo(0, 0.032); bShape.closePath();
    const slot = new THREE.Path();
    slot.moveTo(0.03, -0.006); slot.lineTo(0.11, -0.006); slot.lineTo(0.11, 0.006); slot.lineTo(0.03, 0.006); slot.closePath();
    bShape.holes.push(slot);
    const bGeo = new THREE.ExtrudeGeometry(bShape, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 1 });
    bGeo.translate(0, 0, -0.004);
    const blade = new THREE.Mesh(bGeo, matteBlk);
    blade.rotation.y = Math.PI / 2;
    blade.position.set(0, 0.002, -0.03);
    const edgeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.13), edgeSteel);
    edgeStrip.position.set(0, 0.038, -0.17);
    edgeStrip.rotation.x = 0.08;
    const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.004, 6, 12), darkSteel);
    eyeRing.rotation.y = Math.PI / 2;
    eyeRing.position.set(0, -0.036, -0.042);
    g.add(grip, pommel, blade, edgeStrip, eyeRing);
  } else if (skinId === 'cheese') {
    // Classic Grey-Handled Brushed-Steel Cheese Slicer w/ horizontal slicing slot!
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.68, metalness: 0.12 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.19, 10), handleMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0, 0.06);
    const holeRing = new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.004, 6, 12), handleMat);
    holeRing.position.set(0, 0, 0.16);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.008, 0.06), chrome);
    neck.position.set(0, 0.002, -0.058);
    // Flat steel cheese scoop paddle with wide horizontal slot cutout
    const pShape = new THREE.Shape();
    pShape.moveTo(-0.022, 0); pShape.lineTo(0.022, 0); pShape.lineTo(0.072, 0.048); pShape.lineTo(0.074, 0.16); pShape.quadraticCurveTo(0, 0.21, -0.074, 0.16); pShape.lineTo(-0.072, 0.048); pShape.closePath();
    const sHole = new THREE.Path();
    sHole.moveTo(-0.05, 0.06); sHole.lineTo(0.05, 0.06); sHole.lineTo(0.05, 0.075); sHole.lineTo(-0.05, 0.075); sHole.closePath();
    pShape.holes.push(sHole);
    const pGeo = new THREE.ExtrudeGeometry(pShape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
    const paddle = new THREE.Mesh(pGeo, chrome);
    paddle.rotation.x = -Math.PI / 2;
    paddle.position.set(0, 0.004, -0.08);
    g.add(handle, holeRing, neck, paddle);
  }
  return g;
}

export function buildWeaponProp(THREE, weaponId) {
  const g = new THREE.Group();
  const { steelBump, gripBump } = getSharedPbrTextures(THREE);
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x2b3138, roughness: 0.34, metalness: 0.86, bumpMap: steelBump, bumpScale: 0.004, envMapIntensity: 1.42 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x171b20, roughness: 0.38, metalness: 0.88, bumpMap: steelBump, bumpScale: 0.003, envMapIntensity: 1.35 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.7, metalness: 0.14, bumpMap: gripBump, bumpScale: 0.005, envMapIntensity: 0.82 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x864c20, roughness: 0.62, metalness: 0.04 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x5c3112, roughness: 0.72, metalness: 0.04 });
  const awpGreen = new THREE.MeshStandardMaterial({ color: 0x3f5e3b, roughness: 0.56, metalness: 0.1, bumpMap: gripBump, bumpScale: 0.004 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdce4ec, roughness: 0.18, metalness: 0.96, bumpMap: steelBump, bumpScale: 0.002, envMapIntensity: 1.6 });
  const sightDot = new THREE.MeshBasicMaterial({ color: 0xe6ffee });
  const lens = new THREE.MeshPhysicalMaterial({ color: 0x2a6da8, roughness: 0.05, metalness: 0.25, clearcoat: 1.0, envMapIntensity: 1.75 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.92, metalness: 0.02, bumpMap: gripBump, bumpScale: 0.006 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.28, metalness: 0.92, bumpMap: steelBump, bumpScale: 0.0025, envMapIntensity: 1.45 });

  const parts = { mag: null, bolt: null, slide: null, breakHinge: null, shells: null, lever: null, baseMagY: 0, baseBoltZ: 0, baseSlideZ: 0 };

  if (weaponId === 'awp') {
    // Sleek Tactical All-Black Bolt-Action Sniper (SR-84 style with gold scope ring & yellow chassis decal!)
    const blackPoly = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.62, metalness: 0.2 });
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x242830, roughness: 0.52, metalness: 0.35 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf0c428, roughness: 0.28, metalness: 0.85 });

    // Procedural "THE FINALS ▲" yellow chassis stencil
    const dc = document.createElement('canvas');
    dc.width = 256; dc.height = 64;
    const dctx = dc.getContext('2d');
    dctx.fillStyle = '#1b1e23';
    dctx.fillRect(0, 0, 256, 64);
    dctx.fillStyle = '#f5d01b';
    dctx.font = 'bold 28px Arial, sans-serif';
    dctx.textAlign = 'center';
    dctx.textBaseline = 'middle';
    dctx.fillText('THE FINALS ▲', 128, 34);
    const decalTex = new THREE.CanvasTexture(dc);
    decalTex.colorSpace = THREE.SRGBColorSpace;
    const decalSideMat = new THREE.MeshStandardMaterial({ map: decalTex, roughness: 0.62, metalness: 0.2 });

    // Buttpad, contoured stock & elevated adjustable cheek riser with cutout posts!
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.145, 0.03), rubber);
    buttPad.position.set(0, -0.025, 0.45);
    const stockRear = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.102, 0.3), blackPoly);
    stockRear.position.set(0, -0.032, 0.3);
    stockRear.rotation.x = -0.08;
    // Elevated cheek rest with twin support posts
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.026, 0.18), blackPoly);
    cheek.position.set(0, 0.048, 0.26);
    const postF = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.036, 0.022), darkSteel);
    postF.position.set(0, 0.026, 0.19);
    const postR = postF.clone();
    postR.position.z = 0.33;

    // Angled pistol grip & trigger guard
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.115, 0.062), blackPoly);
    grip.position.set(0, -0.068, 0.13);
    grip.rotation.x = 0.36;
    const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.036, 0.068), darkSteel);
    tGuard.position.set(0, -0.056, 0.05);

    // Tapered sleek chassis & yellow side decals
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.076, 0.56), blackPoly);
    chassis.position.set(0, -0.004, -0.08);
    const decalL = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.056), decalSideMat);
    decalL.rotation.y = -Math.PI / 2;
    decalL.position.set(-0.036, 0.002, -0.05);
    const decalR = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.056), decalSideMat);
    decalR.rotation.y = Math.PI / 2;
    decalR.position.set(0.036, 0.002, -0.05);

    // Sling swivel studs under stock & forend
    const studR = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.018, 8), darkSteel);
    studR.position.set(0, -0.092, 0.37);
    const studF = studR.clone();
    studF.position.set(0, -0.05, -0.32);

    // Steel cylindrical receiver + animated chrome bolt handle
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.06, 0.28), slateMat);
    receiver.position.set(0, 0.044, -0.04);
    const bolt = new THREE.Group();
    const boltRod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), chrome);
    boltRod.rotation.x = Math.PI / 2;
    const boltArm = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.013, 0.013), darkSteel);
    boltArm.position.set(0.036, -0.004, 0.025);
    boltArm.rotation.z = -0.38;
    const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), rubber);
    boltKnob.position.set(0.064, -0.02, 0.025);
    bolt.add(boltRod, boltArm, boltKnob);
    bolt.position.set(0.01, 0.045, 0.035);
    parts.bolt = bolt;
    parts.baseBoltZ = 0.035;

    // Extra-long free-floating dark steel barrel + collar ring
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.72, 12), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.032, -0.58);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.038, 12), slateMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.032, -0.44);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.016, 8), rubber);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.032, -0.945);

    // Long forward scout Picatinny rail + dual scope rings + matte-black scope with iconic GOLD front bezel ring!
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.014, 0.34), darkSteel);
    rail.position.set(0, 0.076, -0.18);
    const ring1 = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.026), slateMat);
    ring1.position.set(0, 0.1, -0.11);
    const ring2 = ring1.clone();
    ring2.position.z = -0.25;
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.36, 14), blackPoly);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.118, -0.18);
    const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.09, 14), darkSteel);
    eyepiece.rotation.x = Math.PI / 2;
    eyepiece.position.set(0, 0.118, 0.01);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.024, 0.11, 14), blackPoly);
    bell.rotation.x = Math.PI / 2;
    bell.position.set(0, 0.118, -0.35);
    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.004, 8, 20), goldMat);
    goldRing.position.set(0, 0.118, -0.4);
    const lensMesh = new THREE.Mesh(new THREE.CircleGeometry(0.031, 12), lens);
    lensMesh.position.set(0, 0.118, -0.406);
    lensMesh.rotation.y = Math.PI;
    const turretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.022, 8), darkSteel);
    turretTop.position.set(0, 0.148, -0.18);
    const turretSide = turretTop.clone();
    turretSide.rotation.z = Math.PI / 2;
    turretSide.position.set(0.03, 0.118, -0.18);

    // Flush Detachable Box Magazine
    const mag = new THREE.Group();
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.088, 0.088), darkSteel);
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.094), rubber);
    magBase.position.y = -0.048;
    mag.add(magBody, magBase);
    mag.position.set(0, -0.055, -0.06);
    parts.mag = mag;
    parts.baseMagY = -0.055;

    g.add(buttPad, stockRear, cheek, postF, postR, grip, tGuard, chassis, decalL, decalR, studR, studF, receiver, bolt, barrel, collar, bore, rail, ring1, ring2, scopeTube, eyepiece, bell, goldRing, lensMesh, turretTop, turretSide, mag);
  } else if (weaponId === 'deagle') {
    // Sleek Brushed-Gold & Matte-Black Desert Eagle ("THE FINALS ▲" edition, matches uploaded reference!)
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b94c, roughness: 0.24, metalness: 0.94, envMapIntensity: 1.5 });
    const goldPin = new THREE.MeshStandardMaterial({ color: 0xd9a838, roughness: 0.28, metalness: 0.9 });
    const matteFrame = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.68, metalness: 0.25 });
    const darkGrip = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.85, metalness: 0.08 });

    // Procedural gold slide decal with crisp black "THE FINALS ▲"
    const sc = document.createElement('canvas');
    sc.width = 256; sc.height = 64;
    const sctx = sc.getContext('2d');
    sctx.fillStyle = '#e6b94c';
    sctx.fillRect(0, 0, 256, 64);
    sctx.fillStyle = '#181a1d';
    sctx.font = 'bold 28px Arial, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('THE FINALS ▲', 128, 34);
    const slideTex = new THREE.CanvasTexture(sc);
    slideTex.colorSpace = THREE.SRGBColorSpace;
    const slideSideMat = new THREE.MeshStandardMaterial({ map: slideTex, roughness: 0.25, metalness: 0.88, envMapIntensity: 1.4 });

    // Matte-black lower frame, beavertail, rail, trigger guard & grip panels with gold pins
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.038, 0.255), matteFrame);
    frame.position.set(0, -0.006, -0.035);
    const beaver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.022, 0.075), matteFrame);
    beaver.position.set(0, -0.01, 0.11);
    beaver.rotation.x = 0.25;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.115), darkSteel);
    rail.position.set(0, -0.028, -0.105);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.148, 0.074), matteFrame);
    grip.position.set(0, -0.078, 0.065);
    grip.rotation.x = 0.24;
    const gripPanelL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.118, 0.06), darkGrip);
    gripPanelL.position.set(-0.028, -0.078, 0.065);
    gripPanelL.rotation.x = 0.24;
    const gripPanelR = gripPanelL.clone();
    gripPanelR.position.x = 0.028;
    // Gold grip screws & takedown pin
    const gScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.068, 8), goldPin);
    gScrew.rotation.z = Math.PI / 2;
    gScrew.position.set(0, -0.108, 0.072);
    const tdPin = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.065, 8), goldPin);
    tdPin.rotation.z = Math.PI / 2;
    tdPin.position.set(0, -0.008, -0.038);
    const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.036, 0.068), matteFrame);
    tGuard.position.set(0, -0.04, -0.005);
    const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.036, 0.022), darkSteel);
    hammer.position.set(0, 0.032, 0.102);
    hammer.rotation.x = 0.45;

    // Animated Brushed-GOLD Slide + black "THE FINALS ▲" lettering + exposed dark steel barrel + rear safety!
    const slide = new THREE.Group();
    const frontSlide = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.068, 0.155), goldMat);
    frontSlide.position.set(0, 0, -0.068);
    const decalL = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.042), slideSideMat);
    decalL.rotation.y = -Math.PI / 2;
    decalL.position.set(-0.0338, 0.002, -0.068);
    const decalR = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.042), slideSideMat);
    decalR.rotation.y = Math.PI / 2;
    decalR.position.set(0.0338, 0.002, -0.068);

    // Dark steel exposed ejection port / barrel top
    const portBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.062, 0.055), darkSteel);
    portBarrel.position.set(0, -0.002, 0.032);

    const rearSlide = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.07, 0.095), goldMat);
    rearSlide.position.set(0, 0.0, 0.102);
    const safety = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.016, 0.038), matteFrame);
    safety.position.set(0, 0.012, 0.118);
    safety.rotation.x = 0.25;

    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.018, 0.024), matteFrame);
    rearSight.position.set(0, 0.044, 0.125);
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.022), matteFrame);
    frontSight.position.set(0, 0.044, -0.13);
    const dotF = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.007, 0.005), sightDot);
    dotF.position.set(0, 0.045, -0.118);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 10), rubber);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.004, -0.148);
    // Fine rear slide serrations
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.069, 0.054, 0.006), gunMetal);
      s.position.set(0, 0.0, 0.064 + i * 0.011);
      slide.add(s);
    }
    slide.add(frontSlide, decalL, decalR, portBarrel, rearSlide, safety, rearSight, frontSight, dotF, muzzle);
    slide.position.set(0, 0.042, -0.055);
    parts.slide = slide;
    parts.baseSlideZ = -0.055;

    // Detachable Magazine with brushed-GOLD baseplate!
    const mag = new THREE.Group();
    const magTube = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.122, 0.056), darkSteel);
    const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.016, 0.072), goldMat);
    magPlate.position.y = -0.065;
    mag.add(magTube, magPlate);
    mag.position.set(0, -0.095, 0.072);
    mag.rotation.x = 0.24;
    parts.mag = mag;
    parts.baseMagY = -0.095;

    g.add(frame, beaver, rail, grip, gripPanelL, gripPanelR, gScrew, tdPin, tGuard, hammer, slide, mag);
  } else if (weaponId === 'm11') {
    // Matte-Black Suppressed MAC-11 / M11 SMG ("THE FINALS ▲" edition, matches uploaded reference!)
    const matteBody = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.66, metalness: 0.28, envMapIntensity: 0.9 });
    const upperMat = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.52, metalness: 0.45, envMapIntensity: 1.05 });
    const canMat = new THREE.MeshStandardMaterial({ color: 0x191c20, roughness: 0.44, metalness: 0.65, envMapIntensity: 1.2 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.88, metalness: 0.08 });

    // Procedural "THE FINALS ▲" yellow side stencil on matte-black lower receiver
    const mc = document.createElement('canvas');
    mc.width = 256; mc.height = 64;
    const mctx = mc.getContext('2d');
    mctx.fillStyle = '#1b1e23';
    mctx.fillRect(0, 0, 256, 64);
    mctx.fillStyle = '#f5d01b';
    mctx.font = 'bold 28px Arial, sans-serif';
    mctx.textAlign = 'center';
    mctx.textBaseline = 'middle';
    mctx.fillText('THE FINALS ▲', 128, 34);
    const mDecalTex = new THREE.CanvasTexture(mc);
    mDecalTex.colorSpace = THREE.SRGBColorSpace;
    const mDecalMat = new THREE.MeshStandardMaterial({ map: mDecalTex, roughness: 0.62, metalness: 0.25 });

    // Boxy stamped-steel upper & lower receiver with horizontal ribbed seam
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044, 0.275), upperMat);
    upper.position.set(0, 0.03, -0.02);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.052, 0.28), matteBody);
    lower.position.set(0, -0.012, -0.02);
    const seamL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, 0.245), darkSteel);
    seamL.position.set(-0.0295, 0.012, -0.025);
    const seamR = seamL.clone();
    seamR.position.x = 0.0295;
    const ribL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.006, 0.2), gunMetal);
    ribL.position.set(-0.0295, 0.028, -0.028);
    const ribR = ribL.clone();
    ribR.position.x = 0.0295;

    // Yellow "THE FINALS ▲" stencil decals on rear lower receiver sides
    const decalL = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.03), mDecalMat);
    decalL.rotation.y = -Math.PI / 2;
    decalL.position.set(-0.0298, -0.016, 0.032);
    const decalR = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.03), mDecalMat);
    decalR.rotation.y = Math.PI / 2;
    decalR.position.set(0.0298, -0.016, 0.032);

    // Front triangle sight & rear peep sight plate + top selector/bolt recess
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.02, 0.024), darkSteel);
    frontSight.position.set(0, 0.059, -0.14);
    frontSight.rotation.x = 0.22;
    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.022, 0.012), darkSteel);
    rearSight.position.set(0, 0.058, 0.105);

    // Animated top charging knob (bolt handle)
    const bolt = new THREE.Group();
    const chStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 8), darkSteel);
    chStem.position.set(0, 0.056, -0.075);
    const chKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 10), gunMetal);
    chKnob.position.set(0, 0.066, -0.075);
    bolt.add(chStem, chKnob);
    parts.bolt = bolt;
    parts.baseBoltZ = 0;

    // Two-stage thick matte-black suppressor (silencer)
    const barrelCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.026, 12), darkSteel);
    barrelCollar.rotation.x = Math.PI / 2;
    barrelCollar.position.set(0, 0.02, -0.168);
    const canRear = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.125, 16), canMat);
    canRear.rotation.x = Math.PI / 2;
    canRear.position.set(0, 0.02, -0.238);
    const canFront = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.165, 16), canMat);
    canFront.rotation.x = Math.PI / 2;
    canFront.position.set(0, 0.02, -0.38);
    const canStep = new THREE.Mesh(new THREE.CylinderGeometry(0.0265, 0.031, 0.012, 16), darkSteel);
    canStep.rotation.x = Math.PI / 2;
    canStep.position.set(0, 0.02, -0.3);
    const canBore = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.016, 10), rubber);
    canBore.rotation.x = Math.PI / 2;
    canBore.position.set(0, 0.02, -0.462);

    // Hanging tactical front lanyard / wrist strap loop
    const strapClasp = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.026, 0.016), darkSteel);
    strapClasp.position.set(0, -0.044, -0.14);
    const strapLeft = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.095, 0.01), strapMat);
    strapLeft.position.set(-0.004, -0.095, -0.142);
    strapLeft.rotation.x = 0.06;
    const strapRight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.095, 0.01), strapMat);
    strapRight.position.set(0.004, -0.095, -0.155);
    strapRight.rotation.x = -0.06;
    const strapLoop = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0045, 6, 14, Math.PI), strapMat);
    strapLoop.rotation.y = Math.PI / 2;
    strapLoop.rotation.z = Math.PI;
    strapLoop.position.set(0, -0.14, -0.148);
    const strapRing = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0025, 6, 12), gunMetal);
    strapRing.rotation.y = Math.PI / 2;
    strapRing.position.set(0, -0.036, -0.146);

    // Rounded stamped trigger guard + trigger
    const tgBottom = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.008, 0.072), darkSteel);
    tgBottom.position.set(0, -0.07, -0.048);
    const tgFront = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.036, 0.008), darkSteel);
    tgFront.position.set(0, -0.054, -0.082);
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.026, 0.008), gunMetal);
    trigger.position.set(0, -0.048, -0.042);
    trigger.rotation.x = 0.25;

    // Straight vertical pistol grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.132, 0.066), matteBody);
    grip.position.set(0, -0.096, 0.028);
    grip.rotation.x = 0.04;

    // Detachable long extended straight stick magazine
    const mag = new THREE.Group();
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.21, 0.046), darkSteel);
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.014, 0.052), rubber);
    magBase.position.y = -0.106;
    mag.add(magBody, magBase);
    mag.position.set(0, -0.165, 0.024);
    parts.mag = mag;
    parts.baseMagY = -0.165;

    // Collapsible wire folding stock with curved L-shaped shoulder hook
    const stockMount = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.024, 0.028), darkSteel);
    stockMount.position.set(0, -0.024, 0.13);
    const wireL = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.22, 8), darkSteel);
    wireL.rotation.x = Math.PI / 2;
    wireL.position.set(-0.018, -0.024, 0.24);
    const wireR = wireL.clone();
    wireR.position.x = 0.018;
    const buttBracket = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.034, 0.03), matteBody);
    buttBracket.position.set(0, -0.028, 0.345);
    const buttArm = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.012, 0.09), darkSteel);
    buttArm.position.set(0, -0.048, 0.382);
    buttArm.rotation.x = 0.32;
    const buttHook = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.096, 0.012), darkSteel);
    buttHook.position.set(0, -0.018, 0.425);
    buttHook.rotation.x = -0.22;

    g.add(
      upper, lower, seamL, seamR, ribL, ribR, decalL, decalR,
      frontSight, rearSight, bolt,
      barrelCollar, canRear, canFront, canStep, canBore,
      strapClasp, strapLeft, strapRight, strapLoop, strapRing,
      tgBottom, tgFront, trigger, grip, mag,
      stockMount, wireL, wireR, buttBracket, buttArm, buttHook
    );
  } else if (weaponId === 'shotgun') {
    // Sawed-Off Matte-Black Double-Barrel Shotgun ("THE FINALS ▲" edition, matches uploaded reference!)
    const matteSteel = new THREE.MeshStandardMaterial({ color: 0x1d2025, roughness: 0.48, metalness: 0.72, envMapIntensity: 1.15 });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x1f2329, roughness: 0.36, metalness: 0.84, envMapIntensity: 1.3 });
    const bodyPoly = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.72, metalness: 0.16, envMapIntensity: 0.75 });
    const shellRed = new THREE.MeshStandardMaterial({ color: 0xb82424, roughness: 0.48, metalness: 0.1 });

    // Procedural "THE FINALS ▲" yellow receiver stencil
    const sc = document.createElement('canvas');
    sc.width = 256; sc.height = 64;
    const sctx = sc.getContext('2d');
    sctx.fillStyle = '#181b20';
    sctx.fillRect(0, 0, 256, 64);
    sctx.fillStyle = '#f5d01b';
    sctx.font = 'bold 28px Arial, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('THE FINALS ▲', 128, 34);
    const sDecalTex = new THREE.CanvasTexture(sc);
    sDecalTex.colorSpace = THREE.SRGBColorSpace;
    const sDecalMat = new THREE.MeshStandardMaterial({ map: sDecalTex, roughness: 0.65, metalness: 0.18 });

    // Stationary curved matte-black receiver frame + breech face + yellow decals
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.062, 0.135), bodyPoly);
    receiver.position.set(0, 0.002, 0.015);
    const breechTop = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.11, 12), matteSteel);
    breechTop.rotation.x = Math.PI / 2;
    breechTop.position.set(0, 0.024, 0.03);
    const decalL = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.032), sDecalMat);
    decalL.rotation.y = -Math.PI / 2;
    decalL.position.set(-0.0348, -0.004, -0.005);
    const decalR = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.032), sDecalMat);
    decalR.rotation.y = Math.PI / 2;
    decalR.position.set(0.0348, -0.004, -0.005);

    // Top break-action opening thumb lever + rear tang safety
    const lever = new THREE.Group();
    const leverStem = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.055), darkSteel);
    leverStem.position.set(0, 0.01, 0.025);
    leverStem.rotation.x = -0.18;
    const leverTab = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), darkSteel);
    leverTab.scale.set(0.95, 0.65, 1.35);
    leverTab.position.set(0, 0.016, 0.055);
    lever.add(leverStem, leverTab);
    lever.position.set(0, 0.044, 0.018);
    parts.lever = lever;

    const tangSafety = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.009, 0.032), gunMetal);
    tangSafety.position.set(0, 0.022, 0.112);
    tangSafety.rotation.x = 0.42;

    // Oval trigger guard + TWIN curved triggers!
    const tgBottom = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0048, 8, 18, Math.PI), darkSteel);
    tgBottom.rotation.y = Math.PI / 2;
    tgBottom.rotation.z = Math.PI;
    tgBottom.scale.set(1.25, 0.72, 1);
    tgBottom.position.set(0, -0.032, 0.052);
    const trig1 = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.028, 0.008), gunMetal);
    trig1.position.set(0, -0.036, 0.032);
    trig1.rotation.x = 0.25;
    const trig2 = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.028, 0.008), gunMetal);
    trig2.position.set(0, -0.036, 0.058);
    trig2.rotation.x = 0.28;

    // Sweeping curved sawed-off pistol grip (no stock)
    const gripTop = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.052, 0.115), bodyPoly);
    gripTop.position.set(0, -0.016, 0.125);
    gripTop.rotation.x = 0.36;
    const gripMid = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.052, 0.095), bodyPoly);
    gripMid.position.set(0, -0.052, 0.2);
    gripMid.rotation.x = 0.78;
    const gripEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.095, 12), bodyPoly);
    gripEnd.rotation.x = 0.38;
    gripEnd.position.set(0, -0.105, 0.245);
    const gripCap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), bodyPoly);
    gripCap.scale.set(0.84, 0.7, 1.0);
    gripCap.position.set(0, -0.145, 0.262);

    // Hinged break-action barrel assembly (pivots downward during reload!)
    const breakHinge = new THREE.Group();
    breakHinge.position.set(0, -0.015, -0.05); // hinge pin under breech

    // Side-by-side twin cylindrical steel barrels
    const bLen = 0.44;
    const bLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, bLen, 16), barrelMat);
    bLeft.rotation.x = Math.PI / 2;
    bLeft.position.set(-0.021, 0.045, -bLen / 2 + 0.015);
    const bRight = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, bLen, 16), barrelMat);
    bRight.rotation.x = Math.PI / 2;
    bRight.position.set(0.021, 0.045, -bLen / 2 + 0.015);
    const centerRib = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, bLen - 0.01), darkSteel);
    centerRib.position.set(0, 0.06, -bLen / 2 + 0.015);
    const boreL = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 12), rubber);
    boreL.rotation.x = Math.PI / 2;
    boreL.position.set(-0.021, 0.045, -bLen + 0.012);
    const boreR = boreL.clone();
    boreR.position.x = 0.021;
    const beadSight = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), brass);
    beadSight.position.set(0, 0.071, -bLen + 0.032);

    // Tapered matte-black wedge forend running flush under the barrels
    const forendRear = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.04, 0.16), bodyPoly);
    forendRear.position.set(0, 0.012, -0.06);
    const forendMid = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.028, 0.15), bodyPoly);
    forendMid.position.set(0, 0.016, -0.195);
    forendMid.rotation.x = 0.08;
    const forendTip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.13, 6), bodyPoly);
    forendTip.rotation.x = -Math.PI / 2;
    forendTip.scale.set(1.0, 1.0, 0.52);
    forendTip.position.set(0, 0.024, -0.32);

    // Twin 12-gauge shells visible inside chambers when broken open!
    const shells = new THREE.Group();
    const sLBody = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.065, 10), shellRed);
    sLBody.rotation.x = Math.PI / 2;
    const sLBrass = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.018, 10), brass);
    sLBrass.rotation.x = Math.PI / 2;
    sLBrass.position.z = 0.032;
    const shellL = new THREE.Group();
    shellL.add(sLBody, sLBrass);
    shellL.position.set(-0.021, 0.045, 0.0);
    const shellR = shellL.clone();
    shellR.position.x = 0.021;
    shells.add(shellL, shellR);
    shells.visible = false;
    parts.shells = shells;

    breakHinge.add(bLeft, bRight, centerRib, boreL, boreR, beadSight, forendRear, forendMid, forendTip, shells);
    parts.breakHinge = breakHinge;

    g.add(
      receiver, breechTop, decalL, decalR,
      lever, tangSafety,
      tgBottom, trig1, trig2,
      gripTop, gripMid, gripEnd, gripCap,
      breakHinge
    );
  } else if (weaponId === 'sa1216') {
    // SA1216 (SRM M1216) Auto Shotgun — Brushed Gold & Matte-Black ("THE FINALS ▲" edition, matches uploaded reference!)
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9b355, roughness: 0.27, metalness: 0.88, envMapIntensity: 1.48 });
    const goldRailMat = new THREE.MeshStandardMaterial({ color: 0xcba142, roughness: 0.33, metalness: 0.84, envMapIntensity: 1.35 });
    const bodyPoly = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.72, metalness: 0.14, envMapIntensity: 0.78 });
    const drumCollarMat = new THREE.MeshStandardMaterial({ color: 0x262a31, roughness: 0.42, metalness: 0.72, envMapIntensity: 1.15 });
    const tubeMat = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.48, metalness: 0.45, envMapIntensity: 0.95 });
    const sightBlack = new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.56, metalness: 0.55 });

    // Procedural gold receiver side emblem ("▲" / A-triangle logo)
    const ec = document.createElement('canvas');
    ec.width = 128; ec.height = 64;
    const ectx = ec.getContext('2d');
    ectx.fillStyle = '#d9b355';
    ectx.fillRect(0, 0, 128, 64);
    ectx.fillStyle = '#181a1e';
    ectx.beginPath();
    ectx.moveTo(64, 12); ectx.lineTo(94, 52); ectx.lineTo(82, 52);
    ectx.lineTo(64, 28); ectx.lineTo(46, 52); ectx.lineTo(34, 52);
    ectx.closePath(); ectx.fill();
    ectx.beginPath();
    ectx.moveTo(64, 34); ectx.lineTo(75, 52); ectx.lineTo(53, 52);
    ectx.closePath(); ectx.fill();
    const emblemTex = new THREE.CanvasTexture(ec);
    emblemTex.colorSpace = THREE.SRGBColorSpace;
    const emblemMat = new THREE.MeshStandardMaterial({ map: emblemTex, roughness: 0.3, metalness: 0.8 });

    // Long gold cylindrical barrel + stepped gold muzzle cap/choke + dark bore
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0165, 0.56, 14), goldMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.036, -0.35);
    const muzzleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.038, 14), goldMat);
    muzzleCap.rotation.x = Math.PI / 2;
    muzzleCap.position.set(0, 0.036, -0.635);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.016, 10), rubber);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.036, -0.65);

    // Gold forward barrel bracket / gas block holding the front sight & tube clamp
    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.056, 0.045), goldMat);
    gasBlock.position.set(0, 0.022, -0.455);
    const gasStrutL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.048, 0.048), goldRailMat);
    gasStrutL.position.set(-0.024, 0.006, -0.44);
    gasStrutL.rotation.x = 0.42;
    const gasStrutR = gasStrutL.clone();
    gasStrutR.position.x = 0.024;
    const frontSightBase = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.016, 0.034), sightBlack);
    frontSightBase.position.set(0, 0.056, -0.455);
    const frontSightEarL = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.026, 0.014), sightBlack);
    frontSightEarL.position.set(-0.01, 0.072, -0.458);
    const frontSightEarR = frontSightEarL.clone();
    frontSightEarR.position.x = 0.01;
    const frontSightPost = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.02, 0.005), sightBlack);
    frontSightPost.position.set(0, 0.068, -0.458);

    // Gold upper receiver + recessed black ejection slot + chevron emblems
    const upperRec = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.054, 0.27), goldMat);
    upperRec.position.set(0, 0.034, -0.02);
    const upperBevel = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.016, 0.28), goldRailMat);
    upperBevel.position.set(0, 0.061, -0.025);
    const ejectSlotR = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 0.115), sightBlack);
    ejectSlotR.position.set(0.0245, 0.036, -0.02);
    const ejectSlotL = ejectSlotR.clone();
    ejectSlotL.position.x = -0.0245;
    const emblemR = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.028), emblemMat);
    emblemR.rotation.y = Math.PI / 2;
    emblemR.position.set(0.0266, 0.033, 0.075);
    const emblemL = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.028), emblemMat);
    emblemL.rotation.y = -Math.PI / 2;
    emblemL.position.set(-0.0266, 0.033, 0.075);

    // Gold charging handle knob (reciprocates on fire/reload!)
    const bolt = new THREE.Group();
    const chStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.03, 8), goldMat);
    chStem.rotation.z = Math.PI / 2;
    chStem.position.set(0.032, 0.028, -0.08);
    const chKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 10), goldMat);
    chKnob.rotation.z = Math.PI / 2;
    chKnob.position.set(0.046, 0.028, -0.08);
    bolt.add(chStem, chKnob);
    parts.bolt = bolt;
    parts.baseBoltZ = 0;

    // Gold Picatinny top rail shroud running forward of receiver with crisp cross-teeth
    const railBase = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.02, 0.25), goldMat);
    railBase.position.set(0, 0.05, -0.255);
    const railGroup = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.009), goldRailMat);
      tooth.position.set(0, 0.06, -0.145 - i * 0.019);
      railGroup.add(tooth);
    }

    // Matte-black flip-up rear aperture sight behind gold receiver
    const rearSightBase = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.016, 0.032), sightBlack);
    rearSightBase.position.set(0, 0.064, 0.095);
    const rearSightRing = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0038, 8, 12), sightBlack);
    rearSightRing.position.set(0, 0.081, 0.098);

    // Charcoal cylindrical rotating magazine collar housing (connects lower receiver to 4-tube mag)
    const drumCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.095, 16), drumCollarMat);
    drumCollar.rotation.x = Math.PI / 2;
    drumCollar.position.set(0, -0.018, -0.11);

    // Oversized 4-tube rotating matte-black cylindrical magazine (parts.mag!)
    const mag = new THREE.Group();
    const tubeRadius = 0.021;
    const tubeLen = 0.34;
    const tubeOffsets = [
      [-0.0185,  0.0185],
      [ 0.0185,  0.0185],
      [-0.0185, -0.0185],
      [ 0.0185, -0.0185]
    ];
    for (const [ox, oy] of tubeOffsets) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(tubeRadius, tubeRadius, tubeLen, 10), tubeMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(ox, oy, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(tubeRadius * 0.86, tubeRadius * 0.86, 0.014, 10), drumCollarMat);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(ox, oy, -tubeLen / 2 - 0.004);
      mag.add(tube, cap);
    }
    const magCore = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, tubeLen - 0.02, 12), bodyPoly);
    magCore.rotation.x = Math.PI / 2;
    mag.add(magCore);
    mag.position.set(0, -0.018, -0.285);
    parts.mag = mag;
    parts.baseMagY = -0.018;

    // Matte-black lower receiver + flared triangular buttstock with real sling-loop cutout & gold bar!
    const lowerRec = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.058, 0.25), bodyPoly);
    lowerRec.position.set(0, -0.008, 0.045);
    const stockPin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 8), goldMat);
    stockPin.rotation.z = Math.PI / 2;
    stockPin.position.set(0, -0.018, 0.165);
    const selectorDot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.008, 0.012), goldMat);
    selectorDot.position.set(0, 0.004, -0.015);

    const stockBody = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.088, 0.18), bodyPoly);
    stockBody.position.set(0, -0.028, 0.23);
    stockBody.rotation.x = 0.12;
    // Buttstock rear frame built around open rectangular sling slot
    const buttTop = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.055, 0.095), bodyPoly);
    buttTop.position.set(0, -0.015, 0.34);
    const buttBot = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.048, 0.095), bodyPoly);
    buttBot.position.set(0, -0.105, 0.34);
    const buttRear = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.044, 0.026), bodyPoly);
    buttRear.position.set(0, -0.062, 0.376);
    const slingBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.054, 8), goldMat);
    slingBar.rotation.z = Math.PI / 2;
    slingBar.position.set(0, -0.062, 0.354);
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.145, 0.022), rubber);
    buttPad.position.set(0, -0.06, 0.398);

    // Rectangular trigger guard + gold curved trigger
    const tgBottom = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.009, 0.072), bodyPoly);
    tgBottom.position.set(0, -0.068, -0.02);
    const tgFront = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.042, 0.01), bodyPoly);
    tgFront.position.set(0, -0.05, -0.054);
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.032, 0.009), goldMat);
    trigger.position.set(0, -0.046, -0.022);
    trigger.rotation.x = 0.28;

    // Ergonomic matte-black finger-grooved pistol grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.128, 0.048), bodyPoly);
    grip.position.set(0, -0.098, 0.032);
    grip.rotation.x = 0.28;
    const gripGroove1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.014, 0.016), rubber);
    gripGroove1.position.set(0, -0.088, 0.008);
    gripGroove1.rotation.x = 0.28;
    const gripGroove2 = gripGroove1.clone();
    gripGroove2.position.set(0, -0.118, 0.018);

    g.add(
      barrel, muzzleCap, bore,
      gasBlock, gasStrutL, gasStrutR, frontSightBase, frontSightEarL, frontSightEarR, frontSightPost,
      upperRec, upperBevel, ejectSlotR, ejectSlotL, emblemR, emblemL,
      bolt, railBase, railGroup, rearSightBase, rearSightRing,
      drumCollar, mag,
      lowerRec, stockPin, selectorDot,
      stockBody, buttTop, buttBot, buttRear, slingBar, buttPad,
      tgBottom, tgFront, trigger,
      grip, gripGroove1, gripGroove2
    );
  } else if (weaponId === 'knife') {
    // Ornate Bat-Wing Fantasy Dagger (silver diamond blade, pewter bat-wing guard, jade-green hilt & filigree pommel!)
    const silverBlade = new THREE.MeshStandardMaterial({ color: 0xe6edf4, roughness: 0.14, metalness: 0.96, envMapIntensity: 1.65 });
    const edgeShade = new THREE.MeshStandardMaterial({ color: 0x9aa4b0, roughness: 0.24, metalness: 0.92, envMapIntensity: 1.35 });
    const emeraldFuller = new THREE.MeshStandardMaterial({ color: 0x4b9e56, roughness: 0.3, metalness: 0.55, emissive: 0x16381c, emissiveIntensity: 0.45 });

    // Procedural marbled olive/jade-green handle texture
    const hc = document.createElement('canvas');
    hc.width = 128; hc.height = 128;
    const hctx = hc.getContext('2d');
    const hGrad = hctx.createLinearGradient(0, 0, 128, 128);
    hGrad.addColorStop(0, '#495836');
    hGrad.addColorStop(0.45, '#5f6f44');
    hGrad.addColorStop(1, '#3b4829');
    hctx.fillStyle = hGrad;
    hctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 18; i++) {
      hctx.strokeStyle = i % 2 === 0 ? 'rgba(130, 152, 92, 0.28)' : 'rgba(30, 38, 20, 0.25)';
      hctx.lineWidth = 2 + (i % 3);
      hctx.beginPath();
      const y = (i / 18) * 128;
      hctx.moveTo(0, y);
      hctx.bezierCurveTo(42, y + Math.sin(i) * 14, 86, y - Math.cos(i) * 14, 128, y + 6);
      hctx.stroke();
    }
    const handleTex = new THREE.CanvasTexture(hc);
    handleTex.colorSpace = THREE.SRGBColorSpace;
    const jadeHandle = new THREE.MeshStandardMaterial({ map: handleTex, roughness: 0.48, metalness: 0.08, envMapIntensity: 0.85 });

    // Procedural antique dark-slate pewter filigree texture (for guard & pommel)
    const fc = document.createElement('canvas');
    fc.width = 128; fc.height = 128;
    const fctx = fc.getContext('2d');
    fctx.fillStyle = '#2d3742';
    fctx.fillRect(0, 0, 128, 128);
    fctx.strokeStyle = '#5d6b7a';
    fctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      fctx.beginPath();
      fctx.arc((i * 37) % 128, (i * 29) % 128, 10 + (i % 4) * 5, 0, Math.PI * 1.6);
      fctx.stroke();
    }
    const filTex = new THREE.CanvasTexture(fc);
    filTex.colorSpace = THREE.SRGBColorSpace;
    const pewterMat = new THREE.MeshStandardMaterial({
      map: filTex,
      bumpMap: filTex,
      bumpScale: 0.008,
      color: 0x3b4652,
      roughness: 0.42,
      metalness: 0.78,
      envMapIntensity: 1.25
    });

    // Tapered swollen jade-green sculpted hilt (LatheGeometry along Y, rotated to Z)
    const hiltProfile = [
      new THREE.Vector2(0.017, -0.095),
      new THREE.Vector2(0.022, -0.06),
      new THREE.Vector2(0.027, 0.0),
      new THREE.Vector2(0.024, 0.06),
      new THREE.Vector2(0.019, 0.095)
    ];
    const handle = new THREE.Mesh(new THREE.LatheGeometry(hiltProfile, 16), jadeHandle);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0, 0.052);

    // Ornate pewter collar + sculpted skull/crown pommel at base of grip
    const pommelCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.021, 0.036, 14), pewterMat);
    pommelCollar.rotation.x = Math.PI / 2;
    pommelCollar.position.set(0, 0, 0.145);
    const pommelKnob = new THREE.Mesh(new THREE.DodecahedronGeometry(0.026, 1), pewterMat);
    pommelKnob.scale.set(1.0, 0.96, 1.15);
    pommelKnob.position.set(0, 0, 0.172);
    // Tiny sculpted filigree crown bumps around pommel
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), pewterMat);
      bead.position.set(Math.cos(a) * 0.02, Math.sin(a) * 0.02, 0.176);
      g.add(bead);
    }

    // Iconic Scalloped Bat-Wing Crossguard (extruded symmetric silhouette in XY, oriented vertically/tilted for 1P view!)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.026);
    // Right wing upper curve sweeping forward-outward
    wingShape.quadraticCurveTo(0.035, 0.034, 0.058, 0.068);
    wingShape.quadraticCurveTo(0.072, 0.05, 0.088, 0.058);
    wingShape.quadraticCurveTo(0.095, 0.032, 0.118, 0.026);
    // Right wing lower scalloped edge
    wingShape.quadraticCurveTo(0.086, 0.008, 0.078, -0.02);
    wingShape.quadraticCurveTo(0.052, -0.004, 0.032, -0.028);
    wingShape.quadraticCurveTo(0.015, -0.018, 0, -0.024);
    // Mirror left wing
    wingShape.quadraticCurveTo(-0.015, -0.018, -0.032, -0.028);
    wingShape.quadraticCurveTo(-0.052, -0.004, -0.078, -0.02);
    wingShape.quadraticCurveTo(-0.086, 0.008, -0.118, 0.026);
    wingShape.quadraticCurveTo(-0.095, 0.032, -0.088, 0.058);
    wingShape.quadraticCurveTo(-0.072, 0.05, -0.058, 0.068);
    wingShape.quadraticCurveTo(-0.035, 0.034, 0, 0.026);

    const guardGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.0035,
      bevelSegments: 2
    });
    guardGeo.center();
    const guard = new THREE.Mesh(guardGeo, pewterMat);
    guard.position.set(0, 0.012, -0.045);

    // Subtle embossed raised ribs across each bat wing
    for (const side of [-1, 1]) {
      const rib1 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.005, 0.026), gunMetal);
      rib1.position.set(side * 0.048, 0.018, -0.045);
      rib1.rotation.z = side * 0.45;
      const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.004, 0.024), gunMetal);
      rib2.position.set(side * 0.058, -0.002, -0.045);
      rib2.rotation.z = side * 0.1;
      g.add(rib1, rib2);
    }

    // Flat notched ricasso at base of blade
    const ricasso = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.052), silverBlade);
    ricasso.position.set(0, 0.008, -0.078);

    // Sleek Double-Edged Diamond Spear-Point Blade (wide in X so bat-wing + blade silhouette reads clearly!)
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.022, 0);
    bladeShape.lineTo(0.022, 0);
    bladeShape.lineTo(0.016, 0.145);
    bladeShape.lineTo(0, 0.305);
    bladeShape.lineTo(-0.016, 0.145);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.004,
      bevelEnabled: true,
      bevelThickness: 0.0055,
      bevelSize: 0.002,
      bevelSegments: 2
    });
    const blade = new THREE.Mesh(bladeGeo, silverBlade);
    blade.rotation.x = -Math.PI / 2;
    blade.position.set(0, 0.006, -0.095);

    // Subtle darkened outer bevel ridge for crisp steel contrast
    const bevelEdge = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.31, 4), edgeShade);
    bevelEdge.rotation.x = -Math.PI / 2;
    bevelEdge.scale.set(1.0, 1.0, 0.24);
    bevelEdge.position.set(0, 0.008, -0.25);

    // Thin bright emerald-green fuller reflection down the center spine
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.0165, 0.235), emeraldFuller);
    fuller.position.set(0, 0.008, -0.21);

    // Tilt slightly for a fierce, heroic first-person dagger showcase pose!
    g.add(handle, pommelCollar, pommelKnob, guard, ricasso, blade, bevelEdge, fuller);
  } else if (weaponId === 'p90') {
    // Sleek Matte-Black FN P90 Bullpup SMG ("THE FINALS ▲" edition, matches uploaded reference!)
    const bodyPoly = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.68, metalness: 0.2, envMapIntensity: 0.85 });
    const upperMat = new THREE.MeshStandardMaterial({ color: 0x22262d, roughness: 0.52, metalness: 0.48, envMapIntensity: 1.1 });
    const magShell = new THREE.MeshStandardMaterial({ color: 0x272c34, roughness: 0.32, metalness: 0.42, envMapIntensity: 1.25 });

    // Procedural "THE FINALS ▲" yellow side stencil
    const pc = document.createElement('canvas');
    pc.width = 256; pc.height = 64;
    const pctx = pc.getContext('2d');
    pctx.fillStyle = '#1a1d22';
    pctx.fillRect(0, 0, 256, 64);
    pctx.fillStyle = '#f5d01b';
    pctx.font = 'bold 28px Arial, sans-serif';
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    pctx.fillText('THE FINALS ▲', 128, 34);
    const pDecalTex = new THREE.CanvasTexture(pc);
    pDecalTex.colorSpace = THREE.SRGBColorSpace;
    const pDecalMat = new THREE.MeshStandardMaterial({ map: pDecalTex, roughness: 0.62, metalness: 0.2 });

    // Iconic dual-thumbhole bullpup lower chassis (+X maps to -Z forward!)
    const chassisShape = new THREE.Shape();
    chassisShape.moveTo(-0.34, -0.095);  // rear butt bottom
    chassisShape.lineTo(-0.34, 0.042);   // rear butt top
    chassisShape.lineTo(0.24, 0.042);    // top deck under mag
    chassisShape.lineTo(0.24, -0.095);   // front nose bottom
    chassisShape.lineTo(0.205, -0.095);  // front handstop notch
    chassisShape.lineTo(0.195, -0.045);
    chassisShape.lineTo(0.15, -0.045);
    chassisShape.quadraticCurveTo(0.14, -0.105, 0.075, -0.105); // front grip bottom
    chassisShape.lineTo(0.055, -0.105);
    chassisShape.quadraticCurveTo(0.03, -0.075, 0.0, -0.075);   // curved bridge between holes
    chassisShape.quadraticCurveTo(-0.07, -0.115, -0.165, -0.095); // rear stock bottom curve
    chassisShape.lineTo(-0.34, -0.095);

    const holeFront = new THREE.Path();
    holeFront.absellipse(0.092, -0.035, 0.034, 0.034, 0, Math.PI * 2, true, 0);
    chassisShape.holes.push(holeFront);

    const holeRear = new THREE.Path();
    holeRear.absellipse(-0.068, -0.032, 0.052, 0.033, 0, Math.PI * 2, true, 0);
    chassisShape.holes.push(holeRear);

    const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
      depth: 0.052,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.0035,
      bevelSegments: 2
    });
    chassisGeo.translate(0, 0, -0.026);
    const chassis = new THREE.Mesh(chassisGeo, bodyPoly);
    chassis.rotation.y = Math.PI / 2;

    // Yellow "THE FINALS ▲" stencil decals on both flanks under the top magazine channel
    const decalL = new THREE.Mesh(new THREE.PlaneGeometry(0.145, 0.032), pDecalMat);
    decalL.rotation.y = -Math.PI / 2;
    decalL.position.set(-0.032, 0.016, 0.032);
    const decalR = new THREE.Mesh(new THREE.PlaneGeometry(0.145, 0.032), pDecalMat);
    decalR.rotation.y = Math.PI / 2;
    decalR.position.set(0.032, 0.016, 0.032);

    // Ribbed rear rubber buttplate
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.136, 0.018), rubber);
    buttPad.position.set(0, -0.027, 0.345);

    // Trigger inside front hole
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.032, 0.012), darkSteel);
    trigger.position.set(0, -0.026, -0.072);
    trigger.rotation.x = 0.25;

    // Animated horizontal TOP-MOUNTED 50-round magazine (pops UP & slides out during reload!)
    const mag = new THREE.Group();
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.026, 0.295), magShell);
    const magRibs = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.26), darkSteel);
    magRibs.position.y = 0.012;
    const magCapRear = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.028, 0.035), rubber);
    magCapRear.position.z = 0.132;
    mag.add(magBody, magRibs, magCapRear);
    mag.position.set(0, 0.052, -0.035);
    parts.mag = mag;
    parts.baseMagY = 0.052;
    parts.topMag = true;

    // Elevated signature P90 front sight bridge / carry handle + side accessory rail
    const bridgeRear = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.068, 0.052), upperMat);
    bridgeRear.position.set(0, 0.078, -0.088);
    bridgeRear.rotation.x = 0.22;
    const bridgeFront = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.076, 0.046), upperMat);
    bridgeFront.position.set(0, 0.082, -0.225);
    const bridgeTop = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.026, 0.165), upperMat);
    bridgeTop.position.set(0, 0.114, -0.155);
    const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.095), darkSteel);
    hoodTop.position.set(0, 0.132, -0.162);
    const sideRailL = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.125), darkSteel);
    sideRailL.position.set(-0.028, 0.088, -0.162);
    const sideRailR = sideRailL.clone();
    sideRailR.position.x = 0.028;
    const opticLens = new THREE.Mesh(new THREE.CircleGeometry(0.014, 12), lens);
    opticLens.position.set(0, 0.114, -0.074);
    const opticDot = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 6), new THREE.MeshBasicMaterial({ color: 0x39ff14 }));
    opticDot.position.set(0, 0.114, -0.076);

    // Animated side charging knob near front bridge
    const bolt = new THREE.Group();
    const chL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.024), gunMetal);
    chL.position.set(-0.033, 0.036, -0.195);
    const chR = chL.clone();
    chR.position.x = 0.033;
    bolt.add(chL, chR);
    parts.bolt = bolt;
    parts.baseBoltZ = 0;

    // Short protruding slotted muzzle brake
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.068, 12), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.268);
    const muzzlePort = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.014, 0.016), gunMetal);
    muzzlePort.position.set(0, 0.022, -0.285);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 8), rubber);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.022, -0.302);

    g.add(
      chassis, decalL, decalR, buttPad, trigger, mag,
      bridgeRear, bridgeFront, bridgeTop, hoodTop, sideRailL, sideRailR, opticLens, opticDot,
      bolt, barrel, muzzlePort, bore
    );
  } else if (weaponId === 'fcar') {
    // Matte-Black FN SCAR-H / FCAR Battle Rifle w/ Holographic Sight & Angled Foregrip ("THE FINALS ▲" edition!)
    const bodyPoly = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.66, metalness: 0.22, envMapIntensity: 0.85 });
    const upperMat = new THREE.MeshStandardMaterial({ color: 0x22262d, roughness: 0.48, metalness: 0.56, envMapIntensity: 1.15 });
    const badgeWhite = new THREE.MeshBasicMaterial({ color: 0xd9e4f2 });
    const badgeBlue = new THREE.MeshBasicMaterial({ color: 0x2b6cb0 });

    // Procedural "THE FINALS ▲" yellow side stencil
    const fc = document.createElement('canvas');
    fc.width = 256; fc.height = 64;
    const fctx = fc.getContext('2d');
    fctx.fillStyle = '#22262d';
    fctx.fillRect(0, 0, 256, 64);
    fctx.fillStyle = '#f5d01b';
    fctx.font = 'bold 28px Arial, sans-serif';
    fctx.textAlign = 'center';
    fctx.textBaseline = 'middle';
    fctx.fillText('THE FINALS ▲', 128, 34);
    const fDecalTex = new THREE.CanvasTexture(fc);
    fDecalTex.colorSpace = THREE.SRGBColorSpace;
    const fDecalMat = new THREE.MeshStandardMaterial({ map: fDecalTex, roughness: 0.52, metalness: 0.3 });

    // Monolithic squared SCAR upper receiver + top & side Picatinny rails
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.068, 0.52), upperMat);
    upper.position.set(0, 0.024, -0.06);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.5), darkSteel);
    topRail.position.set(0, 0.062, -0.06);
    const sideRailL = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.16), darkSteel);
    sideRailL.position.set(-0.038, 0.016, -0.23);
    const sideRailR = sideRailL.clone();
    sideRailR.position.x = 0.038;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.056, 0.25), bodyPoly);
    lower.position.set(0, -0.028, 0.025);

    const decalL = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.038), fDecalMat);
    decalL.rotation.y = -Math.PI / 2;
    decalL.position.set(-0.035, 0.018, -0.02);
    const decalR = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.038), fDecalMat);
    decalR.rotation.y = Math.PI / 2;
    decalR.position.set(0.035, 0.018, -0.02);

    // Animated side charging handle
    const bolt = new THREE.Group();
    const chKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.032, 8), gunMetal);
    chKnob.rotation.z = Math.PI / 2;
    chKnob.position.set(-0.042, 0.036, -0.14);
    bolt.add(chKnob);
    parts.bolt = bolt;
    parts.baseBoltZ = 0;

    // Boxy Holographic Reflex Sight (EOTech style hood + rounded front housing + tinted lens)
    const holoBase = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.024, 0.105), bodyPoly);
    holoBase.position.set(0, 0.078, -0.04);
    const holoFront = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.044, 12), upperMat);
    holoFront.rotation.x = Math.PI / 2;
    holoFront.position.set(0, 0.088, -0.095);
    const holoHoodL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.048, 0.076), darkSteel);
    holoHoodL.position.set(-0.024, 0.108, -0.03);
    const holoHoodR = holoHoodL.clone();
    holoHoodR.position.x = 0.024;
    const holoHoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.009, 0.076), darkSteel);
    holoHoodTop.position.set(0, 0.132, -0.03);
    const holoLens = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.038), lens);
    holoLens.position.set(0, 0.108, -0.055);
    const holoDot = new THREE.Mesh(new THREE.SphereGeometry(0.003, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
    holoDot.position.set(0, 0.108, -0.054);

    // Front/rear folding iron sights
    const fSight = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.022), darkSteel);
    fSight.position.set(0, 0.074, -0.31);
    const rSight = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.018, 0.024), darkSteel);
    rSight.position.set(0, 0.072, 0.16);

    // Long slender barrel, gas block & slotted muzzle brake
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.28, 12), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, -0.45);
    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.042, 0.042), upperMat);
    gasBlock.position.set(0, 0.03, -0.34);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.052, 10), gunMetal);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.028, -0.585);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.016, 8), rubber);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.028, -0.61);

    // Angled triangular foregrip under front rail
    const afgFront = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.018, 0.095), bodyPoly);
    afgFront.position.set(0, -0.024, -0.22);
    afgFront.rotation.x = 0.26;
    const afgRear = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.048, 0.024), bodyPoly);
    afgRear.position.set(0, -0.036, -0.175);
    afgRear.rotation.x = -0.38;

    // Angled pistol grip & trigger guard
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.128, 0.06), bodyPoly);
    grip.position.set(0, -0.095, 0.12);
    grip.rotation.x = 0.34;
    const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.034, 0.065), darkSteel);
    tGuard.position.set(0, -0.066, 0.055);

    // Detachable straight boxy 25-round battle rifle magazine
    const mag = new THREE.Group();
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.155, 0.088), darkSteel);
    const magRib = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.016, 0.094), rubber);
    magRib.position.y = -0.072;
    mag.add(magBody, magRib);
    mag.position.set(0, -0.105, -0.042);
    parts.mag = mag;
    parts.baseMagY = -0.105;

    // Signature chunky SCAR "UGG-boot" folding buttstock + stepped pad + small badge
    const stockHinge = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.072, 0.042), darkSteel);
    stockHinge.position.set(0, 0.014, 0.21);
    const stockMain = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.068, 0.24), bodyPoly);
    stockMain.position.set(0, 0.012, 0.34);
    stockMain.rotation.x = -0.05;
    const stockBoot = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.115, 0.075), bodyPoly);
    stockBoot.position.set(0, -0.032, 0.445);
    stockBoot.rotation.x = 0.16;
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.145, 0.022), rubber);
    buttPad.position.set(0, -0.024, 0.478);
    buttPad.rotation.x = 0.16;
    const stW = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.012), badgeWhite);
    stW.rotation.y = Math.PI / 2;
    stW.position.set(0.03, -0.008, 0.435);
    const stB = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.007), badgeBlue);
    stB.rotation.y = Math.PI / 2;
    stB.position.set(0.03, -0.017, 0.435);

    g.add(
      upper, topRail, sideRailL, sideRailR, lower, decalL, decalR, bolt,
      holoBase, holoFront, holoHoodL, holoHoodR, holoHoodTop, holoLens, holoDot,
      fSight, rSight, barrel, gasBlock, muzzle, bore,
      afgFront, afgRear, grip, tGuard, mag,
      stockHinge, stockMain, stockBoot, buttPad, stW, stB
    );
  } else if (weaponId === 'lewis') {
    // Matte-Black Lewis Gun LMG w/ Cooling Shroud, Radial Fins, Pan Mag & Bipod ("THE FINALS ▲" edition!)
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.62, metalness: 0.32, envMapIntensity: 0.9 });
    const shroudMat = new THREE.MeshStandardMaterial({ color: 0x22262d, roughness: 0.42, metalness: 0.72, envMapIntensity: 1.25 });
    const finMat = new THREE.MeshStandardMaterial({ color: 0x7a838e, roughness: 0.35, metalness: 0.82, envMapIntensity: 1.35 });

    // Procedural "THE FINALS ▲" yellow stencil wrapped along barrel cooling shroud
    const lc = document.createElement('canvas');
    lc.width = 256; lc.height = 64;
    const lctx = lc.getContext('2d');
    lctx.fillStyle = '#22262d';
    lctx.fillRect(0, 0, 256, 64);
    lctx.fillStyle = '#f5d01b';
    lctx.font = 'bold 28px Arial, sans-serif';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.fillText('THE FINALS ▲', 128, 34);
    const lDecalTex = new THREE.CanvasTexture(lc);
    lDecalTex.colorSpace = THREE.SRGBColorSpace;
    const lDecalMat = new THREE.MeshStandardMaterial({ map: lDecalTex, roughness: 0.45, metalness: 0.6 });

    // Thick iconic cylindrical barrel cooling shroud + clamp bands + front muzzle cap
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.56, 18), shroudMat);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.025, -0.44);
    for (const bz of [-0.19, -0.34, -0.58, -0.71]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.004, 8, 20), darkSteel);
      band.position.set(0, 0.025, bz);
      g.add(band);
    }
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 10), rubber);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.025, -0.725);
    const decalL = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.036), lDecalMat);
    decalL.rotation.y = -Math.PI / 2;
    decalL.position.set(-0.0465, 0.025, -0.46);
    const decalR = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.036), lDecalMat);
    decalR.rotation.y = Math.PI / 2;
    decalR.position.set(0.0465, 0.025, -0.46);

    // Exposed radial cooling fins between shroud and receiver!
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.042, 0.095), finMat);
      fin.position.set(Math.cos(a) * 0.028, 0.025 + Math.sin(a) * 0.028, -0.145);
      fin.rotation.z = a + Math.PI / 2;
      g.add(fin);
    }

    // Twin front folding bipod legs under the barrel shroud
    const bipodMount = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.036), darkSteel);
    bipodMount.position.set(0, -0.026, -0.58);
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.24, 8), darkSteel);
    legL.position.set(-0.055, -0.105, -0.55);
    legL.rotation.z = -0.36;
    legL.rotation.x = 0.28;
    const legR = legL.clone();
    legR.position.x = 0.055;
    legR.rotation.z = 0.36;
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008, 0.026), gunMetal);
    footL.position.set(-0.098, -0.205, -0.515);
    const footR = footL.clone();
    footR.position.x = 0.098;

    // Receiver + clockwork spring drum housing under front receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.068, 0.34), bodyMat);
    receiver.position.set(0, 0.005, 0.04);
    const springDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.044, 16), darkSteel);
    springDrum.rotation.z = Math.PI / 2;
    springDrum.position.set(0, -0.042, -0.04);
    const rSight = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 0.02), darkSteel);
    rSight.position.set(0, 0.054, 0.165);
    const fSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.028, 0.016), darkSteel);
    fSight.position.set(0, 0.078, -0.69);

    // Animated side charging handle
    const bolt = new THREE.Group();
    const chStem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.036, 8), gunMetal);
    chStem.rotation.z = Math.PI / 2;
    chStem.position.set(0.042, 0.015, 0.06);
    bolt.add(chStem);
    parts.bolt = bolt;
    parts.baseBoltZ = 0;

    // Signature Top-Mounted Circular 47-Round Pan Magazine! (lifts UP on reload via parts.topMag)
    const mag = new THREE.Group();
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.042, 22), darkSteel);
    const panHub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.048, 12), gunMetal);
    mag.add(pan, panHub);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const notch = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.044, 0.018), i % 3 === 0 ? brass : shroudMat);
      notch.position.set(Math.cos(a) * 0.108, 0, Math.sin(a) * 0.108);
      notch.rotation.y = -a;
      mag.add(notch);
    }
    mag.position.set(0, 0.062, -0.02);
    parts.mag = mag;
    parts.baseMagY = 0.062;
    parts.topMag = true;

    // Pistol grip, trigger guard & heavy sloped buttstock
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.125, 0.06), bodyMat);
    grip.position.set(0, -0.082, 0.085);
    grip.rotation.x = 0.25;
    const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.032, 0.056), darkSteel);
    tGuard.position.set(0, -0.044, 0.03);
    const stockNeck = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.066, 0.16), bodyMat);
    stockNeck.position.set(0, -0.02, 0.25);
    stockNeck.rotation.x = 0.26;
    const stockRear = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.125, 0.22), bodyMat);
    stockRear.position.set(0, -0.068, 0.4);
    stockRear.rotation.x = 0.24;
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.132, 0.018), rubber);
    buttPad.position.set(0, -0.092, 0.505);
    buttPad.rotation.x = 0.24;

    g.add(
      shroud, bore, decalL, decalR,
      bipodMount, legL, legR, footL, footR,
      receiver, springDrum, rSight, fSight, bolt, mag,
      grip, tGuard, stockNeck, stockRear, buttPad
    );
  } else if (weaponId === 'lh1') {
    // Matte-Black LH1 / M14 Semi-Auto DMR w/ Usable Iron Sights ("THE FINALS ▲" edition!)
    const stockPoly = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.68, metalness: 0.18, envMapIntensity: 0.8 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x22262d, roughness: 0.44, metalness: 0.68, envMapIntensity: 1.2 });

    // Procedural "THE FINALS ▲" yellow side stencil
    const lc = document.createElement('canvas');
    lc.width = 256; lc.height = 64;
    const lctx = lc.getContext('2d');
    lctx.fillStyle = '#1a1d22';
    lctx.fillRect(0, 0, 256, 64);
    lctx.fillStyle = '#f5d01b';
    lctx.font = 'bold 28px Arial, sans-serif';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.fillText('THE FINALS ▲', 128, 34);
    const lDecalTex = new THREE.CanvasTexture(lc);
    lDecalTex.colorSpace = THREE.SRGBColorSpace;
    const lDecalMat = new THREE.MeshStandardMaterial({ map: lDecalTex, roughness: 0.65, metalness: 0.2 });

    // Full-length matte-black M14 rifle stock & handguard
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.062, 0.56), stockPoly);
    forearm.position.set(0, -0.008, -0.2);
    const handguardTop = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.36), stockPoly);
    handguardTop.position.set(0, 0.032, -0.26);
    const scoutRail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.01, 0.16), darkSteel);
    scoutRail.position.set(0, 0.045, -0.26);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.048, 0.22), steelMat);
    receiver.position.set(0, 0.028, -0.01);

    const decalL = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.034), lDecalMat);
    decalL.rotation.y = -Math.PI / 2;
    decalL.position.set(-0.029, -0.008, -0.01);
    const decalR = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.034), lDecalMat);
    decalR.rotation.y = Math.PI / 2;
    decalR.position.set(0.029, -0.008, -0.01);

    // Classic curved rifle wrist & buttstock
    const wrist = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.058, 0.15), stockPoly);
    wrist.position.set(0, -0.022, 0.14);
    wrist.rotation.x = 0.26;
    const stockRear = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.105, 0.3), stockPoly);
    stockRear.position.set(0, -0.048, 0.33);
    stockRear.rotation.x = 0.16;
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.115, 0.018), rubber);
    buttPad.position.set(0, -0.072, 0.478);
    buttPad.rotation.x = 0.16;
    const tGuard = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 14, Math.PI), darkSteel);
    tGuard.rotation.y = Math.PI / 2;
    tGuard.rotation.z = Math.PI;
    tGuard.position.set(0, -0.038, 0.058);

    // Animated side op-rod / charging handle
    const bolt = new THREE.Group();
    const chHandle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.016, 0.038), gunMetal);
    chHandle.position.set(0.036, 0.032, -0.04);
    bolt.add(chHandle);
    parts.bolt = bolt;
    parts.baseBoltZ = 0;

    // Protruding barrel, gas cylinder & slotted flash suppressor
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.32, 12), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.026, -0.52);
    const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.2, 10), gunMetal);
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, -0.002, -0.51);
    const flashSup = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.068, 10), darkSteel);
    flashSup.rotation.x = Math.PI / 2;
    flashSup.position.set(0, 0.026, -0.665);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.016, 8), rubber);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.026, -0.7);

    // USABLE IRON SIGHTS — aligned precisely along (x=0, y=0.072) for right-click ADS!
    const peepRing = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0028, 8, 18), darkSteel);
    peepRing.position.set(0, 0.072, 0.02);
    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.028, 0.024), darkSteel);
    earL.position.set(-0.019, 0.068, 0.02);
    const earR = earL.clone();
    earR.position.x = 0.019;
    const rearBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.016, 0.036), steelMat);
    rearBase.position.set(0, 0.052, 0.02);

    const frontBase = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.026), steelMat);
    frontBase.position.set(0, 0.042, -0.56);
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.0038, 0.022, 0.006), darkSteel);
    frontPost.position.set(0, 0.061, -0.56);
    const frontDot = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 6, 6), new THREE.MeshBasicMaterial({ color: 0xeaff7a }));
    frontDot.position.set(0, 0.071, -0.558);
    const fWingL = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.02, 0.014), darkSteel);
    fWingL.position.set(-0.01, 0.06, -0.56);
    const fWingR = fWingL.clone();
    fWingR.position.x = 0.01;

    // Detachable straight 15-round steel box magazine
    const mag = new THREE.Group();
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.145, 0.09), darkSteel);
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, 0.096), rubber);
    magBase.position.y = -0.074;
    mag.add(magBody, magBase);
    mag.position.set(0, -0.096, -0.095);
    parts.mag = mag;
    parts.baseMagY = -0.096;

    g.add(
      forearm, handguardTop, scoutRail, receiver, decalL, decalR,
      wrist, stockRear, buttPad, tGuard, bolt,
      barrel, gasTube, flashSup, bore,
      peepRing, earL, earR, rearBase,
      frontBase, frontPost, frontDot, fWingL, fWingR, mag
    );
  } else if (weaponId === 'v9s') {
    // Matte-Black Suppressed Tactical Pistol V9S ("THE FINALS ▲" edition, matches uploaded reference!)
    const slideMat = new THREE.MeshStandardMaterial({ color: 0x20242b, roughness: 0.48, metalness: 0.58, envMapIntensity: 1.2 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.72, metalness: 0.16, envMapIntensity: 0.8 });
    const canMat = new THREE.MeshStandardMaterial({ color: 0x171a1e, roughness: 0.44, metalness: 0.68, envMapIntensity: 1.25 });
    const fiberDot = new THREE.MeshBasicMaterial({ color: 0xd8ff3b });

    // Procedural yellow "THE FINALS ▲" slide decal
    const vc = document.createElement('canvas');
    vc.width = 256; vc.height = 64;
    const vctx = vc.getContext('2d');
    vctx.fillStyle = '#20242b';
    vctx.fillRect(0, 0, 256, 64);
    vctx.fillStyle = '#f5d01b';
    vctx.font = 'bold 28px Arial, sans-serif';
    vctx.textAlign = 'center';
    vctx.textBaseline = 'middle';
    vctx.fillText('THE FINALS ▲', 128, 34);
    const vDecalTex = new THREE.CanvasTexture(vc);
    vDecalTex.colorSpace = THREE.SRGBColorSpace;
    const vDecalMat = new THREE.MeshStandardMaterial({ map: vDecalTex, roughness: 0.48, metalness: 0.45 });

    // Procedural diamond-checkered grip texture
    const gc = document.createElement('canvas');
    gc.width = 64; gc.height = 64;
    const gctx = gc.getContext('2d');
    gctx.fillStyle = '#17191e';
    gctx.fillRect(0, 0, 64, 64);
    gctx.strokeStyle = '#333944';
    gctx.lineWidth = 1.5;
    for (let i = -64; i < 128; i += 8) {
      gctx.beginPath(); gctx.moveTo(i, 0); gctx.lineTo(i + 64, 64); gctx.stroke();
      gctx.beginPath(); gctx.moveTo(i + 64, 0); gctx.lineTo(i, 64); gctx.stroke();
    }
    const gripTex = new THREE.CanvasTexture(gc);
    gripTex.colorSpace = THREE.SRGBColorSpace;
    const gripMat = new THREE.MeshStandardMaterial({ map: gripTex, bumpMap: gripTex, bumpScale: 0.005, roughness: 0.85, metalness: 0.08 });

    // Lower polymer frame, under-barrel Picatinny rail, squared trigger guard & match trigger
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.03, 0.255), frameMat);
    frame.position.set(0, -0.008, -0.015);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.095), darkSteel);
    rail.position.set(0, -0.025, -0.09);
    const tGuardBottom = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.008, 0.062), frameMat);
    tGuardBottom.position.set(0, -0.048, -0.005);
    const tGuardFront = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.03, 0.008), frameMat);
    tGuardFront.position.set(0, -0.034, -0.034);
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.026, 0.008), gunMetal);
    trigger.position.set(0, -0.032, 0.002);
    trigger.rotation.x = 0.22;

    // Angled grip with diamond-checkered panels + flared magwell lip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.145, 0.066), frameMat);
    grip.position.set(0, -0.082, 0.078);
    grip.rotation.x = 0.28;
    const gripL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.115, 0.052), gripMat);
    gripL.position.set(-0.022, -0.082, 0.078);
    gripL.rotation.x = 0.28;
    const gripR = gripL.clone();
    gripR.position.x = 0.022;
    const magwell = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.016, 0.078), darkSteel);
    magwell.position.set(0, -0.142, 0.098);
    magwell.rotation.x = 0.28;

    // Long sleek matte-black cylindrical suppressor
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.225, 16), canMat);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.018, -0.258);
    const canCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0215, 0.0215, 0.016, 16), darkSteel);
    canCap.rotation.x = Math.PI / 2;
    canCap.position.set(0, 0.018, -0.15);
    const canBore = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 10), rubber);
    canBore.rotation.x = Math.PI / 2;
    canBore.position.set(0, 0.018, -0.37);

    // Animated sleek striker-fired slide + yellow decal + front/rear diagonal serrations + fiber sight dot
    const slide = new THREE.Group();
    const slideBody = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.046, 0.26), slideMat);
    const decalL = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.028), vDecalMat);
    decalL.rotation.y = -Math.PI / 2;
    decalL.position.set(-0.0238, 0.002, -0.025);
    const decalR = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.028), vDecalMat);
    decalR.rotation.y = Math.PI / 2;
    decalR.position.set(0.0238, 0.002, -0.025);
    const rSight = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.013, 0.02), darkSteel);
    rSight.position.set(0, 0.029, 0.11);
    const fSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.015, 0.018), darkSteel);
    fSight.position.set(0, 0.029, -0.115);
    const fDot = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 6, 6), fiberDot);
    fDot.position.set(0, 0.031, -0.105);
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.049, 0.036, 0.005), darkSteel);
      s.position.set(0, 0, 0.058 + i * 0.011);
      s.rotation.x = 0.28;
      slide.add(s);
    }
    slide.add(slideBody, decalL, decalR, rSight, fSight, fDot);
    slide.position.set(0, 0.024, -0.018);
    parts.slide = slide;
    parts.baseSlideZ = -0.018;

    // Detachable magazine with extended matte-black baseplate
    const mag = new THREE.Group();
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.128, 0.048), darkSteel);
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.058), rubber);
    magBase.position.y = -0.07;
    mag.add(magBody, magBase);
    mag.position.set(0, -0.098, 0.088);
    mag.rotation.x = 0.28;
    parts.mag = mag;
    parts.baseMagY = -0.098;

    g.add(
      frame, rail, tGuardBottom, tGuardFront, trigger,
      grip, gripL, gripR, magwell,
      suppressor, canCap, canBore,
      slide, mag
    );
  } else if (weaponId === 'he') {
    // Sleek matte-black & brushed-silver Frag Grenade with yellow explosion medallion (matches uploaded reference!)
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.72, metalness: 0.22 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.56, metalness: 0.35 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xd8dee4, roughness: 0.22, metalness: 0.94, envMapIntensity: 1.5 });
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xf5d01b });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.088, 22, 18), bodyMat);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.044, 16), collarMat);
    neck.position.set(0, 0.08, 0);

    // Subtle yellow dotted warning strip on the neck collar
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.006, 0.005), dotMat);
      d.position.set(Math.cos(a) * 0.038, 0.076, Math.sin(a) * 0.038);
      d.rotation.y = -a + Math.PI / 2;
      g.add(d);
    }

    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.028, 12), collarMat);
    fuse.position.set(0, 0.106, 0);
    const striker = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.032), silverMat);
    striker.position.set(0, 0.122, -0.012);

    // Bright brushed-silver angled safety lever (spoon)
    const spoonTop = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.009, 0.068), silverMat);
    spoonTop.position.set(0, 0.132, 0.002);
    const spoonAng = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.048, 0.01), silverMat);
    spoonAng.position.set(0, 0.108, 0.046);
    spoonAng.rotation.x = -0.45;
    const spoonTail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.115, 0.01), silverMat);
    spoonTail.position.set(0, 0.036, 0.076);
    spoonTail.rotation.x = -0.22;

    // Silver pull ring + black circular medallion with yellow burst/explosion icon!
    const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0038, 8, 18), silverMat);
    pullRing.rotation.y = Math.PI / 2;
    pullRing.position.set(0.026, 0.098, -0.016);

    const ec = document.createElement('canvas');
    ec.width = 128; ec.height = 128;
    const ectx = ec.getContext('2d');
    ectx.fillStyle = '#1b1d21';
    ectx.beginPath(); ectx.arc(64, 64, 60, 0, Math.PI * 2); ectx.fill();
    ectx.strokeStyle = '#f5d01b'; ectx.lineWidth = 6;
    ectx.beginPath(); ectx.arc(64, 64, 54, 0, Math.PI * 2); ectx.stroke();
    // Stylized yellow explosion burst rays
    ectx.fillStyle = '#f5d01b';
    ectx.beginPath(); ectx.arc(46, 56, 15, 0, Math.PI * 2); ectx.fill();
    for (let i = 0; i < 6; i++) {
      const ang = -0.9 + i * 0.42;
      ectx.beginPath();
      ectx.moveTo(48, 58);
      ectx.lineTo(48 + Math.cos(ang - 0.12) * 44, 58 + Math.sin(ang - 0.12) * 44);
      ectx.lineTo(48 + Math.cos(ang + 0.12) * 44, 58 + Math.sin(ang + 0.12) * 44);
      ectx.closePath(); ectx.fill();
    }
    const tagTex = new THREE.CanvasTexture(ec);
    tagTex.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Mesh(
      new THREE.CircleGeometry(0.044, 18),
      new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide })
    );
    tag.position.set(0.028, 0.046, -0.068);

    parts.bolt = pullRing;
    g.add(body, neck, fuse, striker, spoonTop, spoonAng, spoonTail, pullRing, tag);
  } else if (weaponId === 'flash') {
    // Sleek matte-black & brushed-silver Flashbang with copper core, lightning lever & yellow flash tag!
    const lc = document.createElement('canvas');
    lc.width = 256; lc.height = 256;
    const lctx = lc.getContext('2d');
    lctx.fillStyle = '#1e2024';
    lctx.fillRect(0, 0, 256, 256);
    // Yellow chevron, reticle & digital timer stencil around center band
    lctx.fillStyle = '#f5d01b';
    lctx.font = 'bold 28px Arial, sans-serif';
    lctx.textAlign = 'center';
    lctx.fillText('▲  FLASH  ▲', 128, 128);
    lctx.font = 'bold 14px Courier New, monospace';
    lctx.fillText('00:00:00  |  STUN', 128, 152);
    const labelTex = new THREE.CanvasTexture(lc);
    labelTex.colorSpace = THREE.SRGBColorSpace;

    const blackMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.56, metalness: 0.3 });
    const hexMat = new THREE.MeshStandardMaterial({ color: 0x202328, roughness: 0.48, metalness: 0.42 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xd8dee4, roughness: 0.22, metalness: 0.94, envMapIntensity: 1.5 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xc27038, roughness: 0.26, metalness: 0.88, envMapIntensity: 1.35 });

    // Main black canister + silver bottom rim + black hex top collar
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.165, 22), blackMat);
    body.position.set(0, -0.012, 0);
    const botRim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.0055, 8, 22), silverMat);
    botRim.rotation.x = Math.PI / 2;
    botRim.position.set(0, -0.094, 0);
    const topHex = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.042, 6), hexMat);
    topHex.position.set(0, 0.088, 0);

    // Large circular copper inner core windows (2 rows around body!)
    const portGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.008, 14);
    for (const ry of [0.032, -0.054]) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const p = new THREE.Mesh(portGeo, copperMat);
        p.rotation.z = Math.PI / 2;
        p.rotation.y = -a;
        p.position.set(Math.cos(a) * 0.054, ry, Math.sin(a) * 0.054);
        g.add(p);
      }
    }

    // Brushed silver top fuse housing
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.048, 0.068), silverMat);
    fuse.position.set(0, 0.128, -0.004);
    const striker = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.024, 8), silverMat);
    striker.rotation.z = Math.PI / 2;
    striker.position.set(0, 0.144, -0.042);

    // Iconic zig-zag lightning-bolt silver safety lever running down the right side!
    const lTop = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.01, 0.068), silverMat);
    lTop.position.set(0.012, 0.15, 0.0);
    const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.095, 0.03), silverMat);
    lUpper.position.set(0.066, 0.078, 0.005);
    lUpper.rotation.z = -0.18;
    const lStep = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.01, 0.028), silverMat);
    lStep.position.set(0.082, 0.03, 0.005);
    const lLower = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.135, 4), silverMat);
    lLower.position.set(0.092, -0.04, 0.005);
    lLower.rotation.x = Math.PI;
    lLower.rotation.y = Math.PI / 4;

    // Silver pull ring + black circular medallion with yellow flash spike star!
    const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.004, 8, 18), silverMat);
    pullRing.rotation.y = Math.PI / 2;
    pullRing.position.set(0.026, 0.105, -0.026);

    const flc = document.createElement('canvas');
    flc.width = 128; flc.height = 128;
    const flctx = flc.getContext('2d');
    flctx.fillStyle = '#1b1d21';
    flctx.beginPath(); flctx.arc(64, 64, 60, 0, Math.PI * 2); flctx.fill();
    flctx.strokeStyle = '#f5d01b'; flctx.lineWidth = 6;
    flctx.beginPath(); flctx.arc(64, 64, 54, 0, Math.PI * 2); flctx.stroke();
    // Stylized yellow jagged flash burst spikes
    flctx.fillStyle = '#f5d01b';
    flctx.beginPath();
    const spikes = [
      [64, 22], [72, 54], [102, 42], [78, 66], [94, 92],
      [66, 74], [40, 88], [52, 66], [28, 46], [56, 54]
    ];
    spikes.forEach(([x, y], i) => i === 0 ? flctx.moveTo(x, y) : flctx.lineTo(x, y));
    flctx.closePath(); flctx.fill();
    const tagTex = new THREE.CanvasTexture(flc);
    tagTex.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Mesh(
      new THREE.CircleGeometry(0.044, 18),
      new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide })
    );
    tag.position.set(0.032, 0.048, -0.072);

    parts.bolt = pullRing;
    g.add(body, botRim, topHex, fuse, striker, lTop, lUpper, lStep, lLower, pullRing, tag);
  } else if (weaponId === 'smoke') {
    // Sleek matte-black & brushed-silver Smoke Grenade with yellow cloud tag (matches uploaded reference!)
    const lc = document.createElement('canvas');
    lc.width = 256; lc.height = 256;
    const lctx = lc.getContext('2d');
    lctx.fillStyle = '#1b1d21';
    lctx.fillRect(0, 0, 256, 256);
    // Subtle matte grain
    for (let i = 0; i < 450; i++) {
      lctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.12)';
      lctx.fillRect((i * 73) % 256, (i * 41) % 256, 2, 2);
    }
    // Yellow chevron / "WARNING" stencils matching reference
    lctx.fillStyle = '#f5d01b';
    lctx.font = 'bold 26px Arial, sans-serif';
    lctx.textAlign = 'center';
    lctx.fillText('SMOKE  ▲', 128, 52);
    lctx.font = 'bold 18px Arial, sans-serif';
    lctx.fillText('WARNING', 128, 212);
    const labelTex = new THREE.CanvasTexture(lc);
    labelTex.colorSpace = THREE.SRGBColorSpace;

    const canMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.62, metalness: 0.25 });
    const blackMetal = new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.48, metalness: 0.45 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xd8dee4, roughness: 0.24, metalness: 0.94, envMapIntensity: 1.5 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.215, 22), canMat);
    body.rotation.y = Math.PI * 0.5;
    const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.0065, 8, 22), silverMat);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 0.106;
    const botBand = new THREE.Mesh(new THREE.CylinderGeometry(0.057, 0.055, 0.022, 22), blackMetal);
    botBand.position.y = -0.098;
    const botGroove = new THREE.Mesh(new THREE.TorusGeometry(0.057, 0.0035, 6, 22), silverMat);
    botGroove.rotation.x = Math.PI / 2;
    botGroove.position.y = -0.082;

    // Top inner cap & brushed silver dome striker bolt
    const innerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.016, 16), blackMetal);
    innerCap.position.y = 0.108;
    const boltCap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.024, 12), silverMat);
    boltCap.position.set(0, 0.126, 0);

    // Wide flat brushed-silver safety lever (spoon) running down the right side
    const leverTop = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.01, 0.068), silverMat);
    leverTop.position.set(0.018, 0.122, 0);
    const leverBend = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.036, 0.012), silverMat);
    leverBend.position.set(0.064, 0.105, 0);
    leverBend.rotation.z = 0.45;
    const leverSide = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.175, 0.042), silverMat);
    leverSide.position.set(0.072, 0.005, 0);

    // Cotter pin + large silver pull ring
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.076, 6), silverMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0.044, 0.108, 0.02);
    const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0042, 8, 20), silverMat);
    pullRing.position.set(0, 0.068, -0.056);

    // Round black medallion tag with yellow border & yellow 3-puff cloud emblem!
    const cc = document.createElement('canvas');
    cc.width = 128; cc.height = 128;
    const cctx = cc.getContext('2d');
    cctx.fillStyle = '#1b1d21';
    cctx.beginPath(); cctx.arc(64, 64, 60, 0, Math.PI * 2); cctx.fill();
    cctx.strokeStyle = '#f5d01b'; cctx.lineWidth = 6;
    cctx.beginPath(); cctx.arc(64, 64, 54, 0, Math.PI * 2); cctx.stroke();
    // Yellow smoke cloud icon
    cctx.fillStyle = '#f5d01b';
    cctx.beginPath();
    cctx.arc(46, 76, 17, 0, Math.PI * 2);
    cctx.arc(66, 60, 20, 0, Math.PI * 2);
    cctx.arc(82, 76, 16, 0, Math.PI * 2);
    cctx.fill();
    cctx.fillRect(46, 72, 36, 20);
    const tagTex = new THREE.CanvasTexture(cc);
    tagTex.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Mesh(
      new THREE.CircleGeometry(0.042, 18),
      new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide })
    );
    tag.position.set(-0.008, 0.012, -0.068);

    parts.bolt = pullRing;
    g.add(body, topRim, botBand, botGroove, innerCap, boltCap, leverTop, leverBend, leverSide, pin, pullRing, tag);
  } else if (weaponId === 'pyro') {
    // Sleek Glass-Globe Pyro / Incendiary Grenade (matches user's uploaded reference!)
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff5f7, roughness: 0.08, metalness: 0.05,
      transparent: true, opacity: 0.42, clearcoat: 1.0, envMapIntensity: 1.6, depthWrite: false
    });
    const fuelMat = new THREE.MeshStandardMaterial({
      color: 0x6eaeb3, roughness: 0.18, metalness: 0.1,
      transparent: true, opacity: 0.65
    });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.24, metalness: 0.92, envMapIntensity: 1.45 });
    const blackCapMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.55, metalness: 0.25 });
    const accentMat = new THREE.MeshBasicMaterial({ color: 0xffb326 });

    // Outer glass sphere + inner liquid fuel half-sphere + central steel tube
    const glassGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.088, 20, 16), glassMat);
    const fuelCore = new THREE.Mesh(new THREE.SphereGeometry(0.076, 16, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), fuelMat);
    const dipTube = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.15, 8), chromeMat);
    dipTube.position.set(0, 0.01, 0);

    // Chrome base collar + burner igniter nozzle
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.056, 0.022, 16), chromeMat);
    collar.position.set(0, 0.082, 0);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.052, 14), chromeMat);
    nozzle.position.set(0, 0.114, 0);

    // Flip-open black cap tilted back-left with yellow side oval
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.052, 14), blackCapMat);
    cap.position.set(-0.052, 0.132, 0.012);
    cap.rotation.z = 0.65;
    const capDot = new THREE.Mesh(new THREE.CircleGeometry(0.014, 10), accentMat);
    capDot.position.set(-0.072, 0.136, 0.034);
    capDot.rotation.y = -0.5;

    // Silver pull ring + black circular flame medallion tag!
    const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0038, 8, 16), chromeMat);
    pullRing.position.set(0, 0.078, -0.076);
    const fc = document.createElement('canvas');
    fc.width = 128; fc.height = 128;
    const fctx = fc.getContext('2d');
    fctx.fillStyle = '#1b1d20';
    fctx.beginPath(); fctx.arc(64, 64, 60, 0, Math.PI * 2); fctx.fill();
    fctx.strokeStyle = '#ffbb2e'; fctx.lineWidth = 6;
    fctx.beginPath(); fctx.arc(64, 64, 54, 0, Math.PI * 2); fctx.stroke();
    // Yellow flame emblem
    fctx.fillStyle = '#ffbb2e';
    fctx.beginPath();
    fctx.moveTo(64, 22);
    fctx.quadraticCurveTo(96, 56, 86, 84);
    fctx.quadraticCurveTo(78, 102, 64, 102);
    fctx.quadraticCurveTo(44, 100, 42, 78);
    fctx.quadraticCurveTo(42, 54, 64, 22);
    fctx.fill();
    const tagTex = new THREE.CanvasTexture(fc);
    tagTex.colorSpace = THREE.SRGBColorSpace;
    const tagMat = new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide });
    const tag = new THREE.Mesh(new THREE.CircleGeometry(0.04, 18), tagMat);
    tag.position.set(-0.006, 0.026, -0.082);

    parts.bolt = pullRing;
    g.add(fuelCore, dipTube, glassGlobe, collar, nozzle, cap, capDot, pullRing, tag);
  } else {
    // Sleek Tactical All-Black Polymer AKM with rounded chamfered silhouette & yellow receiver accent!
    const blackPoly = new THREE.MeshStandardMaterial({ color: 0x1e2128, roughness: 0.62, metalness: 0.18, bumpMap: gripBump, bumpScale: 0.005 });
    const slateStock = new THREE.MeshStandardMaterial({ color: 0x232836, roughness: 0.54, metalness: 0.24, bumpMap: steelBump, bumpScale: 0.0025 });
    const akYellow = new THREE.MeshBasicMaterial({ color: 0xf5d01b });

    // Contoured matte-black polymer stock + rubber buttplate + sling swivel
    const buttPlate = new THREE.Mesh(roundedBoxGeo(THREE, 0.072, 0.128, 0.024, 0.008, 1), rubber);
    buttPlate.position.set(0, -0.04, 0.43);
    const stock = new THREE.Mesh(roundedBoxGeo(THREE, 0.068, 0.106, 0.29, 0.014, 2), slateStock);
    stock.position.set(0, -0.026, 0.285);
    stock.rotation.x = -0.11;
    const stockComb = new THREE.Mesh(roundedBoxGeo(THREE, 0.06, 0.024, 0.24, 0.009, 1), blackPoly);
    stockComb.position.set(0, 0.022, 0.28);
    stockComb.rotation.x = -0.06;
    const slingLoop = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 6, 10), gunMetal);
    slingLoop.position.set(0, -0.095, 0.37);

    // Gunmetal stamped receiver + smooth ribbed curved dust cover + crisp yellow rear label strip!
    const receiver = new THREE.Mesh(roundedBoxGeo(THREE, 0.076, 0.088, 0.3, 0.01, 2), darkSteel);
    receiver.position.set(0, 0.008, 0.01);
    const dustCover = new THREE.Mesh(roundedBoxGeo(THREE, 0.07, 0.042, 0.28, 0.016, 2), gunMetal);
    dustCover.position.set(0, 0.064, 0.01);
    // Yellow decal strip & rivets matching reference
    const decalL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.014, 0.085), akYellow);
    decalL.position.set(-0.036, 0.06, 0.085);
    const decalR = decalL.clone();
    decalR.position.x = 0.036;
    const rivetF = new THREE.Mesh(new THREE.BoxGeometry(0.079, 0.008, 0.008), akYellow);
    rivetF.position.set(0, 0.012, -0.11);
    const rivetR = new THREE.Mesh(new THREE.BoxGeometry(0.079, 0.008, 0.008), akYellow);
    rivetR.position.set(0, 0.004, 0.145);

    const rearSight = new THREE.Mesh(roundedBoxGeo(THREE, 0.04, 0.024, 0.06, 0.005, 1), darkSteel);
    rearSight.position.set(0, 0.088, -0.1);

    // Contoured matte-black polymer upper & lower ribbed handguards
    const handLower = new THREE.Mesh(roundedBoxGeo(THREE, 0.072, 0.058, 0.23, 0.012, 2), blackPoly);
    handLower.position.set(0, -0.004, -0.22);
    const handUpper = new THREE.Mesh(roundedBoxGeo(THREE, 0.062, 0.038, 0.195, 0.014, 2), blackPoly);
    handUpper.position.set(0, 0.046, -0.22);
    const handCap = new THREE.Mesh(roundedBoxGeo(THREE, 0.068, 0.068, 0.018, 0.005, 1), darkSteel);
    handCap.position.set(0, 0.018, -0.335);
    // Tactical grip ribs along lower handguard
    for (const rz of [-0.16, -0.20, -0.24, -0.28]) {
      const hRib = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.009, 0.016), gunMetal);
      hRib.position.set(0, -0.006, rz);
      g.add(hRib);
    }

    // Gas tube, angled gas block, slender barrel, cleaning rod, front sight tower & slant brake
    const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.26, 10), darkSteel);
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, 0.054, -0.25);
    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.068, 0.042), darkSteel);
    gasBlock.position.set(0, 0.038, -0.38);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.39, 10), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.5);
    const cleanRod = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.34, 6), gunMetal);
    cleanRod.rotation.x = Math.PI / 2;
    cleanRod.position.set(0, -0.002, -0.49);
    const slantBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.016, 0.062, 8), darkSteel);
    slantBrake.rotation.x = Math.PI / 2;
    slantBrake.position.set(0, 0.02, -0.71);
    const frontSightBase = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.072, 0.028), darkSteel);
    frontSightBase.position.set(0, 0.05, -0.62);
    const frontPin = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.028, 0.008), sightDot);
    frontPin.position.set(0, 0.088, -0.62);

    // Polymer pistol grip, trigger guard & trigger blade
    const pistolGrip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.12, 0.056), blackPoly);
    pistolGrip.position.set(0, -0.088, 0.125);
    pistolGrip.rotation.x = 0.26;
    const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.034, 0.065), darkSteel);
    tGuard.position.set(0, -0.048, 0.06);

    // Animated Charging Handle / Bolt Carrier
    const bolt = new THREE.Group();
    const boltPlate = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.034, 0.11), chrome);
    const boltKnob = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.016, 0.018), chrome);
    boltKnob.position.set(0.026, 0.0, 0.02);
    bolt.add(boltPlate, boltKnob);
    bolt.position.set(0.036, 0.042, -0.03);
    parts.bolt = bolt;
    parts.baseBoltZ = -0.03;

    // Detachable Curved Matte-Black Ribbed Banana Magazine
    const mag = new THREE.Group();
    const magTop = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.115, 0.074), blackPoly);
    magTop.rotation.x = -0.22;
    const magMid = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.112, 0.07), darkSteel);
    magMid.position.set(0, -0.092, -0.034);
    magMid.rotation.x = -0.45;
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.018, 0.074), rubber);
    magBase.position.set(0, -0.152, -0.068);
    magBase.rotation.x = -0.58;
    // Horizontal stamping ribs along mag body
    for (const ry of [-0.03, -0.07, -0.11]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.008, 0.068), gunMetal);
      rib.position.set(0, ry, ry * 0.34);
      rib.rotation.x = -0.35;
      mag.add(rib);
    }
    mag.add(magTop, magMid, magBase);
    mag.position.set(0, -0.072, -0.09);
    parts.mag = mag;
    parts.baseMagY = -0.072;

    g.add(buttPlate, stock, stockComb, slingLoop, receiver, dustCover, decalL, decalR, rivetF, rivetR, rearSight, handLower, handUpper, handCap, gasTube, gasBlock, barrel, cleanRod, slantBrake, frontSightBase, frontPin, pistolGrip, tGuard, bolt, mag);
  }

  g.userData.parts = parts;
  return g;
}

export function createViewmodels(THREE) {
  const root = new THREE.Group();
  root.position.set(0.3, -0.24, -0.44);
  const { fabricBump, gripBump } = getSharedPbrTextures(THREE);

  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.78, bumpMap: gripBump, bumpScale: 0.005 });
  const knuckleMat = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.34, metalness: 0.65, envMapIntensity: 1.3 });
  const cuffAccentMat = new THREE.MeshStandardMaterial({ color: 0x4eb8ff, roughness: 0.52, metalness: 0.25 });
  const watchMetal = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.3, metalness: 0.85, envMapIntensity: 1.4 });
  const watchFace = new THREE.MeshBasicMaterial({ color: 0x38ff8c });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9ad88, roughness: 0.72 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x2b4e7d, roughness: 0.84, bumpMap: fabricBump, bumpScale: 0.01 });

  // Right tactical operator glove with molded carbon knuckle armor & velcro wrist strap!
  const rHand = new THREE.Group();
  const rPalm = new THREE.Mesh(roundedBoxGeo(THREE, 0.094, 0.074, 0.122, 0.022, 2), gloveMat);
  const rKnuckle = new THREE.Mesh(roundedBoxGeo(THREE, 0.088, 0.022, 0.044, 0.008, 1), knuckleMat);
  rKnuckle.position.set(0, 0.036, -0.024);
  const rStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.024, 12), cuffAccentMat);
  rStrap.rotation.x = Math.PI / 2;
  rStrap.position.set(0, 0.0, 0.056);
  const rThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.04, 3, 6), gloveMat);
  rThumb.position.set(-0.048, 0.008, -0.025);
  rThumb.rotation.set(0.95, 0, -0.5);
  rHand.add(rPalm, rKnuckle, rStrap, rThumb);
  rHand.position.set(0.01, -0.085, 0.13);

  const rWrist = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.045, 4, 8), skinMat);
  rWrist.rotation.x = Math.PI / 2;
  rWrist.position.set(0.03, -0.1, 0.21);
  const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.19, 4, 10), sleeveMat);
  rArm.rotation.x = Math.PI / 2;
  rArm.position.set(0.055, -0.115, 0.35);
  rArm.rotation.z = -0.18;

  // Left support glove with knuckle guard, sculpted fingers, wrist strap & glowing dive watch!
  const lHandGroup = new THREE.Group();
  const lHand = new THREE.Mesh(roundedBoxGeo(THREE, 0.086, 0.068, 0.118, 0.02, 2), gloveMat);
  const lKnuckle = new THREE.Mesh(roundedBoxGeo(THREE, 0.08, 0.02, 0.042, 0.007, 1), knuckleMat);
  lKnuckle.position.set(0, 0.034, -0.018);
  const lStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.022, 12), cuffAccentMat);
  lStrap.rotation.x = Math.PI / 2;
  lStrap.position.set(-0.012, -0.008, 0.055);
  // Subtle tactical dive watch peeking on left wrist!
  const watchBody = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 12), watchMetal);
  watchBody.position.set(-0.042, -0.01, 0.072);
  watchBody.rotation.z = 0.65;
  const watchDial = new THREE.Mesh(new THREE.CircleGeometry(0.015, 12), watchFace);
  watchDial.position.set(-0.048, -0.005, 0.072);
  watchDial.rotation.set(-Math.PI / 2, 0.65, 0);
  const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.21, 4, 10), sleeveMat);
  lArm.position.set(-0.14, -0.085, 0.16);
  lArm.rotation.x = Math.PI / 2 + 0.24;
  lArm.rotation.z = 0.48;
  lHandGroup.add(lHand, lKnuckle, lStrap, watchBody, watchDial, lArm);
  lHandGroup.position.set(-0.04, -0.055, -0.14);

  // Crisp 3-axis starburst tactical muzzle flare (shares single material so game.js opacity fade animates all fins!)
  const muzzleMat = new THREE.MeshBasicMaterial({ color: 0xffdf6b, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), muzzleMat);
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.26, 4), muzzleMat);
    fin.rotation.x = -Math.PI / 2;
    fin.rotation.z = (i * Math.PI) / 3;
    fin.position.set(0, 0, -0.09);
    muzzle.add(fin);
  }
  // Keep crossFlash sharing exact muzzleMat so it fades identically!
  const crossFlash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.045), muzzleMat);
  crossFlash.position.z = -0.02;
  const crossFlashV = crossFlash.clone();
  crossFlashV.rotation.z = Math.PI / 2;
  muzzle.add(crossFlash, crossFlashV);
  muzzle.position.set(0, 0.025, -0.71);

  const weapons = {
    ak47: buildWeaponProp(THREE, 'ak47'),
    awp: buildWeaponProp(THREE, 'awp'),
    deagle: buildWeaponProp(THREE, 'deagle'),
    v9s: buildWeaponProp(THREE, 'v9s'),
    m11: buildWeaponProp(THREE, 'm11'),
    p90: buildWeaponProp(THREE, 'p90'),
    fcar: buildWeaponProp(THREE, 'fcar'),
    lewis: buildWeaponProp(THREE, 'lewis'),
    lh1: buildWeaponProp(THREE, 'lh1'),
    shotgun: buildWeaponProp(THREE, 'shotgun'),
    sa1216: buildWeaponProp(THREE, 'sa1216'),
    knife: (() => {
      const wrap = new THREE.Group();
      const skins = {};
      const sharedMats = {
        gunMetal: new THREE.MeshStandardMaterial({ color: 0x262b31, roughness: 0.38, metalness: 0.82, envMapIntensity: 1.25 }),
        darkSteel: new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.42, metalness: 0.86, envMapIntensity: 1.2 }),
        chrome: new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.22, metalness: 0.94, envMapIntensity: 1.45 }),
        rubber: new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.95, metalness: 0.0 }),
        brass: new THREE.MeshStandardMaterial({ color: 0xc29a48, roughness: 0.32, metalness: 0.9 })
      };
      skins.batwing = buildWeaponProp(THREE, 'knife');
      for (const s of KNIFE_SKINS) {
        if (s.id === 'batwing') continue;
        skins[s.id] = buildKnifeSkinMesh(THREE, s.id, sharedMats);
      }
      Object.values(skins).forEach(m => { m.visible = false; wrap.add(m); });
      skins.batwing.visible = true;
      wrap.userData.parts = { mag: null, bolt: null, slide: null, breakHinge: null, shells: null, lever: null };
      wrap.userData.skins = skins;
      return wrap;
    })(),
    he: buildWeaponProp(THREE, 'he'),
    flash: buildWeaponProp(THREE, 'flash'),
    smoke: buildWeaponProp(THREE, 'smoke'),
    pyro: buildWeaponProp(THREE, 'pyro')
  };

  Object.values(weapons).forEach(w => { w.visible = false; root.add(w); });
  weapons.ak47.visible = true;
  // Upright diagonal CS-style dagger combat grip seated right inside the right hand!
  weapons.knife.position.set(0.0, -0.025, 0.085);
  weapons.knife.rotation.set(0.98, 0.32, -0.48);

  root.add(rHand, rWrist, rArm, lHandGroup, muzzle);

  let activeId = 'ak47';
  const baseLPos = { x: -0.04, y: -0.055, z: -0.14 };

  return {
    root,
    weapons,
    muzzle,
    sleeveMat,
    setWeapon(id) {
      activeId = id;
      Object.entries(weapons).forEach(([k, m]) => (m.visible = k === id));
      // Adjust right hand cleanly around dagger hilt vs rifle grip
      if (id === 'knife') {
        rHand.position.set(0.005, -0.062, 0.112);
        rHand.rotation.set(-0.22, 0.12, -0.25);
        rWrist.position.set(0.028, -0.095, 0.195);
        rArm.position.set(0.055, -0.115, 0.34);
      } else {
        rHand.position.set(0.01, -0.085, 0.13);
        rHand.rotation.set(0, 0, 0);
        rWrist.position.set(0.03, -0.1, 0.21);
        rArm.position.set(0.055, -0.115, 0.35);
      }
      if (id === 'awp') {
        muzzle.position.set(0, 0.025, -0.94);
        baseLPos.x = -0.04; baseLPos.y = -0.06; baseLPos.z = -0.16;
      } else if (id === 'deagle') {
        muzzle.position.set(0, 0.045, -0.22);
        baseLPos.x = -0.03; baseLPos.y = -0.09; baseLPos.z = 0.08;
      } else if (id === 'v9s') {
        muzzle.position.set(0, 0.018, -0.39);
        baseLPos.x = -0.025; baseLPos.y = -0.08; baseLPos.z = 0.07;
      } else if (id === 'm11') {
        muzzle.position.set(0, 0.02, -0.49);
        baseLPos.x = -0.028; baseLPos.y = -0.068; baseLPos.z = -0.14;
      } else if (id === 'p90') {
        muzzle.position.set(0, 0.022, -0.33);
        baseLPos.x = -0.032; baseLPos.y = -0.055; baseLPos.z = -0.12;
      } else if (id === 'fcar') {
        muzzle.position.set(0, 0.028, -0.63);
        baseLPos.x = -0.034; baseLPos.y = -0.052; baseLPos.z = -0.2;
      } else if (id === 'lewis') {
        muzzle.position.set(0, 0.025, -0.75);
        baseLPos.x = -0.04; baseLPos.y = -0.05; baseLPos.z = -0.28;
      } else if (id === 'lh1') {
        muzzle.position.set(0, 0.026, -0.73);
        baseLPos.x = -0.032; baseLPos.y = -0.05; baseLPos.z = -0.26;
      } else if (id === 'shotgun') {
        muzzle.position.set(0, 0.032, -0.48);
        baseLPos.x = -0.032; baseLPos.y = -0.042; baseLPos.z = -0.18;
      } else if (id === 'sa1216') {
        muzzle.position.set(0, 0.036, -0.66);
        baseLPos.x = -0.036; baseLPos.y = -0.052; baseLPos.z = -0.26;
      } else if (id === 'knife' || id === 'he' || id === 'flash' || id === 'smoke' || id === 'pyro') {
        muzzle.position.set(0, 0, -0.35);
        lHandGroup.visible = false;
        return;
      } else {
        muzzle.position.set(0, 0.022, -0.71);
        baseLPos.x = -0.04; baseLPos.y = -0.055; baseLPos.z = -0.14;
      }
      lHandGroup.visible = true;
      lHandGroup.position.set(baseLPos.x, baseLPos.y, baseLPos.z);
    },
    setTeam(team) {
      sleeveMat.color.setHex(team === 'CT' ? 0x2b4e7d : 0x8f622c);
      cuffAccentMat.color.setHex(team === 'CT' ? 0x4eb8ff : 0xffad3d);
    },
    setKnifeSkin(skinId) {
      const skins = weapons.knife?.userData?.skins;
      if (!skins) return;
      const chosen = skins[skinId] ? skinId : 'batwing';
      Object.entries(skins).forEach(([k, m]) => { m.visible = k === chosen; });
    },
    // Procedural reload, recoil blowback, draw, knife slash, walk & turn sway animation!
    animate({
      reloadP = 0, isReloading = false, kick = 0, drawP = 1, slashP = 0, inspectP = 0,
      swayX = 0, swayY = 0, turnRoll = 0, strafeTilt = 0, landDip = 0, breath = 0
    }) {
      const wMesh = weapons[activeId];
      const parts = wMesh.userData.parts;

      // Reset moving parts cleanly
      if (parts.mag) {
        parts.mag.position.y = parts.baseMagY;
        parts.mag.rotation.z = 0;
        parts.mag.visible = true;
      }
      if (parts.bolt) parts.bolt.position.z = parts.baseBoltZ + kick * 0.9;
      if (parts.slide) parts.slide.position.z = parts.baseSlideZ + kick * 0.85;
      if (parts.breakHinge) parts.breakHinge.rotation.x = 0;
      if (parts.lever) parts.lever.rotation.y = 0;
      if (parts.shells) { parts.shells.visible = false; parts.shells.position.z = 0; }

      // Default stance + draw lift + turning lag/inertia + strafe bank
      const drawDrop = (1 - drawP) * (1 - drawP) * -0.28;
      let rotX = (1 - drawP) * -0.45 + kick * 1.4 + swayY * 0.85;
      let rotY = swayX * 1.15;
      let rotZ = turnRoll + strafeTilt;
      let posOffsetY = drawDrop + landDip + breath * 0.008;
      let posOffsetX = swayX * 0.35;

      // Knife diagonal combat slash
      if (activeId === 'knife' && slashP > 0) {
        const s = Math.sin(slashP * Math.PI);
        rotX -= s * 0.42;
        rotY += s * 1.15;
        rotZ -= s * 0.78;
        posOffsetX -= s * 0.2;
        posOffsetY += s * 0.06;
      }

      // Break-action double-barrel shotgun reload choreography!
      if (isReloading && parts.breakHinge) {
        if (reloadP < 0.2) {
          const t = reloadP / 0.2;
          parts.lever.rotation.y = -t * 0.55;
          parts.breakHinge.rotation.x = -t * 0.68;
          rotX = t * 0.22;
          rotZ = t * 0.16;
          if (parts.shells) parts.shells.visible = t > 0.45;
          lHandGroup.position.set(baseLPos.x, baseLPos.y - t * 0.12, baseLPos.z + t * 0.08);
        } else if (reloadP < 0.46) {
          // Eject spent red/brass shells backward out of twin chambers
          const t = (reloadP - 0.2) / 0.26;
          parts.lever.rotation.y = -0.55;
          parts.breakHinge.rotation.x = -0.68;
          rotX = 0.22;
          rotZ = 0.16;
          if (parts.shells) {
            parts.shells.visible = t < 0.85;
            parts.shells.position.z = t * 0.22;
          }
          lHandGroup.position.set(baseLPos.x, baseLPos.y - 0.12 - t * 0.1, baseLPos.z + 0.08);
        } else if (reloadP < 0.74) {
          // Load 2 fresh shells forward into open breech
          const t = (reloadP - 0.46) / 0.28;
          parts.lever.rotation.y = -0.55;
          parts.breakHinge.rotation.x = -0.68;
          rotX = 0.22 + Math.sin(t * Math.PI) * 0.05;
          rotZ = 0.16;
          if (parts.shells) {
            parts.shells.visible = true;
            parts.shells.position.z = (1 - t) * 0.2;
          }
          lHandGroup.position.set(baseLPos.x, baseLPos.y - 0.22 + t * 0.12, baseLPos.z + 0.14 - t * 0.08);
        } else if (reloadP < 0.9) {
          // Snap twin barrels shut!
          const t = (reloadP - 0.74) / 0.16;
          parts.lever.rotation.y = -0.55 * (1 - t);
          parts.breakHinge.rotation.x = -0.68 * (1 - t);
          rotX = 0.22 * (1 - t) - Math.sin(t * Math.PI) * 0.08;
          rotZ = 0.16 * (1 - t);
          if (parts.shells) parts.shells.visible = t < 0.35;
          lHandGroup.position.set(baseLPos.x, baseLPos.y - 0.1 * (1 - t), baseLPos.z + 0.06 * (1 - t));
        } else {
          lHandGroup.position.set(baseLPos.x, baseLPos.y, baseLPos.z);
        }
      } else if (isReloading && parts.mag) {
        if (reloadP < 0.2) {
          // 1. Tilt weapon inward to expose mag well
          const t = reloadP / 0.2;
          rotZ = t * 0.42;
          rotX = t * 0.14;
          posOffsetY = -t * 0.04;
          lHandGroup.position.set(baseLPos.x, baseLPos.y - t * 0.09, baseLPos.z + t * 0.05);
        } else if (reloadP < 0.46) {
          // 2. Pull mag out (upward for P90 top-mag, downward for standard guns)
          const t = (reloadP - 0.2) / 0.26;
          rotZ = 0.42;
          rotX = 0.14 + Math.sin(t * Math.PI) * 0.06;
          posOffsetY = -0.04;
          if (parts.topMag) {
            parts.mag.position.y = parts.baseMagY + t * 0.2;
            parts.mag.rotation.z = t * 0.14;
            lHandGroup.position.set(baseLPos.x, baseLPos.y + t * 0.18, baseLPos.z + 0.04);
          } else {
            parts.mag.position.y = parts.baseMagY - t * 0.28;
            parts.mag.rotation.z = -t * 0.22;
            lHandGroup.position.set(baseLPos.x, baseLPos.y - 0.09 - t * 0.18, baseLPos.z + 0.05);
          }
          if (t > 0.88) parts.mag.visible = false;
        } else if (reloadP < 0.72) {
          // 3. Insert fresh mag
          const t = (reloadP - 0.46) / 0.26;
          rotZ = 0.42;
          rotX = 0.14;
          posOffsetY = -0.04 + (t > 0.88 ? Math.sin(((t - 0.88) / 0.12) * Math.PI) * 0.025 : 0);
          if (parts.topMag) {
            parts.mag.position.y = parts.baseMagY + (1 - t) * 0.2;
            parts.mag.rotation.z = (1 - t) * 0.14;
            lHandGroup.position.set(baseLPos.x, baseLPos.y + (1 - t) * 0.18, baseLPos.z + 0.04);
          } else {
            parts.mag.position.y = parts.baseMagY - (1 - t) * 0.28;
            parts.mag.rotation.z = -(1 - t) * 0.22;
            lHandGroup.position.set(baseLPos.x, baseLPos.y - 0.27 + t * 0.18, baseLPos.z + 0.05);
          }
        } else if (reloadP < 0.9) {
          // 4. Rack charging handle / bolt / slide
          const t = (reloadP - 0.72) / 0.18;
          const pull = Math.sin(t * Math.PI);
          rotZ = 0.42 * (1 - t * 0.65);
          rotX = 0.14 + pull * 0.08;
          posOffsetY = -0.04 * (1 - t);
          if (parts.bolt) parts.bolt.position.z = parts.baseBoltZ + pull * 0.11;
          if (parts.slide) parts.slide.position.z = parts.baseSlideZ + pull * 0.09;
          lHandGroup.position.set(baseLPos.x + pull * 0.05, baseLPos.y + pull * 0.04, baseLPos.z + pull * 0.08);
        } else {
          // 5. Return smoothly to ready aim
          const t = (reloadP - 0.9) / 0.1;
          rotZ = 0.42 * 0.35 * (1 - t);
          rotX = 0.14 * (1 - t);
          lHandGroup.position.set(baseLPos.x, baseLPos.y, baseLPos.z);
        }
      } else if (activeId !== 'knife') {
        lHandGroup.position.set(baseLPos.x, baseLPos.y, baseLPos.z);
      }

      // CS-style Weapon Inspect choreography ([F] key) — guns, bat-wing dagger & grenades!
      if (!isReloading && inspectP > 0 && slashP === 0) {
        const smooth = (t) => t * t * (3 - 2 * t);
        if (activeId === 'knife') {
          // Raise dagger & gracefully twirl to showcase bat-wing guard, emerald fuller & jade grip
          const env = inspectP < 0.16 ? smooth(inspectP / 0.16) : (inspectP > 0.84 ? smooth((1 - inspectP) / 0.16) : 1);
          rotX += env * 0.24;
          rotY += env * 0.45 + Math.sin(inspectP * Math.PI * 2) * 0.95 * env;
          rotZ += env * 0.38 + Math.sin(inspectP * Math.PI * 4) * 0.12 * env;
          posOffsetX -= env * 0.12;
          posOffsetY += env * 0.085;
        } else if (activeId === 'he' || activeId === 'flash' || activeId === 'smoke' || activeId === 'pyro') {
          // Lift grenade & roll left/right to admire medallion tag & inner core
          const env = inspectP < 0.18 ? smooth(inspectP / 0.18) : (inspectP > 0.82 ? smooth((1 - inspectP) / 0.18) : 1);
          rotX += env * 0.22;
          rotY += Math.sin(inspectP * Math.PI * 2) * 1.15 * env;
          rotZ += Math.cos(inspectP * Math.PI * 2) * 0.22 * env;
          posOffsetX -= env * 0.11;
          posOffsetY += env * 0.06;
        } else {
          // Two-sided rifle/SMG/pistol showcase: left flank decal -> flip right flank bolt/port -> return
          let side = 0;
          let lift = 0;
          if (inspectP < 0.18) {
            const t = smooth(inspectP / 0.18);
            side = t;
            lift = t;
          } else if (inspectP < 0.44) {
            side = 1 + Math.sin(((inspectP - 0.18) / 0.26) * Math.PI) * 0.08;
            lift = 1;
          } else if (inspectP < 0.64) {
            const t = smooth((inspectP - 0.44) / 0.20);
            side = 1 - t * 2.0;
            lift = 1;
          } else if (inspectP < 0.82) {
            side = -1 - Math.sin(((inspectP - 0.64) / 0.18) * Math.PI) * 0.06;
            lift = 1;
          } else {
            const t = smooth((inspectP - 0.82) / 0.18);
            side = -1 * (1 - t);
            lift = 1 - t;
          }
          rotY += side * 0.82;
          rotZ += side * 0.32;
          rotX += lift * 0.16;
          posOffsetX -= lift * 0.085;
          posOffsetY += lift * 0.055;
        }
      }

      root.rotation.set(rotX, rotY, rotZ);
      root.position.x += posOffsetX;
      root.position.y += posOffsetY;
    }
  };
}

let ctVariantCounter = 0;
let tVariantCounter = 0;

function makeCamoTexture(THREE, base, colors) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 64, 64);
  const spots = [
    [12, 10, 16, 10], [42, 16, 18, 11], [22, 34, 20, 12], [50, 44, 16, 10],
    [8, 52, 18, 10], [32, 54, 14, 9], [54, 8, 12, 9], [6, 28, 14, 10], [38, 30, 14, 9]
  ];
  spots.forEach(([x, y, w, h], i) => {
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.65, h * 0.6, 0.45, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDesertCamoTexture(THREE) {
  return makeCamoTexture(THREE, '#c4ae86', ['#6b5538', '#4a3c2a', '#8d7550', '#52432e']);
}

function buildM4Prop(THREE) {
  const g = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.42, metalness: 0.78 });
  const gunM = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.36, metalness: 0.84 });
  const rec = new THREE.Mesh(roundedBoxGeo(THREE, 0.068, 0.088, 0.28, 0.012, 1), gunM);
  const carry = new THREE.Mesh(roundedBoxGeo(THREE, 0.042, 0.036, 0.16, 0.008, 1), black);
  carry.position.set(0, 0.062, 0.01);
  const stock = new THREE.Mesh(roundedBoxGeo(THREE, 0.056, 0.095, 0.22, 0.012, 1), black);
  stock.position.set(0, -0.012, 0.24);
  const hand = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), black);
  hand.rotation.x = Math.PI / 2;
  hand.position.set(0, 0.008, -0.24);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.28, 10), black);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.014, -0.46);
  const fsight = new THREE.Mesh(roundedBoxGeo(THREE, 0.018, 0.06, 0.025, 0.004, 1), black);
  fsight.position.set(0, 0.045, -0.38);
  const mag = new THREE.Mesh(roundedBoxGeo(THREE, 0.038, 0.15, 0.066, 0.008, 1), black);
  mag.position.set(0, -0.09, -0.08);
  mag.rotation.x = -0.18;
  g.add(rec, carry, stock, hand, barrel, fsight, mag);
  return g;
}

export function createCharacterMesh(THREE, team, variant = null) {
  const isCT = team === 'CT';
  const group = new THREE.Group();

  // 4 iconic CS 1.6 CT factions & 4 iconic CS 1.6 T factions matching both reference images!
  const ctFactions = [
    { name: 'SAS',  uniform: 0x262c34, pant: 0x21262d, vest: 0x16191e, pouch: 0x1d2128, helm: 0x1d2228, camo: false, gasMask: true,  groinPad: false, bareArms: false, hasVest: true, hasHolster: true, skin: 0xe0b692, boot: 0x141618 },
    { name: 'GSG9', uniform: 0x2c487d, pant: 0x253e6d, vest: 0x171a1f, pouch: 0x22262d, helm: 0xc2ab82, camo: true,  gasMask: false, groinPad: true,  bareArms: false, hasVest: true, hasHolster: true, skin: 0xe0b692, boot: 0x141618 },
    { name: 'GIGN', uniform: 0x2c456e, pant: 0x253b5e, vest: 0x252a30, pouch: 0x323840, helm: 0x181b1f, camo: false, gasMask: false, groinPad: false, bareArms: false, hasVest: true, hasHolster: true, skin: 0xe0b692, boot: 0x141618 },
    { name: 'SEAL', uniform: 0x3a472e, pant: 0x313c27, vest: 0x191c18, pouch: 0x252924, helm: 0x242820, camo: false, gasMask: false, groinPad: false, bareArms: false, hasVest: true, hasHolster: true, skin: 0xb6825c, boot: 0x141618 }
  ];
  const tFactions = [
    { name: 'PHOENIX',  uniform: 0x1c284a, pant: 0xc6c9cc, pantCamo: 'urban',    topCamo: null,   vest: 0x16181c, pouch: 0x25282e, groinPad: false, bareArms: true,  hasVest: true,  hasHolster: true,  skin: 0xd9a882, boot: 0x141618 },
    { name: 'LEET',     uniform: 0x4b5c2a, pant: 0x7c6030, pantCamo: null,       topCamo: null,   vest: 0x3f4e22, pouch: 0x35401d, groinPad: false, bareArms: false, hasVest: false, hasHolster: true,  skin: 0xc99660, boot: 0x45301a },
    { name: 'GUERILLA', uniform: 0x494d28, pant: 0x766232, pantCamo: 'woodland', topCamo: null,   vest: 0x1a1c16, pouch: 0x2b2e22, groinPad: false, bareArms: true,  hasVest: true,  hasHolster: false, skin: 0xdba57e, boot: 0x141618 },
    { name: 'ARCTIC',   uniform: 0xd8dcde, pant: 0xd8dcde, pantCamo: 'snow',     topCamo: 'snow', vest: 0x2c3034, pouch: 0x3c4146, groinPad: false, bareArms: false, hasVest: true,  hasHolster: false, skin: 0xe0b692, boot: 0x141618 }
  ];
  const facList = isCT ? ctFactions : tFactions;
  const fIdx = (variant !== null ? variant : (isCT ? ctVariantCounter++ : tVariantCounter++)) % facList.length;
  const fac = facList[fIdx];

  const topTex = fac.topCamo === 'snow' ? makeCamoTexture(THREE, '#dfe2e5', ['#8a9096', '#2a2d30', '#b4b8bc']) : null;
  const pantTex = fac.pantCamo === 'urban'
    ? makeCamoTexture(THREE, '#cfd2d6', ['#72767c', '#26292d', '#9a9ea4'])
    : fac.pantCamo === 'woodland'
      ? makeCamoTexture(THREE, '#7c6838', ['#3b361a', '#4f401f', '#5c5928'])
      : fac.pantCamo === 'snow'
        ? makeCamoTexture(THREE, '#dfe2e5', ['#8a9096', '#2a2d30', '#b4b8bc'])
        : null;

  const { fabricBump, gripBump } = getSharedPbrTextures(THREE);
  const uniformMat = new THREE.MeshStandardMaterial({ color: topTex ? 0xffffff : fac.uniform, map: topTex, roughness: 0.84, bumpMap: fabricBump, bumpScale: 0.014 });
  const vestMat = new THREE.MeshStandardMaterial({ color: fac.vest, roughness: 0.72, metalness: 0.18, bumpMap: fabricBump, bumpScale: 0.016 });
  const pouchMat = new THREE.MeshStandardMaterial({ color: fac.pouch, roughness: 0.76, bumpMap: fabricBump, bumpScale: 0.012 });
  const pantMat = new THREE.MeshStandardMaterial({ color: pantTex ? 0xffffff : fac.pant, map: pantTex, roughness: 0.86, bumpMap: fabricBump, bumpScale: 0.013 });
  const bootMat = new THREE.MeshStandardMaterial({ color: fac.boot, roughness: 0.58, metalness: 0.18, bumpMap: gripBump, bumpScale: 0.008 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.96, metalness: 0.02 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.72, bumpMap: gripBump, bumpScale: 0.008 });
  const teamPatchMat = new THREE.MeshStandardMaterial({ color: isCT ? 0x4eb8ff : 0xffad3d, roughness: 0.45, emissive: isCT ? 0x124870 : 0x6b3a08, emissiveIntensity: 0.35 });
  const skinMat = new THREE.MeshStandardMaterial({ color: fac.skin, roughness: 0.74 });
  const balaMat = new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.9, bumpMap: fabricBump, bumpScale: 0.01 });
  const lensGlass = new THREE.MeshPhysicalMaterial({ color: 0x182b3a, roughness: 0.06, metalness: 0.7, clearcoat: 1.0, envMapIntensity: 1.65 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x444b54, roughness: 0.3, metalness: 0.86, envMapIntensity: 1.4 });

  // Pelvis / Hips pivot
  const hips = new THREE.Group();
  hips.position.y = 0.76;
  group.add(hips);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.095, 14), bootMat);
  belt.scale.set(1.0, 1.0, 0.62);
  const buckle = new THREE.Mesh(roundedBoxGeo(THREE, 0.11, 0.075, 0.05, 0.015, 1), rimMat);
  buckle.position.set(0, 0, -0.17);
  // Belt-mounted dump pouch & twin utility/flash canisters for authentic tactical silhouette!
  const dumpPouch = new THREE.Mesh(roundedBoxGeo(THREE, 0.16, 0.16, 0.09, 0.025, 1), pouchMat);
  dumpPouch.position.set(-0.23, -0.05, 0.14);
  const can1 = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.12, 8), rimMat);
  can1.position.set(-0.27, 0.01, -0.05);
  const can2 = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.12, 8), rimMat);
  can2.position.set(-0.24, 0.01, -0.13);
  hips.add(belt, buckle, dumpPouch, can1, can2);

  if (isCT && fac.groinPad) {
    const pad = new THREE.Mesh(roundedBoxGeo(THREE, 0.24, 0.24, 0.08, 0.04, 2), vestMat);
    pad.position.set(0, -0.12, -0.17);
    hips.add(pad);
  }

  // Upper body pivot (independent turn twist, strafe lean & forward run tilt!)
  const upperBody = new THREE.Group();
  upperBody.position.y = 0.04;
  hips.add(upperBody);

  // Smooth rounded athletic torso & contoured modular tactical vest
  const torso = new THREE.Mesh(roundedBoxGeo(THREE, 0.54, 0.64, 0.3, 0.075, 2), uniformMat);
  torso.position.y = 0.32;
  torso.castShadow = true;

  const vest = new THREE.Mesh(roundedBoxGeo(THREE, 0.59, 0.52, 0.36, 0.065, 2), vestMat);
  vest.position.y = 0.33;
  vest.castShadow = true;
  vest.visible = fac.hasVest;

  const vestBack = new THREE.Mesh(roundedBoxGeo(THREE, 0.54, 0.44, 0.09, 0.03, 1), pouchMat);
  vestBack.position.set(0, 0.35, 0.19);
  vestBack.visible = fac.hasVest;

  // Chest MOLLE magazine pouches + team ID chevron patch + webbing strips!
  if (fac.hasVest) {
    for (const px of [-0.16, 0, 0.16]) {
      const p = new THREE.Mesh(roundedBoxGeo(THREE, 0.12, 0.17, 0.075, 0.018, 1), pouchMat);
      p.position.set(px, 0.21, -0.19);
      upperBody.add(p);
    }
    for (const wy of [0.36, 0.44]) {
      const web = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.02), bootMat);
      web.position.set(0, wy, -0.184);
      upperBody.add(web);
    }
    // Team ID Velcro Patch on chest (instant CT blue / T amber recognition!)
    const chestPatch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.052, 0.022), teamPatchMat);
    chestPatch.position.set(0, 0.46, -0.186);
    upperBody.add(chestPatch);
    // Rear tactical pack + whip radio antenna on CTs!
    const pack = new THREE.Mesh(roundedBoxGeo(THREE, 0.36, 0.34, 0.13, 0.035, 1), vestMat);
    pack.position.set(0, 0.34, 0.25);
    upperBody.add(pack);
    if (isCT) {
      const radio = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.05), bootMat);
      radio.position.set(-0.16, 0.48, 0.24);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.34, 6), bootMat);
      antenna.position.set(-0.16, 0.68, 0.24);
      antenna.rotation.x = -0.1;
      upperBody.add(radio, antenna);
    }
  }
  // Curved shoulder straps (when wearing vest)
  const strapL = new THREE.Mesh(roundedBoxGeo(THREE, 0.1, 0.22, 0.37, 0.025, 1), bootMat);
  strapL.position.set(-0.18, 0.56, 0);
  strapL.visible = fac.hasVest;
  const strapR = strapL.clone();
  strapR.position.x = 0.18;
  strapR.visible = fac.hasVest;
  // High collar (tactical vests & Arctic hoodie)
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.12, 12), isCT ? balaMat : uniformMat);
  collar.position.y = 0.66;

  // Smooth rounded shoulder domes / pauldrons with team-colored sleeve ID patches!
  const shL = new THREE.Mesh(new THREE.SphereGeometry(0.128, 10, 8), uniformMat);
  shL.scale.set(0.95, 0.9, 1.05);
  shL.position.set(-0.32, 0.52, -0.02);
  const shPatchL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.062, 0.088), teamPatchMat);
  shPatchL.position.set(-0.435, 0.49, -0.02);
  const shR = shL.clone();
  shR.position.x = 0.32;
  const shPatchR = shPatchL.clone();
  shPatchR.position.x = 0.435;
  upperBody.add(shPatchL, shPatchR);

  // Smooth curved capsule arms (bare forearms on Phoenix & Guerilla!) + rounded gloved hands
  const armMat = fac.bareArms ? skinMat : uniformMat;
  const sleeveMatArm = (fac.name === 'PHOENIX') ? uniformMat : armMat;
  const armL = new THREE.Group();
  armL.position.set(-0.32, 0.48, -0.02);
  const uArmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.16, 4, 8), sleeveMatArm);
  uArmL.position.set(0, -0.1, -0.12);
  uArmL.rotation.x = 0.9;
  const fArmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.16, 4, 8), armMat);
  fArmL.position.set(0.15, -0.12, -0.34);
  fArmL.rotation.set(1.45, 0, -0.58);
  const elbowL = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 6), bootMat);
  elbowL.position.set(0.02, -0.15, -0.22);
  const gHandL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), gloveMat);
  gHandL.scale.set(0.95, 0.85, 1.1);
  gHandL.position.set(0.24, -0.12, -0.46);
  armL.add(uArmL, elbowL, fArmL, gHandL);

  const armR = new THREE.Group();
  armR.position.set(0.32, 0.48, -0.02);
  const uArmR = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.16, 4, 8), sleeveMatArm);
  uArmR.position.set(0, -0.1, -0.1);
  uArmR.rotation.x = 0.85;
  const elbowR = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 6), bootMat);
  elbowR.position.set(-0.02, -0.14, -0.19);
  const fArmR = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.15, 4, 8), armMat);
  fArmR.position.set(-0.04, -0.12, -0.26);
  fArmR.rotation.set(1.48, 0, 0.16);
  const gHandR = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), gloveMat);
  gHandR.scale.set(0.95, 0.85, 1.1);
  gHandR.position.set(-0.06, -0.13, -0.36);
  armR.add(uArmR, elbowR, fArmR, gHandR);

  // Smooth rounded anatomical head with authentic CS faction headgear!
  const head = new THREE.Group();
  head.position.y = 0.88;

  if (isCT) {
    const cranium = new THREE.Mesh(new THREE.CapsuleGeometry(0.168, 0.085, 5, 12), balaMat);
    cranium.castShadow = true;
    head.add(cranium);

    if (fac.gasMask) {
      // Iconic SAS twin-round gas mask + snout + side filter canister!
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.195, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), uniformMat);
      hood.position.set(0, 0.04, 0.01);
      const lensGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.04, 14);
      const rimGeo = new THREE.TorusGeometry(0.068, 0.012, 6, 14);
      for (const lx of [-0.085, 0.085]) {
        const l = new THREE.Mesh(lensGeo, lensGlass);
        l.rotation.x = Math.PI / 2;
        l.position.set(lx, 0.03, -0.175);
        const r = new THREE.Mesh(rimGeo, rimMat);
        r.position.set(lx, 0.03, -0.195);
        head.add(l, r);
      }
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 0.11, 12), balaMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, -0.075, -0.2);
      const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.09, 12), rimMat);
      canister.rotation.z = Math.PI / 2;
      canister.position.set(-0.14, -0.09, -0.16);
      head.add(hood, snout, canister);
    } else {
      // Visible eye-strip skin inside balaclava cutout (GSG-9, GIGN, SEAL)
      const eyes = new THREE.Mesh(roundedBoxGeo(THREE, 0.23, 0.082, 0.06, 0.02, 1), skinMat);
      eyes.position.set(0, 0.035, -0.156);
      const brow = new THREE.Mesh(roundedBoxGeo(THREE, 0.24, 0.024, 0.06, 0.008, 1), balaMat);
      brow.position.set(0, 0.068, -0.162);
      head.add(eyes, brow);

      if (fac.name === 'GSG9') {
        const camoMat = new THREE.MeshStandardMaterial({ map: makeDesertCamoTexture(THREE), roughness: 0.72 });
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.215, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.58), camoMat);
        helmet.position.set(0, 0.05, 0.01);
        const goggleStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.216, 0.216, 0.06, 14), bootMat);
        goggleStrap.position.set(0, 0.09, 0.0);
        const goggles = new THREE.Mesh(roundedBoxGeo(THREE, 0.31, 0.092, 0.09, 0.028, 2), lensGlass);
        goggles.position.set(0, 0.095, -0.185);
        // Comms headset earcups + boom mic
        const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.048, 10), rimMat);
        cupL.rotation.z = Math.PI / 2;
        cupL.position.set(-0.195, -0.005, 0.01);
        const cupR = cupL.clone();
        cupR.position.x = 0.195;
        const micBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 6), bootMat);
        micBoom.rotation.x = Math.PI / 2;
        micBoom.rotation.z = -0.38;
        micBoom.position.set(-0.14, -0.065, -0.09);
        head.add(helmet, goggleStrap, goggles, cupL, cupR, micBoom);
      } else if (fac.name === 'SEAL') {
        const helmMat = new THREE.MeshStandardMaterial({ color: fac.helm, roughness: 0.7 });
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.6), helmMat);
        helmet.position.set(0, 0.045, 0.01);
        const nvgMount = new THREE.Mesh(roundedBoxGeo(THREE, 0.11, 0.06, 0.06, 0.015, 1), bootMat);
        nvgMount.position.set(0, 0.14, -0.2);
        const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.048, 10), rimMat);
        cupL.rotation.z = Math.PI / 2;
        cupL.position.set(-0.198, -0.005, 0.01);
        const cupR = cupL.clone();
        cupR.position.x = 0.198;
        head.add(helmet, nvgMount, cupL, cupR);
      }
      // GIGN wears the clean iconic rounded black balaclava!
    }
  } else {
    // 4 iconic smooth-rounded Terrorist headgears!
    if (fac.name === 'PHOENIX' || fac.name === 'ARCTIC') {
      const cranium = new THREE.Mesh(new THREE.CapsuleGeometry(0.168, 0.085, 5, 12), balaMat);
      cranium.castShadow = true;
      const eyes = new THREE.Mesh(roundedBoxGeo(THREE, 0.23, 0.082, 0.06, 0.02, 1), skinMat);
      eyes.position.set(0, 0.035, -0.156);
      const brow = new THREE.Mesh(roundedBoxGeo(THREE, 0.24, 0.024, 0.06, 0.008, 1), balaMat);
      brow.position.set(0, 0.068, -0.162);
      head.add(cranium, eyes, brow);
      if (fac.name === 'ARCTIC') {
        const hoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 8, 14), uniformMat);
        hoodCollar.rotation.x = Math.PI / 2;
        hoodCollar.position.set(0, -0.15, 0.03);
        head.add(hoodCollar);
      }
    } else if (fac.name === 'LEET') {
      const hairMat = new THREE.MeshStandardMaterial({ color: 0x241d15, roughness: 0.9 });
      const skull = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.082, 5, 12), skinMat);
      skull.castShadow = true;
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
      hair.position.set(0, 0.075, 0.015);
      const shades = new THREE.Mesh(roundedBoxGeo(THREE, 0.28, 0.072, 0.065, 0.022, 1), bootMat);
      shades.position.set(0, 0.04, -0.155);
      head.add(skull, hair, shades);
    } else {
      // GUERILLA: smooth head + rounded hair + wrapped red bandana + subtle stubble!
      const hairMat = new THREE.MeshStandardMaterial({ color: 0x221b14, roughness: 0.9 });
      const redMat = new THREE.MeshStandardMaterial({ color: 0xc42820, roughness: 0.78 });
      const skull = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.082, 5, 12), skinMat);
      skull.castShadow = true;
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
      hair.position.set(0, 0.075, 0.015);
      const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.184, 0.085, 14), redMat);
      bandana.position.set(0, 0.098, 0);
      const stubble = new THREE.Mesh(new THREE.SphereGeometry(0.168, 12, 8, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42), hairMat);
      stubble.position.set(0, -0.04, -0.015);
      head.add(skull, hair, bandana, stubble);
    }
  }

  const bombPack = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.24, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x556028, roughness: 0.7 })
  );
  bombPack.position.set(0, 0.34, 0.24);
  const bombLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xff2222 })
  );
  bombLed.position.set(0, 0.04, 0.08);
  bombPack.add(bombLed);
  bombPack.visible = false;

  const gun = isCT ? buildM4Prop(THREE) : buildWeaponProp(THREE, 'ak47');
  gun.position.set(0.22, 0.37, -0.4);
  gun.scale.setScalar(0.95);

  upperBody.add(torso, vest, vestBack, strapL, strapR, collar, shL, shR, armL, armR, head, bombPack, gun);

  // Smooth knee-jointed articulated legs with rounded knee pads, holster & combat boots!
  function makeLeg(x, hasHolster) {
    const hip = new THREE.Group();
    hip.position.set(x, -0.02, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.16, 4, 10), pantMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    hip.add(thigh);

    if (fac.hasHolster && hasHolster) {
      const hStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.045, 10), bootMat);
      hStrap.position.y = -0.18;
      const holster = new THREE.Mesh(roundedBoxGeo(THREE, 0.075, 0.19, 0.11, 0.018, 1), bootMat);
      holster.position.set(0.14, -0.18, 0.0);
      const pistolButt = new THREE.Mesh(roundedBoxGeo(THREE, 0.055, 0.07, 0.09, 0.012, 1), rimMat);
      pistolButt.position.set(0.14, -0.07, 0.02);
      hip.add(hStrap, holster, pistolButt);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0);
    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), bootMat);
    kneePad.scale.set(0.95, 0.78, 0.55);
    kneePad.position.set(0, -0.02, -0.1);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.102, 0.13, 4, 10), pantMat);
    shin.position.y = -0.12;
    shin.castShadow = true;
    // Smooth laced combat boot with rounded toe cap & thick lugged rubber sole!
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.112, 0.14, 10), bootMat);
    bootShaft.position.set(0, -0.25, -0.01);
    const bootFoot = new THREE.Mesh(roundedBoxGeo(THREE, 0.22, 0.1, 0.31, 0.036, 2), bootMat);
    bootFoot.position.set(0, -0.34, -0.05);
    const bootSole = new THREE.Mesh(roundedBoxGeo(THREE, 0.236, 0.038, 0.33, 0.014, 1), soleMat);
    bootSole.position.set(0, -0.388, -0.05);
    knee.add(kneePad, shin, bootShaft, bootFoot, bootSole);
    hip.add(knee);
    return { hip, knee };
  }
  const legLObj = makeLeg(-0.145, false);
  const legRObj = makeLeg(0.145, true);
  hips.add(legLObj.hip, legRObj.hip);

  // Crisp inverted-hull silhouette outline (team-colored, depth-tested — never visible through walls!)
  const outlineColor = isCT ? 0x4cb8ff : 0xff5544;
  const outlineMat = new THREE.MeshBasicMaterial({ color: outlineColor, side: THREE.BackSide });
  const skipOutline = new Set([gun, bombPack]);
  const outlineTargets = [];
  group.traverse((obj) => {
    if (!obj.isMesh || !obj.visible || obj.material === lensGlass) return;
    // Skip gun & bomb pack hierarchies
    let p = obj;
    while (p) {
      if (skipOutline.has(p)) return;
      p = p.parent;
    }
    // Keep outlines on major body silhouette pieces only (skip tiny eyes/straps/buckles)
    if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
    const r = obj.geometry.boundingSphere ? obj.geometry.boundingSphere.radius : 0;
    if (r < 0.09) return;
    outlineTargets.push({ mesh: obj, r });
  });
  for (const { mesh, r } of outlineTargets) {
    // Normalize hull thickness (~0.022m) across torso, limbs & head!
    const s = Math.max(1.035, Math.min(1.13, 1 + 0.022 / Math.max(0.14, r)));
    const hull = new THREE.Mesh(mesh.geometry, outlineMat);
    hull.scale.setScalar(s);
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.userData.isOutline = true;
    mesh.add(hull);
  }

  const model = {
    group,
    hips,
    upperBody,
    head,
    legL: legLObj.hip,
    legR: legRObj.hip,
    kneeL: legLObj.knee,
    kneeR: legRObj.knee,
    armL,
    armR,
    torso,
    vest,
    gun,
    bombPack,
    faction: fac.name,
    team: isCT ? 'CT' : 'T',
    isGLB: false,
    glbRoot: null,
    glbBones: null,
    glbGun: null,
    glbBaseHipY: 0.9,
    animState: {
      blend: 0,
      turnTwist: 0,
      turnLean: 0,
      phase: 0,
      shufflePhase: 0,
      shuffleBlend: 0,
      facingYaw: 0,
      crouchBlend: 0,
      wasGrounded: true,
      landSquat: 0,
      airBlend: 0
    }
  };

  // Start loading rigged GLB models lazily on first character creation
  preloadCharacterModels(THREE);
  if (_glbTemplates[model.team]) {
    attachGlbRigToModel(THREE, model, model.team);
  } else {
    _pendingGlbModels.push(model);
  }

  return model;
}

// Wrap angle delta into [-PI, PI] for smooth shortest-path turning
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function animateCharacter(model, {
  targetYaw = 0,
  pitch = 0,
  speed = 0,
  moveVx = 0,
  moveVz = 0,
  weaponId = null,
  dt = 0.016,
  time = 0,
  crouch = false,
  grounded = true,
  spinAngle = null
}) {
  const st = model.animState;
  const clampDt = Math.min(0.06, dt);

  // Decoupled lower-body vs upper-body yaw (CS-style!):
  // - While standing still, hips lag behind aim up to ~62 deg so the waist/chest visibly twist first.
  // - While strafing/running, hips align toward the movement direction (clamped within ±55 deg of aim).
  let desiredHipYaw = targetYaw;
  const moveMag = Math.hypot(moveVx, moveVz);
  if (speed > 0.35 && moveMag > 0.0005 && spinAngle === null) {
    let moveYaw = Math.atan2(-moveVx, -moveVz);
    let relMove = wrapAngle(moveYaw - targetYaw);
    // Backpedal smoothly if moving backward relative to aim
    if (Math.abs(relMove) > Math.PI * 0.58) {
      moveYaw = wrapAngle(moveYaw + Math.PI);
      relMove = wrapAngle(moveYaw - targetYaw);
    }
    const clampedLegOffset = Math.max(-0.96, Math.min(0.96, relMove));
    desiredHipYaw = wrapAngle(targetYaw + clampedLegOffset);
  }

  const hipDelta = wrapAngle(desiredHipYaw - st.facingYaw);
  const absHipDelta = Math.abs(hipDelta);
  const legTurnRate = speed > 0.5 ? 6.2 : (absHipDelta > 1.05 ? 6.8 : 3.4);
  st.facingYaw = wrapAngle(st.facingYaw + hipDelta * Math.min(1, clampDt * legTurnRate));

  // Clamp max hip lag so the character never twists their spine backward during quick 180s
  let aimDelta = wrapAngle(targetYaw - st.facingYaw);
  const maxTwist = 1.08;
  if (aimDelta > maxTwist) {
    st.facingYaw = wrapAngle(targetYaw - maxTwist);
    aimDelta = maxTwist;
  } else if (aimDelta < -maxTwist) {
    st.facingYaw = wrapAngle(targetYaw + maxTwist);
    aimDelta = -maxTwist;
  }

  const absYaw = Math.abs(aimDelta);
  const desiredLean = Math.max(-0.22, Math.min(0.22, -hipDelta * 0.28));
  st.turnTwist += (aimDelta - st.turnTwist) * Math.min(1, clampDt * 18);
  st.turnLean += (desiredLean - st.turnLean) * Math.min(1, clampDt * 9);

  if (spinAngle !== null) {
    model.group.rotation.y = spinAngle;
  } else {
    model.group.rotation.y = st.facingYaw;
  }

  // Smooth locomotion, crouch, air & landing-squat blends
  const targetBlend = Math.min(1, speed / 6.2);
  st.blend += (targetBlend - st.blend) * Math.min(1, clampDt * 10);
  st.crouchBlend += ((crouch ? 1 : 0) - st.crouchBlend) * Math.min(1, clampDt * 12);
  st.airBlend += ((grounded ? 0 : 1) - st.airBlend) * Math.min(1, clampDt * 12);

  if (grounded && !st.wasGrounded) {
    st.landSquat = 1.0; // crisp knee-absorb squat on landing!
  }
  st.wasGrounded = grounded;
  st.landSquat *= Math.exp(-10 * clampDt);

  // Stride phase scales naturally with actual movement speed
  if (st.blend > 0.03 && grounded) {
    st.phase += speed * clampDt * 2.05;
  }

  // Turn-in-place foot shuffle when twisting hips while standing still (no gliding feet!)
  const wantsShuffle = grounded && st.blend < 0.22 && (absHipDelta > 0.16 || absYaw > 0.55) && spinAngle === null;
  st.shuffleBlend += ((wantsShuffle ? Math.min(1, Math.max(absHipDelta, absYaw * 0.6) * 1.4) : 0) - st.shuffleBlend) * Math.min(1, clampDt * 10);
  if (wantsShuffle) {
    st.shufflePhase += Math.max(4.5, Math.max(absHipDelta, absYaw * 0.6) * 12) * clampDt;
  }

  const s = Math.sin(st.phase);
  const c = Math.cos(st.phase);
  const absS = Math.abs(s);
  const shS = Math.sin(st.shufflePhase);
  const shC = Math.cos(st.shufflePhase);

  // Idle breathing & subtle ready-stance sway
  const idleFactor = 1 - st.blend;
  const breath = Math.sin(time * 2.1) * 0.024 * idleFactor;
  const idleSway = Math.sin(time * 1.05) * 0.018 * idleFactor;

  // Pitch tracking shared by head, arms & weapon so whole upper body aims cohesively!
  const aimPitch = Math.max(-0.55, Math.min(0.55, pitch * 0.72));

// Biomechanical running leg curve:
// - Tuck knee smoothly on forward swing recovery
// - Keep soft bend at foot strike & toe-off (eliminates rigid straight-leg "triangle" stride!)
function calcRunLeg(p, amp) {
  const sp = Math.sin(p);
  const thigh = sp * 0.54 * amp + 0.06 * amp;
  const swingBend = Math.pow(Math.max(0, Math.sin(p + 1.35)), 1.5) * 0.80;
  const contactSoft = 0.16 + Math.max(0, -sp) * 0.22;
  const knee = Math.min(1.15, (swingBend + contactSoft) * amp);
  return { thigh, knee };
}

  // Auto-rigged 12-bone GLB character skeletal animation (decoupled waist + chest + natural rifle sway!)
  if (model.isGLB && model.glbBones) {
    const b = model.glbBones;
    // Hips dip slightly on wide foot strike and lift subtly as body drives over the planted leg
    const walkBounce = Math.abs(c) * 0.055 * st.blend - (1 - Math.abs(c)) * 0.025 * st.blend;
    const shuffleBounce = Math.abs(shS) * 0.02 * st.shuffleBlend;
    const squatDrop = st.landSquat * 0.14;
    b.hips.position.y = (model.glbBaseHipY || 0.9) - st.crouchBlend * 0.28 + walkBounce + shuffleBounce + breath * 0.75 - squatDrop;
    b.hips.position.x = s * 0.022 * st.blend + idleSway;
    b.hips.rotation.set(0, -s * 0.13 * st.blend + shS * 0.10 * st.shuffleBlend, -s * 0.038 * st.blend + st.turnLean * 0.25);

    const legL = calcRunLeg(st.phase, st.blend);
    const legR = calcRunLeg(st.phase + Math.PI, st.blend);
    const shuffleAmp = 0.22 * st.shuffleBlend;
    const squatKnee = st.landSquat * 0.55;
    // Slight inward thigh Z tuck pulls the A-pose GLB legs under the hips (fixes splayed triangle stance!)
    const stanceTuck = 0.095 * (1 - st.crouchBlend * 0.4);
    // Right-handed X axis: +X swings leg forward (-Z), -X bends knee backward (+Z)
    b.thighL.rotation.set(
      legL.thigh + shS * shuffleAmp + st.crouchBlend * 0.54 + st.airBlend * 0.36 + squatKnee * 0.45,
      0,
      stanceTuck
    );
    b.thighR.rotation.set(
      legR.thigh - shS * shuffleAmp + st.crouchBlend * 0.54 - st.airBlend * 0.18 + squatKnee * 0.45,
      0,
      -stanceTuck
    );
    b.shinL.rotation.set(
      -legL.knee - Math.max(0, shC) * 0.38 * st.shuffleBlend - st.crouchBlend * 0.86 - st.airBlend * 0.68 - squatKnee,
      0,
      0
    );
    b.shinR.rotation.set(
      -legR.knee - Math.max(0, -shC) * 0.38 * st.shuffleBlend - st.crouchBlend * 0.86 - st.airBlend * 0.36 - squatKnee,
      0,
      0
    );

    // Split aim twist & athletic lean across lower waist (40%) + upper chest (60%)!
    const liveAimTwist = spinAngle !== null ? 0 : aimDelta;
    const forwardLean = 0.16 * st.blend + st.crouchBlend * 0.22 + st.landSquat * 0.14;
    const counterTwist = s * 0.16 * st.blend;
    const torsoRoll = st.turnLean * 0.8 + s * 0.04 * st.blend;

    b.spine.rotation.set(
      -forwardLean * 0.38 - breath * 0.35,
      liveAimTwist * 0.40 + counterTwist * 0.45,
      torsoRoll * 0.40
    );
    b.chest.rotation.set(
      -forwardLean * 0.62 + aimPitch * 0.18 - breath * 1.15,
      liveAimTwist * 0.60 + counterTwist * 0.55 + Math.sin(time * 0.9) * 0.02 * idleFactor,
      torsoRoll * 0.60
    );

    const armBob = Math.sin(st.phase * 2) * 0.026 * st.blend + breath * 0.9;
    const armCounterYaw = -s * 0.045 * st.blend;
    const turnArmLag = Math.max(-0.14, Math.min(0.14, -hipDelta * 0.09));

    // Swap real 3rd-person weapon mesh & lock BOTH hands to exact grip/foregrip via 2-bone IK!
    if (weaponId && model.glbTHREE) {
      ensureGlbWeapon(model.glbTHREE, model, weaponId);
    }
    const pose = GLB_WEAPON_POSES[model.glbWeaponId] || GLB_WEAPON_POSES.ak47;
    if (model.glbGunPivot && model.glbArmRest && _ikScratch) {
      const iv = _ikScratch;
      iv.gunPos.set(
        pose.gunPos[0] + s * 0.014 * st.blend,
        pose.gunPos[1] + armBob * 0.65,
        pose.gunPos[2]
      );
      iv.gunEuler.set(
        pose.gunRot[0] + aimPitch * 0.68 + forwardLean * 0.48,
        pose.gunRot[1] + turnArmLag * 0.6 + armCounterYaw * 0.5,
        pose.gunRot[2] - torsoRoll * 0.25
      );
      iv.gunQuat.setFromEuler(iv.gunEuler);

      model.glbGunPivot.position.copy(iv.gunPos);
      model.glbGunPivot.quaternion.copy(iv.gunQuat);
      model.glbGunPivot.scale.setScalar(pose.scale);

      // Compute exact right & left hand targets in chest-local space from gun-local grip points!
      iv.rTarget.set(pose.rHand[0], pose.rHand[1], pose.rHand[2])
        .multiplyScalar(pose.scale)
        .applyQuaternion(iv.gunQuat)
        .add(iv.gunPos);

      if (pose.lHandWorld) {
        iv.lTarget.set(
          pose.lHandWorld[0] - s * 0.018 * st.blend,
          pose.lHandWorld[1] + armBob * 0.7 + s * 0.02 * st.blend,
          pose.lHandWorld[2] + s * 0.04 * st.blend
        );
      } else {
        iv.lTarget.set(pose.lHand[0], pose.lHand[1], pose.lHand[2])
          .multiplyScalar(pose.scale)
          .applyQuaternion(iv.gunQuat)
          .add(iv.gunPos);
      }

      iv.rPole.set(pose.rPole[0], pose.rPole[1], pose.rPole[2]);
      iv.lPole.set(pose.lPole[0], pose.lPole[1], pose.lPole[2]);

      solveTwoBoneIK(b.upperArmR, b.forearmR, model.glbArmRest.u0R, model.glbArmRest.f0R, iv.rTarget, iv.rPole, iv);
      solveTwoBoneIK(b.upperArmL, b.forearmL, model.glbArmRest.u0L, model.glbArmRest.f0L, iv.lTarget, iv.lPole, iv);
    }

    const idleHeadYaw = Math.sin(time * 0.7) * 0.09 * idleFactor * (absYaw < 0.12 ? 1 : 0);
    b.head.rotation.set(
      Math.max(-0.55, Math.min(0.55, pitch * 0.72 + forwardLean * 0.35 - aimPitch * 0.18)),
      Math.max(-0.35, Math.min(0.35, (st.turnTwist - aimDelta) * 0.35)) + idleHeadYaw - counterTwist * 0.35,
      -torsoRoll * 0.35
    );
    return;
  }

  // Athletic hips: double-step vertical bounce, lateral weight shift, hip roll & counter-yaw!
  const walkBounce = absS * 0.09 * st.blend;
  const shuffleBounce = Math.abs(shS) * 0.025 * st.shuffleBlend;
  const squatDrop = st.landSquat * 0.16;
  model.hips.position.y = 0.74 - st.crouchBlend * 0.24 + walkBounce + shuffleBounce + breath - squatDrop;
  model.hips.position.x = s * 0.034 * st.blend + idleSway;
  model.hips.rotation.z = -s * 0.058 * st.blend + st.turnLean * 0.35;
  model.hips.rotation.y = -s * 0.14 * st.blend + shS * 0.08 * st.shuffleBlend;

  // Articulated knee-jointed leg swing + crouch tuck + airborne tuck + turn-in-place shuffle!
  const strideAmp = 0.78 * st.blend;
  const shuffleAmp = 0.24 * st.shuffleBlend;
  const squatKnee = st.landSquat * 0.55;
  model.legL.rotation.x = s * strideAmp + shS * shuffleAmp - st.crouchBlend * 0.48 - st.airBlend * 0.38 - squatKnee * 0.5;
  model.legR.rotation.x = -s * strideAmp - shS * shuffleAmp - st.crouchBlend * 0.48 + st.airBlend * 0.2 - squatKnee * 0.5;
  model.kneeL.rotation.x = Math.max(0, -c) * 0.92 * st.blend + Math.max(0, shC) * 0.42 * st.shuffleBlend + st.crouchBlend * 0.78 + st.airBlend * 0.68 + squatKnee;
  model.kneeR.rotation.x = Math.max(0, c) * 0.92 * st.blend + Math.max(0, -shC) * 0.42 * st.shuffleBlend + st.crouchBlend * 0.78 + st.airBlend * 0.38 + squatKnee;

  // Slight outward knee flare while moving / turning for a wider tactical stance
  model.legL.rotation.z = 0.03 * st.blend + 0.06 * st.shuffleBlend;
  model.legR.rotation.z = -0.03 * st.blend - 0.06 * st.shuffleBlend;

  // Upper body: forward run lean, breathing chest lift, stride counter-twist, turn lead & banking tilt
  const forwardLean = 0.16 * st.blend + st.crouchBlend * 0.2 + st.landSquat * 0.14 + breath * 0.8;
  const torsoTwist = s * 0.14 * st.blend + st.turnTwist;
  const torsoRoll = st.turnLean * 0.85 + s * 0.045 * st.blend;
  model.upperBody.rotation.set(forwardLean, torsoTwist, torsoRoll);

  // Pitch tracking shared by head, arms & weapon so whole upper body aims cohesively!
  const armBounceY = Math.sin(st.phase * 2) * 0.024 * st.blend + breath * 0.9;
  const armSwayZ = s * 0.04 * st.blend;
  const turnArmLag = -st.turnTwist * 0.18;

  if (model.armL) {
    model.armL.rotation.set(aimPitch * 0.85 + armBounceY * 1.4, turnArmLag, -armSwayZ * 0.7);
  }
  if (model.armR) {
    model.armR.rotation.set(aimPitch * 0.85 + armBounceY * 1.4, turnArmLag, armSwayZ * 0.7);
  }
  if (model.gun) {
    model.gun.position.y = 0.38 + armBounceY;
    model.gun.position.x = 0.22 + s * 0.016 * st.blend;
    model.gun.rotation.set(aimPitch, turnArmLag * 0.8, -st.turnLean * 0.35 + s * 0.025 * st.blend);
  }

  // Head tracks aim pitch smoothly, looks slightly INTO turns, and adds subtle idle scan
  const idleHeadYaw = Math.sin(time * 0.7) * 0.07 * idleFactor * (absYaw < 0.08 ? 1 : 0);
  model.head.rotation.x = Math.max(-0.6, Math.min(0.6, pitch * 0.78 - forwardLean * 0.45));
  model.head.rotation.y = st.turnTwist * 0.62 + idleHeadYaw;
  model.head.rotation.z = -torsoRoll * 0.4;
}
