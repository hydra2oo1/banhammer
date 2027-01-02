// Single-map manager for Dust Overpass (exact zero-overlap 13x13 2-level map)
import * as CUSTOM from './map_custom.js';

export const ACTIVE_MAP_ID = 'overpass';
export const MAP_HALF = CUSTOM.MAP_HALF;
export const BOMB_SITES = CUSTOM.BOMB_SITES;
export const MAP_BOXES = CUSTOM.MAP_BOXES;
export const CT_SPAWNS = CUSTOM.CT_SPAWNS;
export const T_SPAWNS = CUSTOM.T_SPAWNS;
export const WAYPOINTS = CUSTOM.WAYPOINTS;
export const COLLIDERS = CUSTOM.COLLIDERS;

export function getCallout(pos) {
  return CUSTOM.getCallout(pos);
}

let activeMapGroup = null;
let lastThreeRef = null;
let lastSceneRef = null;
let lastTexturesRef = null;

export function setActiveMap(_mapId) {
  if (lastThreeRef && lastSceneRef && lastTexturesRef) {
    buildMapMeshes(lastThreeRef, lastSceneRef, lastTexturesRef);
  }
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
  CUSTOM.buildMapMeshes(THREE, group, textures);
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

export function getCeilingHeight(x, z, radius, prevFeetY, headHeight) {
  let minCeil = Infinity;
  const prevHeadY = prevFeetY + headHeight;
  for (let i = 0; i < COLLIDERS.length; i++) {
    const b = COLLIDERS[i];
    if (x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
      if (b.minY >= prevHeadY - 0.08 && b.minY < minCeil) {
        minCeil = b.minY;
      }
    }
  }
  return minCeil;
}
