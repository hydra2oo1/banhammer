import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sound } from './audio.js';
import { createTextures } from './textures.js';
import { CHEATS, CHEAT_BY_ID } from './cheats.js';
import {
  MAP_HALF, MAP_BOXES, COLLIDERS, CT_SPAWNS, T_SPAWNS, WAYPOINTS, BOMB_SITES,
  buildMapMeshes, raycastMap, resolveCircleCollisions, getFloorHeight, getCeilingHeight, getCallout, setActiveMap
} from './map.js';
import { createCharacterMesh, createViewmodels, animateCharacter, buildWeaponProp, setCharacterTeam, KNIFE_SKINS } from './models.js';
import { createSkyDome, VfxManager } from './vfx.js';
import { NetClient } from './net.js';

// ================== WEAPON SPECS ==================
const WEAPONS = {
  ak47:   { id: 'ak47',   name: 'AK-47',  dmg: 34, hsMult: 4.0, rpm: 600, mag: 30, reserve: 90, reload: 1.5, spread: 0.022, runSpread: 0.022, recoil: 0.026, range: 95, armorAbsorb: 0.20, auto: true,  color: 0x6b4423 },
  fcar:   { id: 'fcar',   name: 'FCAR',   dmg: 38, hsMult: 3.2, rpm: 560, mag: 25, reserve: 75, reload: 1.65,spread: 0.012, runSpread: 0.022, recoil: 0.017, bloomMult: 0.42, range: 100, armorAbsorb: 0.27, auto: true, color: 0x1b1e23 },
  lewis:  { id: 'lewis',  name: 'LEWIS',  dmg: 24, hsMult: 3.0, rpm: 520, mag: 47, reserve: 141,reload: 2.65,spread: 0.028, runSpread: 0.030, recoil: 0.024, bloomMult: 0.45, range: 82,  armorAbsorb: 0.40, moveMult: 0.88, auto: true, color: 0x1b1e23 },
  lh1:    { id: 'lh1',    name: 'LH1',    dmg: 50, hsMult: 3.0, rpm: 200, mag: 15, reserve: 60, reload: 1.85,spread: 0.14,  adsSpread: 0.002, runSpread: 0.032, recoil: 0.036, range: 112, armorAbsorb: 0.30, auto: false, color: 0x1c1f24 },
  m11:    { id: 'm11',    name: 'M11',    dmg: 25, hsMult: 4.0, rpm: 1080,mag: 32, reserve: 128,reload: 1.55,spread: 0.042, runSpread: 0.008, airSpread: 0.01, recoil: 0.017, range: 42, falloffStart: 8, falloffEnd: 36, minFalloff: 0.30, armorAbsorb: 0.50, auto: true,  color: 0x1b1e23 },
  p90:    { id: 'p90',    name: 'P90',    dmg: 26, hsMult: 4.0, rpm: 860, mag: 50, reserve: 100,reload: 1.9, spread: 0.021, runSpread: 0.008, airSpread: 0.01, recoil: 0.015, bloomMult: 0.32, range: 62, falloffStart: 18, falloffEnd: 54, minFalloff: 0.55, armorAbsorb: 0.30, auto: true,  color: 0x1a1d22 },
  shotgun:{ id: 'shotgun',name: 'DB SHOTGUN', dmg: 18, pellets: 8, hsMult: 1.8, rpm: 280, mag: 2, reserve: 24, reload: 1.75, spread: 0.105, runSpread: 0.008, airSpread: 0.01, recoil: 0.09, range: 28, falloffStart: 6, falloffEnd: 24, minFalloff: 0.22, armorAbsorb: 0.48, auto: false, color: 0x1f2329 },
  sa1216: { id: 'sa1216', name: 'SA1216',     dmg: 11, pellets: 8, hsMult: 1.8, rpm: 210, mag: 16,reserve: 48, reload: 2.1,  spread: 0.092, runSpread: 0.010, airSpread: 0.015,recoil: 0.048, bloomMult: 0.38, range: 30, falloffStart: 6, falloffEnd: 26, minFalloff: 0.25, armorAbsorb: 0.35, auto: true, color: 0xd9b355 },
  awp:    { id: 'awp',    name: 'AWP',    dmg: 110,hsMult: 3.0, rpm: 55,  mag: 10, reserve: 30, reload: 2.1, spread: 0.18,  adsSpread: 0.004, runSpread: 0.040, recoil: 0.075, range: 120, armorAbsorb: 0.0, auto: false, color: 0x2f5a3c },
  deagle: { id: 'deagle', name: 'DEAGLE', dmg: 52, hsMult: 3.0, rpm: 220, mag: 7,  reserve: 35, reload: 1.3, spread: 0.018, runSpread: 0.024, recoil: 0.045, range: 85, armorAbsorb: 0.35, auto: false, color: 0xb5bec7 },
  v9s:    { id: 'v9s',    name: 'V9S',    dmg: 24, hsMult: 3.8, rpm: 380, mag: 16, reserve: 64, reload: 1.25,spread: 0.014, runSpread: 0.014, recoil: 0.02,  range: 68, armorAbsorb: 0.40, auto: false, color: 0x20242b },
  knife:  { id: 'knife',  name: 'KNIFE',  dmg: 58, hsMult: 1.7, rpm: 140, mag: 99, reserve: 0,  reload: 0,   spread: 0.0,   recoil: 0.01,  range: 3.4,auto: true,  color: 0xd0d8e0 },
  he:     { id: 'he',     name: 'HE GRENADE', dmg: 98, hsMult: 1.0, rpm: 60, mag: 1, reserve: 0, reload: 0, spread: 0.0, recoil: 0.02, range: 28, auto: false, color: 0x4f5a38 },
  flash:  { id: 'flash',  name: 'FLASHBANG',  dmg: 0,  hsMult: 1.0, rpm: 60, mag: 1, reserve: 0, reload: 0, spread: 0.0, recoil: 0.02, range: 28, auto: false, color: 0xf0edd2 },
  smoke:  { id: 'smoke',  name: 'SMOKE GREN', dmg: 0,  hsMult: 1.0, rpm: 60, mag: 1, reserve: 0, reload: 0, spread: 0.0, recoil: 0.02, range: 28, auto: false, color: 0x1b1d21 },
  pyro:   { id: 'pyro',   name: 'PYRO GREN',  dmg: 36, hsMult: 1.0, rpm: 60, mag: 1, reserve: 0, reload: 0, spread: 0.0, recoil: 0.02, range: 28, auto: false, color: 0xffa826 }
};

const BOT_NAMES = [
  'xX_Sephiroth_Xx', 'pwn3d_by_dave', 'AimLess_Andy', 'n0sc0p3_k1ng',
  'MomPullThePlug', 'LagSwitched', 'JustGamingChair', 'VACation_2004',
  'DoorStuck_Bob', 'HeadshotHarry', 'EcoRoundHero', 'FlashMyTeam'
];

const CHAT_SUS_LINES = [
  'bro how did u know I was there??',
  'nice walls lol',
  'admin check his demo pls',
  'bro is literally spinning wtf',
  'toggle off dude we can see it',
  'reported to server admin',
  'that snap was NOT human'
];

const CHAT_DEFEND_LINES = [
  'just a good gaming chair bro',
  'im literally using default cfg',
  'luckiest shot of my life chill',
  'check my ping im lagging',
  'soundwhoring exists guys',
  'stop crying and get better'
];

// ================== DOM REFERENCES ==================
const $ = (id) => document.getElementById(id);
const gameCanvas = $('game-canvas');
const espCanvas = $('esp-canvas');
const espCtx = espCanvas.getContext('2d');
const radarCanvas = $('radar-canvas');
const radarCtx = radarCanvas.getContext('2d');

// ================== THREE.JS SETUP (PBR + IBL + ACES + Soft Shadows) ==================
const renderer = new THREE.WebGLRenderer({ canvas: gameCanvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8bc2e8);
scene.fog = new THREE.FogExp2(0xdec7a2, 0.0082);

// Procedural studio IBL so metallic guns, barrels, and doors reflect realistically
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.85;
pmrem.dispose();

// GLSL Mediterranean CS2 sky dome
scene.add(createSkyDome(THREE));

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 220);
scene.add(camera);

// Lighting (warm sunlit Mediterranean sunlight + cool azure sky bounce)
const hemi = new THREE.HemisphereLight(0xcde6ff, 0x9b7c4e, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1cc, 1.85);
sun.position.set(36, 58, -28);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
sun.shadow.camera.near = 5;
sun.shadow.camera.far = 160;
const sc = 58;
sun.shadow.camera.left = -sc;
sun.shadow.camera.right = sc;
sun.shadow.camera.top = sc;
sun.shadow.camera.bottom = -sc;
scene.add(sun);

const textures = createTextures(THREE);
buildMapMeshes(THREE, scene, textures);
const vfx = new VfxManager(THREE, scene);
let isScoped = false;
let isAds = false;
let adsBlend = 0;
let walkBob = 0;
let drawAnim = 1;
let slashAnim = 0;
let inspectAnim = 0;
let reloadSfxStage = 0;
let animClock = 0;
let swayX = 0;
let swayY = 0;
let turnRoll = 0;
let strafeTilt = 0;
let landDip = 0;
let stepSmoothY = 0;
let wasGrounded = true;
let prevYaw = 0;
let prevPitch = 0;

// Upgraded multi-part CS first-person viewmodels attached to camera
const vm = createViewmodels(THREE);
const vmGroup = vm.root;
const vmMuzzle = vm.muzzle;
camera.add(vmGroup);

function updateViewmodelMesh(wpnId) {
  vm.setWeapon(wpnId);
  vm.setTeam(player.team);
}

const BUY_CATEGORIES = [
  'PISTOLS',
  'SMGs',
  'SHOTGUNS',
  'RIFLES',
  'MARKSMAN & SNIPERS',
  'HEAVY / LMG',
  'GRENADES',
  'GEAR'
];

// Buyable Weapons & Gear catalog (grouped by category & sorted cheapest -> highest price!)
const SHOP_ITEMS = [
  { id: 'v9s',       category: 'PISTOLS',             type: 'weapon', name: 'V9S Suppressed',        price: 0,    desc: 'Free starter silenced pistol. 16-rd mag, crisp accuracy & fast fire! [2]' },
  { id: 'deagle',    category: 'PISTOLS',             type: 'weapon', name: 'Desert Eagle',          price: 500,  desc: 'Heavy 7-round pistol. 1-tap headshots through Kevlar! [2]' },
  { id: 'm11',       category: 'SMGs',                type: 'weapon', name: 'M11 SMG',               price: 1250, desc: 'Suppressed 1080 RPM SMG. Close range, 50% HP thru Kevlar. [1]' },
  { id: 'p90',       category: 'SMGs',                type: 'weapon', name: 'P90 SMG',               price: 2000, desc: '50-rd bullpup SMG. High ROF, sharp running accuracy, mid range, 70% thru Kevlar. [1]' },
  { id: 'shotgun',   category: 'SHOTGUNS',            type: 'weapon', name: 'Double Barrel Shotgun', price: 1300, desc: '8-pellet sawed-off break-action blast. Devastating up close, 2 shells! [1]' },
  { id: 'sa1216',    category: 'SHOTGUNS',            type: 'weapon', name: 'SA1216 Auto Shotgun',   price: 2000, desc: 'Full-auto 16-rd rotating 4-tube shotgun. Fast close-quarters shreds! [1]' },
  { id: 'ak47',      category: 'RIFLES',              type: 'weapon', name: 'AK-47 Rifle',           price: 2500, desc: 'Iconic high-damage automatic rifle. 1-tap headshots! [1]' },
  { id: 'fcar',      category: 'RIFLES',              type: 'weapon', name: 'FCAR Rifle',            price: 2500, desc: 'Tight-recoil tactical rifle w/ holo sight. 25-rd mag & crisp accuracy! [1]' },
  { id: 'lh1',       category: 'MARKSMAN & SNIPERS',  type: 'weapon', name: 'LH1 DMR',               price: 1750, desc: 'Semi-auto battle rifle w/ usable Right-Click iron sights! High punch & pen. [1]' },
  { id: 'awp',       category: 'MARKSMAN & SNIPERS',  type: 'weapon', name: 'AWP Sniper',            price: 4200, desc: 'Heavy bolt-action sniper. One-shot body kill anywhere. [1]' },
  { id: 'lewis',     category: 'HEAVY / LMG',         type: 'weapon', name: 'Lewis Gun LMG',         price: 2000, desc: '47-rd pan-mag LMG w/ cooling shroud. Heavy suppression, slightly slower walk! [1]' },
  { id: 'flash',     category: 'GRENADES',            type: 'grenade',name: 'M-84 Flashbang',        price: 200,  desc: 'Blinds enemies & bots looking at it with a whiteout flash & ring! [4]' },
  { id: 'he',        category: 'GRENADES',            type: 'grenade',name: 'HE Hand Grenade',       price: 300,  desc: 'M67 frag grenade. Bounces off walls and explodes for splash damage! [4]' },
  { id: 'smoke',     category: 'GRENADES',            type: 'grenade',name: 'Smoke Grenade',         price: 300,  desc: 'Thick billowing smoke cloud that blocks vision & bots for 14s! [4]' },
  { id: 'pyro',      category: 'GRENADES',            type: 'grenade',name: 'Pyro Grenade',          price: 400,  desc: 'Shatters on impact into a burning fire pool (~37 DPS, 7.5s)! [4]' },
  { id: 'defusekit', category: 'GEAR',                type: 'gear',   name: 'Defuse Kit (CT)',       price: 400,  desc: 'Cuts C4 defuse time from 4.5s down to 2.5s!' },
  { id: 'armor',     category: 'GEAR',                type: 'gear',   name: 'Kevlar + Helmet',       price: 800,  desc: '100 Armor. Absorbs 20–50% of bullet damage depending on weapon (0% vs AWP).' }
];

// Tracers routed through pooled VFX manager
function spawnTracer(from, to, color = 0xffdd66) {
  vfx.spawnTracer(from, to, color);
}

// Spatialized gunshot audio (distance falloff, air-absorption muffle, stereo pan from listener camera!)
function playSpatialShot(weapon, sourcePos, baseVolume = 0.40) {
  if (!sourcePos) {
    sound.playShot(weapon, baseVolume * 0.45);
    return;
  }
  const dx = sourcePos.x - camera.position.x;
  const dy = (sourcePos.y ?? 1.2) - camera.position.y;
  const dz = sourcePos.z - camera.position.z;
  const dist = Math.hypot(dx, dy, dz);
  const rightX = Math.cos(camera.rotation.y);
  const rightZ = -Math.sin(camera.rotation.y);
  const horiz = Math.hypot(dx, dz);
  const pan = horiz > 0.25 ? ((dx * rightX + dz * rightZ) / horiz) * 0.85 : 0;
  sound.playShot(weapon, baseVolume, { dist, pan });
}

// ================== GAME STATE ==================
const net = new NetClient();
let inGame = false;
let mode = 'solo'; // 'solo' | 'multi'
let roomId = 'OVERPASS_04';
let pointerLocked = false;
let browserOpen = false;
let cheatMenuOpen = false;
let scoreboardOpen = false;
let chatOpen = false;
let trialActive = null; // local or server trial object
let myVotedTrialId = null;

const player = {
  id: 'local',
  name: 'DefinitelyLegit',
  team: 'CT',
  pos: new THREE.Vector3(0, 0, -24),
  vel: new THREE.Vector3(),
  yaw: Math.PI, // looking +Z toward Mid
  pitch: 0,
  hp: 100,
  armor: 0,
  money: 3500,
  hasDefuseKit: false,
  ownedWeapons: new Set(['v9s', 'knife']),
  alive: true,
  banned: false,
  hackBanRounds: 0, // 2-round hack suspension when caught cheating!
  grounded: true,
  crouch: false,
  weapon: 'v9s',
  knifeSkin: 'batwing',
  ammo: { ak47: 30, fcar: 25, lewis: 47, lh1: 15, m11: 32, p90: 50, shotgun: 2, sa1216: 16, awp: 10, deagle: 7, v9s: 16, knife: 99, he: 0, flash: 0, smoke: 0, pyro: 0 },
  reserve: { ak47: 90, fcar: 75, lewis: 141, lh1: 60, m11: 128, p90: 100, shotgun: 24, sa1216: 48, awp: 30, deagle: 35, v9s: 64, knife: 0, he: 0, flash: 0, smoke: 0, pyro: 0 },
  reloading: 0,
  fireCd: 0,
  bloom: 0,
  kills: 0,
  deaths: 0,
  headshots: 0,
  ping: 0,
  susScore: 0,
  snaps: 0,
  prefires: 0,
  spinTicks: 0,
  respawnTimer: 0,
  lastKiller: null,
  lastKillSus: false,
  stepTimer: 0,
  spinAngle: 0,
  vmKick: 0,
  hitmarker: 0,
  hitmarkerHs: false,
  downloadedCheats: new Set(),
  activeCheats: new Set(),
  cheatHistory: new Set()
};

// Local player third-person mesh
const localModel = createCharacterMesh(THREE, 'CT');
localModel.group.visible = false;
scene.add(localModel.group);

// Entities: bots + remote peers
const entities = new Map(); // id -> entity

// Match scores, Bomb Defusal round state & customizable Lobby settings
const PLANT_DURATION = 3.0;
const DEFUSE_DURATION = 4.5;
const DEFUSE_KIT_DURATION = 2.5;

const DEFAULT_LOBBY_SETTINGS = {
  mapId: 'overpass',
  teamSize: 4,
  botBackfill: true,
  botCheaters: 3,
  roundsToWin: 7,
  roundTime: 90,
  freezeTime: 4,
  bombTimer: 40,
  startingMoney: 3500,
  hacksEnabled: true,
  hackusationsEnabled: true
};

let lobbySettings = { ...DEFAULT_LOBBY_SETTINGS };
let lobbyRoster = [];
let inLobby = false;
let matchOver = false;

let ROUND_FREEZE_TIME = lobbySettings.freezeTime;
let ROUND_LIVE_TIME = lobbySettings.roundTime;
let BOMB_EXPLODE_TIME = lobbySettings.bombTimer;

let scoreCT = 0;
let scoreT = 0;
let roundNum = 1;
let roundPhase = 'live'; // 'freeze' | 'live' | 'planted' | 'ended'
let roundTimer = ROUND_LIVE_TIME;
let plantSoundTimer = 0;
let plantProgress = 0;
let defuseProgress = 0;
let botDefuseProgress = 0;
let botPlantProgress = 0;
let spectateId = null;
let spectateFirstPerson = false;

const bomb = {
  state: 'carried', // 'carried' | 'dropped' | 'planted' | 'defused' | 'exploded'
  carrierId: null,
  site: null,
  targetSite: 'A',
  pos: new THREE.Vector3(),
  timer: BOMB_EXPLODE_TIME,
  beepAccum: 0
};

// Physical 3D C4 Bomb Mesh
const c4Group = new THREE.Group();
const c4Case = new THREE.Mesh(
  new THREE.BoxGeometry(0.42, 0.14, 0.28),
  new THREE.MeshLambertMaterial({ color: 0x4b5320 })
);
const c4Keypad = new THREE.Mesh(
  new THREE.BoxGeometry(0.18, 0.03, 0.18),
  new THREE.MeshLambertMaterial({ color: 0x222222 })
);
c4Keypad.position.set(0.06, 0.08, 0);
const c4Led = new THREE.Mesh(
  new THREE.SphereGeometry(0.045, 8, 8),
  new THREE.MeshBasicMaterial({ color: 0xff1e1e })
);
c4Led.position.set(-0.12, 0.09, 0);
c4Group.add(c4Case, c4Keypad, c4Led);
c4Group.visible = false;
scene.add(c4Group);

let lastStateSend = 0;
let mouseDown = false;
let menuAngle = 0;

// ================== USER PREFERENCES (SAVED IN LOCALSTORAGE) ==================
const PREFS_KEY = 'banhammer04_prefs_v2';
const DEFAULT_BINDS = {
  forward: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  walk: 'KeyC',
  crouch: 'ShiftLeft',
  reload: 'KeyR',
  interact: 'KeyE',
  drop: 'KeyQ',
  browser: 'KeyB',
  buy: 'KeyG',
  cheatMenu: 'KeyX',
  hackusate: 'KeyV',
  scoreboard: 'Tab',
  chat: 'KeyT',
  settings: 'KeyO'
};
const BIND_LABELS = {
  forward: 'Move Forward',
  back: 'Move Back',
  left: 'Strafe Left',
  right: 'Strafe Right',
  jump: 'Jump / Bhop',
  walk: 'Walk (Slow)',
  crouch: 'Crouch',
  reload: 'Reload',
  interact: 'Pickup / Plant / Defuse',
  drop: 'Drop Weapon',
  browser: 'Hacks & Buy',
  buy: 'Weapon Buy Menu',
  cheatMenu: 'Quick Cheat Menu',
  hackusate: 'Hackusate',
  scoreboard: 'Scoreboard',
  chat: 'Chat',
  settings: 'Settings Menu'
};

const DEFAULT_PREFS = {
  sens: 1.0,
  scopeSens: 0.7,
  invertY: false,
  chColor: '#39ff14',
  chSize: 7,
  chGap: 5,
  crouchMode: 'hold', // 'hold' | 'toggle'
  masterVol: 80,
  sfxVol: 100,
  envVol: 90,
  uiVol: 85,
  muted: false,
  binds: { ...DEFAULT_BINDS }
};

function loadPrefs() {
  try {
    const rawV2 = localStorage.getItem(PREFS_KEY);
    if (rawV2) {
      const raw = JSON.parse(rawV2);
      return {
        ...DEFAULT_PREFS,
        ...raw,
        binds: { ...DEFAULT_BINDS, ...(raw.binds || {}) }
      };
    }
    // Migrate v1 prefs (keeping sens, crosshair, audio) while moving Crouch off Ctrl -> Shift, Walk -> C, Cheat Menu -> X
    const rawV1 = JSON.parse(localStorage.getItem('banhammer04_prefs_v1') || '{}');
    const oldBinds = { ...(rawV1.binds || {}) };
    if (!oldBinds.crouch || oldBinds.crouch === 'ControlLeft') oldBinds.crouch = 'ShiftLeft';
    if (!oldBinds.walk || oldBinds.walk === 'ShiftLeft') oldBinds.walk = 'KeyC';
    if (!oldBinds.cheatMenu || oldBinds.cheatMenu === 'KeyC') oldBinds.cheatMenu = 'KeyX';
    return {
      ...DEFAULT_PREFS,
      ...rawV1,
      binds: { ...DEFAULT_BINDS, ...oldBinds }
    };
  } catch {
    return { ...DEFAULT_PREFS, binds: { ...DEFAULT_BINDS } };
  }
}

let userPrefs = loadPrefs();
let settingsOpen = false;
let listeningBind = null;
let crouchToggled = false;
let crouchAmount = 0; // smooth 0 (standing) -> 1 (crouched)
let jumpQueued = false;

function savePrefs() {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(userPrefs)); } catch (_) {}
}

function applyAudioPrefs() {
  sound.setVolumes({
    master: userPrefs.masterVol / 100,
    sfx: userPrefs.sfxVol / 100,
    env: userPrefs.envVol / 100,
    ui: userPrefs.uiVol / 100,
    muted: userPrefs.muted
  });
  if ($('btn-mute')) $('btn-mute').textContent = `SFX: ${userPrefs.muted ? 'OFF' : 'ON'}`;
}
applyAudioPrefs();

function formatKeyCode(code) {
  if (!code) return 'NONE';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'AltLeft' || code === 'AltRight') return 'ALT';
  return code.toUpperCase();
}

function isBindDown(action) {
  const code = userPrefs.binds[action];
  if (code === 'ControlLeft') return !!(keys['ControlLeft'] || keys['ControlRight']);
  if (code === 'ShiftLeft') return !!(keys['ShiftLeft'] || keys['ShiftRight']);
  return !!keys[code];
}

function drawCrosshairPreview() {
  const c = $('ch-preview');
  if (!c) return;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const cx = c.width / 2;
  const cy = c.height / 2;
  const gap = userPrefs.chGap;
  const len = userPrefs.chSize;
  ctx.strokeStyle = userPrefs.chColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - gap - len, cy); ctx.lineTo(cx - gap, cy);
  ctx.moveTo(cx + gap, cy); ctx.lineTo(cx + gap + len, cy);
  ctx.moveTo(cx, cy - gap - len); ctx.lineTo(cx, cy - gap);
  ctx.moveTo(cx, cy + gap); ctx.lineTo(cx, cy + gap + len);
  ctx.stroke();
}

function renderKeybindsUI() {
  const grid = $('keybinds-grid');
  if (!grid) return;
  grid.innerHTML = '';
  for (const action of Object.keys(DEFAULT_BINDS)) {
    const row = document.createElement('div');
    row.className = 'bind-row';
    const active = listeningBind === action;
    row.innerHTML = `
      <span>${BIND_LABELS[action]}</span>
      <button class="bind-key${active ? ' listening' : ''}" data-act="${action}">
        ${active ? 'PRESS...' : formatKeyCode(userPrefs.binds[action])}
      </button>
    `;
    row.querySelector('button').onclick = () => {
      listeningBind = action;
      renderKeybindsUI();
    };
    grid.appendChild(row);
  }
}

function syncSettingsUI() {
  $('opt-sens').value = String(userPrefs.sens);
  $('val-sens').textContent = Number(userPrefs.sens).toFixed(2);
  $('opt-scope-sens').value = String(userPrefs.scopeSens);
  $('val-scope-sens').textContent = Number(userPrefs.scopeSens).toFixed(2);
  $('opt-invert-y').textContent = userPrefs.invertY ? 'ON' : 'OFF';
  $('opt-ch-color').value = userPrefs.chColor;
  $('opt-ch-size').value = String(userPrefs.chSize);
  $('val-ch-size').textContent = String(userPrefs.chSize);
  $('opt-ch-gap').value = String(userPrefs.chGap);
  $('val-ch-gap').textContent = String(userPrefs.chGap);
  $('opt-crouch-mode').textContent = userPrefs.crouchMode === 'toggle' ? 'TOGGLE' : 'HOLD';
  $('opt-vol-master').value = String(userPrefs.masterVol);
  $('val-vol-master').textContent = `${userPrefs.masterVol}%`;
  $('opt-vol-sfx').value = String(userPrefs.sfxVol);
  $('val-vol-sfx').textContent = `${userPrefs.sfxVol}%`;
  $('opt-vol-env').value = String(userPrefs.envVol);
  $('val-vol-env').textContent = `${userPrefs.envVol}%`;
  $('opt-vol-ui').value = String(userPrefs.uiVol);
  $('val-vol-ui').textContent = `${userPrefs.uiVol}%`;
  $('btn-mute').textContent = `SFX: ${userPrefs.muted ? 'OFF' : 'ON'}`;
  drawCrosshairPreview();
  renderKeybindsUI();
}

function openSettingsModal(tab = null) {
  settingsOpen = true;
  listeningBind = null;
  if (document.pointerLockElement) document.exitPointerLock();
  if (tab) setSettingsTab(tab);
  syncSettingsUI();
  $('settings-overlay').classList.remove('hidden');
}

function closeSettingsModal() {
  settingsOpen = false;
  listeningBind = null;
  $('settings-overlay').classList.add('hidden');
  if (inGame && !browserOpen && !cheatMenuOpen && !scoreboardOpen && !chatOpen && !trialActive) {
    requestLock();
  }
}

function setSettingsTab(tab) {
  ['aim', 'controls', 'sound'].forEach(t => {
    $('stab-' + t).classList.toggle('active', t === tab);
    $('spanel-' + t).classList.toggle('hidden', t !== tab);
  });
}

// Keys
const keys = {};

// ================== RESIZE ==================
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  espCanvas.width = w;
  espCanvas.height = h;
}
window.addEventListener('resize', onResize);
onResize();

// ================== LAN INFO ==================
fetch('/api/info')
  .then(r => r.json())
  .then(info => {
    const ip = (info.lanIPs && info.lanIPs[0]) || 'localhost';
    const url = `http://${ip}:${info.port}`;
    $('lan-info').querySelector('span').textContent = `Friends on Wi-Fi: ${url}`;
    $('btn-copy-lan').onclick = () => {
      navigator.clipboard?.writeText(url);
      $('btn-copy-lan').textContent = 'COPIED!';
      setTimeout(() => ($('btn-copy-lan').textContent = 'COPY'), 1400);
    };
  })
  .catch(() => {
    $('lan-info').querySelector('span').textContent = 'Play solo vs AI or open via node server.js for LAN.';
  });

// ================== CHAT & KILLFEED ==================
function addChat(sender, text, team = 'SYS') {
  const wrap = $('chat-messages');
  const div = document.createElement('div');
  div.className = 'chat-line' + (team === 'SYS' ? ' sys' : team === 'WARN' ? ' warn' : '');
  if (team === 'SYS' || team === 'WARN') {
    div.textContent = text;
  } else {
    const cls = team === 'CT' ? 'ct' : 't';
    div.innerHTML = `<span class="${cls}">${escapeHtml(sender)}:</span> ${escapeHtml(text)}`;
  }
  wrap.appendChild(div);
  while (wrap.children.length > 7) wrap.removeChild(wrap.firstChild);
}

function addKillfeed(killerName, victimName, weapon, hs, sus) {
  const kf = $('killfeed');
  const item = document.createElement('div');
  item.className = 'kf-item';
  item.innerHTML = `
    <span style="color:#ffdf80;font-weight:bold;">${escapeHtml(killerName)}</span>
    <span style="color:#aaa;">[${weapon.toUpperCase()}${hs ? ' HS' : ''}]</span>
    <span style="color:#fff;">${escapeHtml(victimName)}</span>
    ${sus ? '<span class="kf-sus">SUS?</span>' : ''}
  `;
  kf.appendChild(item);
  setTimeout(() => item.remove(), 6500);
  while (kf.children.length > 6) kf.removeChild(kf.firstChild);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function addMoney(amount, label = '') {
  player.money = Math.min(16000, Math.max(0, player.money + amount));
  if (amount > 0 && label) {
    addChat('SYS', `[CASH] +$${amount} (${label}) — Balance: $${player.money}`, 'SYS');
  }
  if ($('browser-money')) $('browser-money').textContent = `$${player.money}`;
}

let browserTab = 'cheats'; // 'cheats' | 'buy'

function setBrowserTab(tab) {
  browserTab = tab;
  $('tab-cheats').classList.toggle('active', tab === 'cheats');
  $('tab-buy').classList.toggle('active', tab === 'buy');
  $('cheat-grid').classList.toggle('hidden', tab !== 'cheats');
  $('buy-grid').classList.toggle('hidden', tab !== 'buy');
  if ($('btn-undo-buy')) $('btn-undo-buy').classList.toggle('hidden', tab !== 'buy');
  if (tab === 'cheats') renderCheatBrowser();
  else renderBuyMenu();
}

const PRIMARY_WEAPONS = ['ak47', 'fcar', 'lewis', 'lh1', 'awp', 'm11', 'p90', 'shotgun', 'sa1216'];
const SECONDARY_WEAPONS = ['deagle', 'v9s'];
let buyHistory = [];

function canUndoPurchase(entry) {
  if (!entry) return false;
  if (entry.type === 'weapon') {
    const w = WEAPONS[entry.id];
    return player.ownedWeapons.has(entry.id) &&
      player.ammo[entry.id] === w.mag &&
      player.reserve[entry.id] === w.reserve;
  }
  if (entry.type === 'grenade') {
    return player.ownedWeapons.has(entry.id) && (player.ammo[entry.id] || 0) > 0;
  }
  if (entry.id === 'armor') {
    return player.armor >= 100;
  }
  if (entry.id === 'defusekit') {
    return player.hasDefuseKit;
  }
  return false;
}

function getLastUndoable() {
  for (let i = buyHistory.length - 1; i >= 0; i--) {
    if (canUndoPurchase(buyHistory[i])) return buyHistory[i];
  }
  return null;
}

function updateUndoButton() {
  const btn = $('btn-undo-buy');
  if (!btn) return;
  const last = getLastUndoable();
  if (last) {
    btn.disabled = false;
    btn.textContent = `↩ UNDO ${last.name} (+$${last.price})`;
  } else {
    btn.disabled = true;
    btn.textContent = '↩ UNDO';
  }
}

function undoLastBuy() {
  while (buyHistory.length > 0) {
    const entry = buyHistory.pop();
    if (!canUndoPurchase(entry)) continue;

    player.money += entry.price;
    sound.playToggle(false);

    if (entry.type === 'weapon') {
      player.ownedWeapons.delete(entry.id);
      if (player.weapon === entry.id) {
        switchWeapon(getBestFallbackWeapon());
      }
    } else if (entry.type === 'grenade') {
      player.ammo[entry.id] = 0;
      player.ownedWeapons.delete(entry.id);
      if (player.weapon === entry.id) {
        switchWeapon(getBestFallbackWeapon());
      }
    } else if (entry.id === 'armor') {
      player.armor = entry.prevArmor ?? 0;
    } else if (entry.id === 'defusekit') {
      player.hasDefuseKit = false;
    }

    addChat('SYS', `[REFUND] Undid ${entry.name} (+$${entry.price}) — Balance: $${player.money}`, 'SYS');
    renderBuyMenu();
    return;
  }
  updateUndoButton();
}

function renderBuyMenu() {
  const grid = $('buy-grid');
  grid.innerHTML = '';
  $('browser-money').textContent = `$${player.money}`;
  const ownedPrimary = PRIMARY_WEAPONS.find((id) => player.ownedWeapons.has(id)) || null;
  updateUndoButton();

  for (const cat of BUY_CATEGORIES) {
    const items = SHOP_ITEMS
      .filter(item => item.category === cat && !(item.id === 'defusekit' && player.team !== 'CT'))
      .sort((a, b) => a.price - b.price);
    if (items.length === 0) continue;

    const header = document.createElement('div');
    header.className = 'buy-category-header';
    header.textContent = `// ${cat}`;
    grid.appendChild(header);

    for (const item of items) {
      const isOwned = (item.type === 'weapon' && player.ownedWeapons.has(item.id)) ||
                      (item.type === 'grenade' && (player.ammo[item.id] || 0) >= 1) ||
                      (item.id === 'armor' && player.armor >= 100) ||
                      (item.id === 'defusekit' && player.hasDefuseKit);
      const slotFull = item.type === 'weapon' && PRIMARY_WEAPONS.includes(item.id) && !!ownedPrimary && !isOwned;
      const canAfford = player.money >= item.price;

      const btnLabel = isOwned
        ? '✔ OWNED / EQUIPPED'
        : (slotFull
            ? `SLOT FULL (${WEAPONS[ownedPrimary].name})`
            : (canAfford ? 'BUY — $' + item.price : 'NEED $' + (item.price - player.money)));

      const card = document.createElement('div');
      card.className = 'cheat-card' + (isOwned ? ' active' : '');
      card.innerHTML = `
        <div class="cheat-card-top">
          <span class="cheat-name">${item.name}</span>
          <span class="price-tag">${item.price === 0 ? 'FREE' : '$' + item.price}</span>
        </div>
        <div class="cheat-desc">${item.desc}</div>
        <button class="cheat-btn ${isOwned ? 'on' : (!slotFull && canAfford ? 'dl' : 'broke')}" id="buybtn-${item.id}" ${slotFull ? 'disabled' : ''}>
          ${btnLabel}
        </button>
      `;
      grid.appendChild(card);

      card.querySelector(`#buybtn-${item.id}`).onclick = () => {
        if (isOwned) {
          if (item.type === 'weapon') switchWeapon(item.id);
          return;
        }
        if (slotFull) {
          addChat('WARN', `Primary slot full! You can only carry 1 primary weapon besides your sidearm (${WEAPONS[ownedPrimary].name}).`, 'WARN');
          return;
        }
        if (!canAfford) return;
        player.money -= item.price;
        sound.playToggle(true);
        const prevArmor = player.armor;
        if (item.type === 'weapon') {
          player.ownedWeapons.add(item.id);
          player.ammo[item.id] = WEAPONS[item.id].mag;
          player.reserve[item.id] = WEAPONS[item.id].reserve;
          switchWeapon(item.id);
          addChat('SYS', `[BUY] Purchased ${item.name} for $${item.price}!`, 'SYS');
        } else if (item.type === 'grenade') {
          player.ownedWeapons.add(item.id);
          player.ammo[item.id] = 1;
          switchWeapon(item.id);
          addChat('SYS', `[BUY] Purchased ${item.name}! Press [4] & Left-Click to throw.`, 'SYS');
        } else if (item.id === 'armor') {
          player.armor = 100;
          addChat('SYS', `[BUY] Purchased Kevlar + Helmet!`, 'SYS');
        } else if (item.id === 'defusekit') {
          player.hasDefuseKit = true;
          addChat('SYS', `[BUY] Purchased Defuse Kit! (2.5s defuse)`, 'SYS');
        }
        if (item.price > 0) {
          buyHistory.push({ id: item.id, name: item.name, type: item.type, price: item.price, prevArmor });
        }
        renderBuyMenu();
      };
    }
  }
}

// ================== CHEAT BROWSER & MENU ==================
function renderCheatBrowser() {
  const grid = $('cheat-grid');
  grid.innerHTML = '';
  let totalSus = 0;
  for (const id of player.activeCheats) totalSus += CHEAT_BY_ID[id]?.susWeight || 10;
  $('browser-money').textContent = `$${player.money}`;
  $('browser-active-count').textContent = String(player.activeCheats.size);
  const riskEl = $('browser-sus-risk');
  if (totalSus === 0) { riskEl.textContent = 'CLEAN'; riskEl.style.color = '#4dff6b'; }
  else if (totalSus < 25) { riskEl.textContent = 'LOW'; riskEl.style.color = '#a8ff78'; }
  else if (totalSus < 55) { riskEl.textContent = 'MEDIUM'; riskEl.style.color = '#ffba26'; }
  else if (totalSus < 90) { riskEl.textContent = 'HIGH'; riskEl.style.color = '#ff7043'; }
  else { riskEl.textContent = 'INSTA-BAN'; riskEl.style.color = '#ff3c3c'; }

  const CHEAT_CATEGORIES = [
    { key: 'AIM',  label: 'AIM' },
    { key: 'ESP',  label: 'ESP / WALLS' },
    { key: 'MOVE', label: 'MOVEMENT' },
    { key: 'MISC', label: 'MISC / TROLL' }
  ];

  for (const cat of CHEAT_CATEGORIES) {
    const items = CHEATS
      .filter(c => c.category === cat.key)
      .sort((a, b) => a.price - b.price);
    if (items.length === 0) continue;

    const header = document.createElement('div');
    header.className = 'buy-category-header';
    header.textContent = `// ${cat.label}`;
    grid.appendChild(header);

    for (const c of items) {
      const owned = player.downloadedCheats.has(c.id);
      const active = player.activeCheats.has(c.id);
      const suspended = player.hackBanRounds > 0;
      const canAfford = player.money >= c.price;
      const card = document.createElement('div');
      card.className = 'cheat-card' + (active ? ' active' : '');
      card.innerHTML = `
        <div class="cheat-card-top">
          <span class="cheat-name">${c.name}</span>
          <span class="sus-badge sus-${c.sus}">${c.sus}</span>
        </div>
        <div class="cheat-desc">${c.desc}</div>
        <div class="cheat-meta">
          <span class="price-tag">${owned ? 'OWNED' : '$' + c.price}</span>
          <span>by ${c.uploader} • ${c.size}</span>
        </div>
        <div class="dl-bar hidden" id="dlbar-${c.id}"><div class="dl-fill" id="dlfill-${c.id}"></div></div>
        <button class="cheat-btn ${suspended ? 'broke' : (owned ? (active ? 'on' : 'off') : (canAfford ? 'dl' : 'broke'))}" id="cbtn-${c.id}">
          ${suspended ? 'LOCKED (' + player.hackBanRounds + 'R LEFT)' : (owned ? (active ? '✔ ENABLED (Click to disable)' : 'ENABLE CHEAT') : (canAfford ? '⬇ BUY & DOWNLOAD ($' + c.price + ')' : 'NEED $' + (c.price - player.money)))}
        </button>
      `;
      grid.appendChild(card);

      card.querySelector(`#cbtn-${c.id}`).onclick = () => {
        if (player.hackBanRounds > 0) {
          addChat('WARN', `Hack-suspended for ${player.hackBanRounds} more round(s)! Play legit!`, 'WARN');
          return;
        }
        if (!player.downloadedCheats.has(c.id)) {
          if (player.money < c.price) return;
          player.money -= c.price;
          $('browser-money').textContent = `$${player.money}`;
          const btn = $(`cbtn-${c.id}`);
          const bar = $(`dlbar-${c.id}`);
          const fill = $(`dlfill-${c.id}`);
          btn.disabled = true;
          btn.textContent = 'DOWNLOADING...';
          bar.classList.remove('hidden');
          sound.playDownload();
          const start = performance.now();
          const tick = () => {
            const pct = Math.min(100, ((performance.now() - start) / c.dlTime) * 100);
            fill.style.width = pct + '%';
            if (pct < 100) {
              requestAnimationFrame(tick);
            } else {
              player.downloadedCheats.add(c.id);
              toggleCheat(c.id, true);
              renderCheatBrowser();
              renderCheatMenu();
            }
          };
          requestAnimationFrame(tick);
        } else {
          toggleCheat(c.id);
          renderCheatBrowser();
          renderCheatMenu();
        }
      };
    }
  }
}

function toggleCheat(id, forceState = null) {
  if (!player.downloadedCheats.has(id)) return;
  const want = forceState !== null ? forceState : !player.activeCheats.has(id);
  if (want && player.hackBanRounds > 0) {
    addChat('WARN', `Cannot enable hacks — suspended for ${player.hackBanRounds} more round(s)!`, 'WARN');
    return;
  }
  if (want) {
    player.activeCheats.add(id);
    player.cheatHistory.add(id);
    sound.playToggle(true);
    addChat('SYS', `[CLIENT] Injected ${CHEAT_BY_ID[id].name}`, 'SYS');
  } else {
    player.activeCheats.delete(id);
    sound.playToggle(false);
  }
  updateActiveCheatStrip();
}

function updateActiveCheatStrip() {
  const strip = $('active-cheats-strip');
  strip.innerHTML = '';
  for (const id of player.activeCheats) {
    const pill = document.createElement('span');
    pill.className = 'cheat-pill';
    pill.textContent = id.toUpperCase();
    strip.appendChild(pill);
  }
}

function renderCheatMenu() {
  const list = $('cheat-menu-list');
  list.innerHTML = '';
  if (player.downloadedCheats.size === 0) {
    list.innerHTML = '<div style="font-size:11px;color:#999;padding:6px;">No cheats downloaded yet.<br/>Press [B] to open the Cheat Browser!</div>';
    return;
  }
  for (const id of player.downloadedCheats) {
    const c = CHEAT_BY_ID[id];
    const on = player.activeCheats.has(id);
    const row = document.createElement('div');
    row.className = 'cm-row' + (on ? ' on' : '');
    row.innerHTML = `<span>${c.name}</span><span>${on ? '[ON]' : '[OFF]'}</span>`;
    row.onclick = () => {
      toggleCheat(id);
      renderCheatMenu();
    };
    list.appendChild(row);
  }
}

// ================== SPAWNING & BOTS ==================
function getRandomSpawn(team, slotIdx = null) {
  const arr = team === 'CT' ? CT_SPAWNS : T_SPAWNS;
  if (slotIdx !== null) {
    const sp = arr[slotIdx % arr.length];
    return new THREE.Vector3(sp.x, 0, sp.z);
  }
  const sp = arr[Math.floor(Math.random() * arr.length)];
  return new THREE.Vector3(sp.x + (Math.random() - 0.5) * 1.4, 0, sp.z + (Math.random() - 0.5) * 1.4);
}

function respawnLocal() {
  const sp = getRandomSpawn(player.team, 0);
  player.pos.copy(sp);
  player.vel.set(0, 0, 0);
  player.yaw = player.team === 'CT' ? Math.PI : 0;
  player.pitch = 0;
  prevYaw = player.yaw;
  prevPitch = 0;
  swayX = 0; swayY = 0; turnRoll = 0; strafeTilt = 0; landDip = 0; stepSmoothY = 0; crouchAmount = 0; crouchToggled = false;
  player.hp = 100;
  player.alive = true;
  player.reloading = 0;
  const savedHe = player.ammo.he || 0;
  const savedFlash = player.ammo.flash || 0;
  const savedSmoke = player.ammo.smoke || 0;
  const savedPyro = player.ammo.pyro || 0;
  if (!player.ownedWeapons.has('v9s')) {
    player.ownedWeapons.add('v9s');
  }
  player.ammo = { ak47: 30, fcar: 25, lewis: 47, lh1: 15, m11: 32, p90: 50, shotgun: 2, sa1216: 16, awp: 10, deagle: 7, v9s: 16, knife: 99, he: savedHe, flash: savedFlash, smoke: savedSmoke, pyro: savedPyro };
  player.reserve = { ak47: 90, fcar: 75, lewis: 141, lh1: 60, m11: 128, p90: 100, shotgun: 24, sa1216: 48, awp: 30, deagle: 35, v9s: 64, knife: 0, he: 0, flash: 0, smoke: 0, pyro: 0 };
  flashBlindTimer = 0;
  $('flashbang-overlay').style.opacity = '0';
  $('death-banner').classList.add('hidden');
}

function spawnBot(team, name, secretCheats = []) {
  const id = 'bot_' + Math.random().toString(36).slice(2, 8);
  const model = createCharacterMesh(THREE, team);
  const pos = getRandomSpawn(team);
  model.group.position.copy(pos);
  scene.add(model.group);

  const wp = WAYPOINTS[Math.floor(Math.random() * WAYPOINTS.length)];
  const bot = {
    id,
    name,
    team,
    isBot: true,
    model,
    pos,
    yaw: team === 'CT' ? Math.PI : 0,
    pitch: 0,
    hp: 100,
    armor: Math.random() < 0.65 ? 100 : 0,
    hasDefuseKit: team === 'CT' && Math.random() < 0.5,
    alive: true,
    banned: false,
    weapon: (() => {
      const r = Math.random();
      if (r < 0.12) return 'awp';
      if (r < 0.22) return 'lh1';
      if (r < 0.34) return 'lewis';
      if (r < 0.48) return 'fcar';
      if (r < 0.6) return 'm11';
      if (r < 0.72) return 'p90';
      if (r < 0.78) return 'shotgun';
      if (r < 0.86) return 'sa1216';
      if (r < 0.93) return 'deagle';
      return 'ak47';
    })(),
    fireCd: 0.6 + Math.random() * 0.6,
    targetWp: wp,
    strafeDir: Math.random() < 0.5 ? -1 : 1,
    strafeTimer: 1.5,
    respawnTimer: 0,
    kills: 0,
    deaths: 0,
    headshots: 0,
    susScore: 0,
    snaps: 0,
    prefires: 0,
    spinTicks: 0,
    activeCheats: new Set(secretCheats),
    cheatHistory: new Set(secretCheats),
    spinAngle: 0,
    walkPhase: Math.random() * 10,
    path: [],
    pathIdx: 0,
    repathTimer: Math.random() * 0.6,
    lastGoalKey: '',
    stuckTimer: 0,
    stuckCount: 0,
    unstuckTimer: 0,
    unstuckVec: new THREE.Vector3(),
    lastStuckPos: pos.clone(),
    lastSeenPos: null,
    lastSeenTimer: 0
  };
  entities.set(id, bot);
  return bot;
}

function populateBots() {
  // Remove existing bots
  for (const [id, ent] of entities) {
    if (ent.isBot) {
      scene.remove(ent.model.group);
      entities.delete(id);
    }
  }
  const usedNames = new Set([player.name]);
  const pickName = () => {
    const avail = BOT_NAMES.filter(n => !usedNames.has(n));
    const n = avail[Math.floor(Math.random() * avail.length)] || ('Bot_' + Math.floor(Math.random() * 99));
    usedNames.add(n);
    return n;
  };

  // Fill each team up to lobbySettings.teamSize (if botBackfill is enabled)
  const targetPerTeam = lobbySettings.teamSize || 4;
  const ctCount = (player.team === 'CT' ? 1 : 0) + Array.from(entities.values()).filter(e => !e.isBot && e.team === 'CT').length;
  const tCount = (player.team === 'T' ? 1 : 0) + Array.from(entities.values()).filter(e => !e.isBot && e.team === 'T').length;
  const needCT = lobbySettings.botBackfill ? Math.max(0, targetPerTeam - ctCount) : 0;
  const needT = lobbySettings.botBackfill ? Math.max(0, targetPerTeam - tCount) : 0;

  const created = [];
  for (let i = 0; i < needCT; i++) created.push(spawnBot('CT', pickName()));
  for (let i = 0; i < needT; i++) created.push(spawnBot('T', pickName()));

  // Secretly give bots cheats based on lobbySettings (0 if hacks disabled!)
  const shuffled = created.sort(() => Math.random() - 0.5);
  const numCheaters = lobbySettings.hacksEnabled ? Math.min(shuffled.length, lobbySettings.botCheaters ?? 3) : 0;
  for (let i = 0; i < numCheaters; i++) {
    const b = shuffled[i];
    if (i === 0) {
      // Subtle cheater
      b.activeCheats.add('wallhack');
      b.cheatHistory.add('wallhack');
      b.activeCheats.add('norecoil');
      b.cheatHistory.add('norecoil');
    } else if (i === 1) {
      // Bold aimbotter
      b.activeCheats.add('aimbot');
      b.cheatHistory.add('aimbot');
      b.activeCheats.add('radar');
      b.cheatHistory.add('radar');
    } else if (Math.random() < 0.7) {
      // Hilarious rage spinbot!
      b.activeCheats.add('spinbot');
      b.cheatHistory.add('spinbot');
      b.activeCheats.add('aimbot');
      b.cheatHistory.add('aimbot');
    }
  }
}

function addRemotePeer(p) {
  if (p.id === net.id || entities.has(p.id)) return;
  const model = createCharacterMesh(THREE, p.team || 'CT');
  const pos = p.state ? new THREE.Vector3(p.state.x, p.state.y, p.state.z) : getRandomSpawn(p.team || 'CT');
  model.group.position.copy(pos);
  scene.add(model.group);
  entities.set(p.id, {
    id: p.id,
    name: p.name || 'Player',
    team: p.team || 'CT',
    isBot: false,
    model,
    pos,
    yaw: p.state?.yaw || 0,
    pitch: p.state?.pitch || 0,
    hp: p.state?.hp ?? 100,
    alive: p.state?.alive !== false,
    banned: !!p.banned,
    weapon: p.state?.weapon || 'ak47',
    kills: p.kills || 0,
    deaths: p.deaths || 0,
    headshots: p.headshots || 0,
    susScore: 0,
    snaps: 0,
    prefires: 0,
    spinTicks: 0,
    activeCheats: new Set(),
    cheatHistory: new Set(),
    spinbot: false,
    spinAngle: 0,
    walkPhase: 0
  });
}

// ================== SHOOTING & HIT DETECTION ==================
function getAimRay() {
  const eye = new THREE.Vector3(player.pos.x, player.pos.y + THREE.MathUtils.lerp(1.62, 1.15, crouchAmount), player.pos.z);
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(player.pitch, player.yaw, 0, 'YXZ')).normalize();
  return { eye, dir };
}

// ================== THROWN GRENADES (M67 HE, M-84 FLASH, M18 SMOKE) ==================
const activeGrenades = [];
const activeSmokes = [];
const activeFires = [];
const droppedWeapons = [];
const DROPPED_WEAPON_RADIUS = 2.6;
const MAX_DROPPED_WEAPONS = 24;
let dropSeq = 0;
let isBombInteractAvailable = false;
let flashBlindTimer = 0;
let flashMaxDur = 1.0;

function isDroppableWeapon(weaponId) {
  return !!WEAPONS[weaponId] && weaponId !== 'knife';
}

function isDeathDropWeapon(weaponId) {
  return !!WEAPONS[weaponId] && (PRIMARY_WEAPONS.includes(weaponId) || weaponId === 'deagle');
}

function getBestFallbackWeapon() {
  const ownedPrimary = PRIMARY_WEAPONS.find(id => player.ownedWeapons.has(id));
  if (ownedPrimary) return ownedPrimary;
  if (player.ownedWeapons.has('deagle')) return 'deagle';
  if (player.ownedWeapons.has('v9s')) return 'v9s';
  const ownedNade = GRENADE_IDS.find(id => player.ownedWeapons.has(id) && (player.ammo[id] || 0) > 0);
  if (ownedNade) return ownedNade;
  return 'knife';
}

function disposeDroppedWeaponGroup(group) {
  scene.remove(group);
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
      else obj.material.dispose();
    }
  });
}

function removeDroppedWeaponById(id) {
  const idx = droppedWeapons.findIndex(d => d.id === id);
  if (idx === -1) return null;
  const [item] = droppedWeapons.splice(idx, 1);
  disposeDroppedWeaponGroup(item.group);
  return item;
}

function clearDroppedWeapons() {
  while (droppedWeapons.length > 0) {
    const item = droppedWeapons.pop();
    disposeDroppedWeaponGroup(item.group);
  }
}

function spawnDroppedWeapon(weaponId, pos, ammo = null, reserve = null, dropId = null, broadcast = true, vel = null) {
  if (!isDroppableWeapon(weaponId)) return null;
  const w = WEAPONS[weaponId];
  const id = dropId || `wd_${net.id || 'solo'}_${Date.now().toString(36)}_${++dropSeq}`;
  if (droppedWeapons.some(d => d.id === id)) return null;

  const finalAmmo = ammo !== null ? Math.max(0, Math.min(w.mag, ammo)) : w.mag;
  const finalReserve = reserve !== null ? Math.max(0, Math.min(w.reserve, reserve)) : w.reserve;

  while (droppedWeapons.length >= MAX_DROPPED_WEAPONS) {
    const oldest = droppedWeapons.shift();
    disposeDroppedWeaponGroup(oldest.group);
  }

  const group = new THREE.Group();
  const baseFloor = getFloorHeight(pos.x, pos.z, 0.25, (pos.y || 0) + 0.6);
  const startY = Math.max(baseFloor, pos.y || 0) + 0.28;
  group.position.set(pos.x, startY, pos.z);

  const weaponMesh = buildWeaponProp(THREE, weaponId);
  const isNade = GRENADE_IDS.includes(weaponId);
  const scale = isNade
    ? 1.55
    : (SECONDARY_WEAPONS.includes(weaponId) ? 1.45 : (weaponId === 'awp' || weaponId === 'lh1' ? 1.0 : 1.15));
  weaponMesh.scale.setScalar(scale);
  weaponMesh.position.y = 0.26;
  weaponMesh.rotation.z = isNade ? 0.1 : Math.PI * 0.14;
  group.add(weaponMesh);

  const ringColor = weaponId === 'awp'
    ? 0xffc83b
    : weaponId === 'he'
      ? 0x7cb342
      : weaponId === 'flash'
        ? 0xf5f5dc
        : weaponId === 'smoke'
          ? 0xb0bec5
          : weaponId === 'pyro'
            ? 0xff7043
            : (SECONDARY_WEAPONS.includes(weaponId) ? 0xb8d4f2 : 0x5ee6ff);
  const ringMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 20), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.22;
  group.add(ring);

  scene.add(group);

  const dropVel = vel
    ? { x: vel.x, y: vel.y, z: vel.z }
    : { x: (Math.random() - 0.5) * 2.2, y: 2.8, z: (Math.random() - 0.5) * 2.2 };

  const item = {
    id,
    weaponId,
    ammo: finalAmmo,
    reserve: finalReserve,
    pos: group.position.clone(),
    group,
    weaponMesh,
    ring,
    ringMat,
    phase: Math.random() * Math.PI * 2,
    age: 0,
    grounded: false,
    vel: dropVel
  };
  droppedWeapons.push(item);

  if (broadcast && net.connected) {
    net.send({
      type: 'round_event',
      event: 'weapon_drop',
      data: { id, weaponId, x: pos.x, y: pos.y || 0, z: pos.z, ammo: finalAmmo, reserve: finalReserve, vx: dropVel.x, vy: dropVel.y, vz: dropVel.z }
    });
  }
  return item;
}

function updateDroppedWeapons(dt) {
  const lim = MAP_HALF - 2.0;
  for (let i = 0; i < droppedWeapons.length; i++) {
    const d = droppedWeapons[i];
    d.age += dt;
    if (!d.grounded) {
      d.vel.y -= 18 * dt;
      d.pos.x = Math.max(-lim, Math.min(lim, d.pos.x + d.vel.x * dt));
      d.pos.z = Math.max(-lim, Math.min(lim, d.pos.z + d.vel.z * dt));
      d.pos.y += d.vel.y * dt;
      const floorY = getFloorHeight(d.pos.x, d.pos.z, 0.25, d.pos.y + 0.5) + 0.26;
      if (d.pos.y <= floorY) {
        d.pos.y = floorY;
        d.vel.y = 0;
        d.vel.x *= 0.2;
        d.vel.z *= 0.2;
        d.grounded = true;
      }
      d.group.position.copy(d.pos);
    }
    d.weaponMesh.rotation.y += dt * 1.15;
    d.weaponMesh.position.y = 0.24 + Math.sin(animClock * 2.8 + d.phase) * 0.055;
    d.ringMat.opacity = 0.28 + Math.sin(animClock * 3.6 + d.phase) * 0.14;
  }
}

function getNearbyDroppedWeapon() {
  if (!player.alive || player.banned || droppedWeapons.length === 0) return null;
  let best = null;
  let bestDist = DROPPED_WEAPON_RADIUS;
  for (let i = 0; i < droppedWeapons.length; i++) {
    const d = droppedWeapons[i];
    if (Math.abs(player.pos.y - (d.pos.y - 0.26)) > 1.8) continue;
    const dist = Math.hypot(player.pos.x - d.pos.x, player.pos.z - d.pos.z);
    if (dist >= bestDist) continue;

    const w = WEAPONS[d.weaponId];
    const isPrimary = PRIMARY_WEAPONS.includes(d.weaponId);
    const isNade = GRENADE_IDS.includes(d.weaponId);
    const ownedSame = isNade
      ? (player.ownedWeapons.has(d.weaponId) && (player.ammo[d.weaponId] || 0) > 0)
      : player.ownedWeapons.has(d.weaponId);
    const ammoOnly = !isNade && ownedSame && (player.ammo[d.weaponId] < w.mag || player.reserve[d.weaponId] < w.reserve);
    if (ownedSame && !ammoOnly) continue;

    const swapWeaponId = (!ownedSame && isPrimary)
      ? (PRIMARY_WEAPONS.find(id => player.ownedWeapons.has(id)) || null)
      : null;

    bestDist = dist;
    best = { item: d, swapWeaponId, ammoOnly };
  }
  return best;
}

function tryPickupDroppedWeapon() {
  const candidate = getNearbyDroppedWeapon();
  if (!candidate) return false;
  const { item, swapWeaponId, ammoOnly } = candidate;
  const w = WEAPONS[item.weaponId];

  // Remove locally & notify multiplayer room
  removeDroppedWeaponById(item.id);
  if (net.connected) {
    net.send({ type: 'round_event', event: 'weapon_pickup', data: { id: item.id } });
  }

  if (ammoOnly) {
    const needMag = w.mag - player.ammo[item.weaponId];
    const takeMag = Math.min(needMag, item.ammo);
    const leftover = (item.ammo - takeMag) + item.reserve;
    player.ammo[item.weaponId] += takeMag;
    player.reserve[item.weaponId] = Math.min(w.reserve, player.reserve[item.weaponId] + leftover);
    sound.playToggle(true);
    addChat('SYS', `[LOOT] Took ${w.name} ammo!`, 'SYS');
    return true;
  }

  // Drop existing primary weapon if swapping
  if (swapWeaponId) {
    const oldAmmo = player.ammo[swapWeaponId] ?? WEAPONS[swapWeaponId].mag;
    const oldReserve = player.reserve[swapWeaponId] ?? WEAPONS[swapWeaponId].reserve;
    player.ownedWeapons.delete(swapWeaponId);
    const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const dropPos = player.pos.clone().addScaledVector(fwd, 0.85);
    spawnDroppedWeapon(swapWeaponId, dropPos, oldAmmo, oldReserve, null, true, {
      x: fwd.x * 2.6,
      y: 2.9,
      z: fwd.z * 2.6
    });
  }

  const isNade = GRENADE_IDS.includes(item.weaponId);
  player.ownedWeapons.add(item.weaponId);
  player.ammo[item.weaponId] = isNade ? 1 : item.ammo;
  player.reserve[item.weaponId] = isNade ? 0 : item.reserve;
  switchWeapon(item.weaponId);
  sound.playToggle(true);
  addChat(
    'SYS',
    isNade
      ? `[LOOT] Picked up ${w.name}!`
      : swapWeaponId
        ? `[LOOT] Swapped ${WEAPONS[swapWeaponId].name} → ${w.name} (${item.ammo}/${item.reserve})`
        : `[LOOT] Picked up ${w.name} (${item.ammo}/${item.reserve})!`,
    'SYS'
  );
  return true;
}

function dropCurrentWeapon() {
  if (!player.alive || player.banned) return false;
  const wId = player.weapon;
  if (!isDroppableWeapon(wId)) {
    addChat('WARN', `Can't drop your ${WEAPONS[wId]?.name || 'knife'}!`, 'WARN');
    return false;
  }
  const w = WEAPONS[wId];
  const isNade = GRENADE_IDS.includes(wId);
  const curAmmo = isNade ? 1 : (player.ammo[wId] ?? w.mag);
  const curReserve = isNade ? 0 : (player.reserve[wId] ?? w.reserve);
  if (isNade && (player.ammo[wId] || 0) <= 0) return false;

  player.ownedWeapons.delete(wId);
  if (isNade) player.ammo[wId] = 0;

  const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const dropPos = player.pos.clone().addScaledVector(fwd, 0.75);
  dropPos.y = (player.pos.y || 0) + 0.9;
  spawnDroppedWeapon(wId, dropPos, curAmmo, curReserve, null, true, {
    x: fwd.x * 5.2,
    y: 2.6 + Math.max(-1.0, Math.min(2.2, player.pitch * 3.0)),
    z: fwd.z * 5.2
  });

  switchWeapon(getBestFallbackWeapon());
  sound.playToggle(false);
  addChat(
    'SYS',
    isNade
      ? `[DROP] Dropped ${w.name}!`
      : `[DROP] Dropped ${w.name} (${curAmmo}/${curReserve})!`,
    'SYS'
  );
  return true;
}

function spawnFirePool(pos, ownerId, ownerName, ownerTeam) {
  // Smoke puts out pyro fire (classic CS interaction!)
  for (const s of activeSmokes) {
    if (Math.hypot(s.pos.x - pos.x, s.pos.z - pos.z) < s.radius + 2.0) {
      sound.playSmokePop();
      return;
    }
  }
  sound.playPyroIgnite();
  const group = new THREE.Group();
  const baseY = Math.max(0.04, getFloorHeight(pos.x, pos.z, 0.3, pos.y + 0.5) + 0.04);
  group.position.set(pos.x, baseY, pos.z);

  const scorch = new THREE.Mesh(
    new THREE.CircleGeometry(5.3, 24),
    new THREE.MeshBasicMaterial({ color: 0x24160e, transparent: true, opacity: 0.72, depthWrite: false })
  );
  scorch.rotation.x = -Math.PI / 2;
  group.add(scorch);

  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(3.7, 5.3, 28),
    new THREE.MeshBasicMaterial({ color: 0xff621a, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false })
  );
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 0.02;
  group.add(glowRing);

  const flames = [];
  const fCols = [0xff4500, 0xff8c00, 0xffd02b, 0xff2a00];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.25;
    const rad = i < 5 ? 0.95 : (i < 11 ? 2.65 : 4.25);
    const h = 1.1 + (i % 4) * 0.34;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.5 + (i % 3) * 0.16, h, 6),
      new THREE.MeshBasicMaterial({ color: fCols[i % fCols.length], transparent: true, opacity: 0.85, depthWrite: false })
    );
    cone.position.set(Math.cos(a) * rad, h / 2, Math.sin(a) * rad);
    group.add(cone);
    flames.push({ mesh: cone, baseH: h, phase: i * 1.1 });
  }

  const light = new THREE.PointLight(0xff7722, 7.5, 20);
  light.position.set(0, 1.45, 0);
  group.add(light);

  scene.add(group);
  activeFires.push({
    group, flames, light, scorch, glowRing,
    pos: group.position.clone(),
    radius: 5.4,
    age: 0,
    life: 7.5,
    tickAccum: 0,
    ownerId, ownerName, ownerTeam
  });
}

function updateFires(dt) {
  for (let i = activeFires.length - 1; i >= 0; i--) {
    const f = activeFires[i];
    f.age += dt;
    const fadeOut = Math.min(1, (f.life - f.age) / 1.4);
    f.light.intensity = fadeOut * (5.5 + Math.sin(f.age * 16) * 1.4);
    f.scorch.material.opacity = fadeOut * 0.72;
    f.glowRing.material.opacity = fadeOut * (0.3 + Math.sin(f.age * 10) * 0.1);
    for (const fl of f.flames) {
      const flick = 0.72 + Math.sin(f.age * 14 + fl.phase) * 0.28;
      fl.mesh.scale.set(1, flick * fadeOut, 1);
      fl.mesh.position.y = (fl.baseH * flick * fadeOut) / 2;
      fl.mesh.material.opacity = fadeOut * 0.84;
    }

    // Apply burn Damage-Over-Time every 0.35s
    f.tickAccum += dt;
    if (f.tickAccum >= 0.35 && f.age < f.life - 0.5) {
      f.tickAccum = 0;
      const dmg = 13; // ~37 DPS
      const attackerObj = f.ownerId === 'local'
        ? player
        : (entities.get(f.ownerId) || { id: f.ownerId, name: f.ownerName, team: f.ownerTeam, kills: 0, headshots: 0, activeCheats: new Set() });

      for (const ent of entities.values()) {
        if (!ent.isBot || !ent.alive || ent.banned) continue;
        if (Math.hypot(ent.pos.x - f.pos.x, ent.pos.z - f.pos.z) < f.radius && Math.abs(ent.pos.y - f.pos.y) < 1.8) {
          damageEntity(ent, dmg, attackerObj, 'pyro', false);
        }
      }
      if (player.alive && !player.banned && Math.hypot(player.pos.x - f.pos.x, player.pos.z - f.pos.z) < f.radius && Math.abs(player.pos.y - f.pos.y) < 1.8) {
        damageLocal(f.ownerId === 'local' ? 6 : dmg, f.ownerName, f.ownerId, f.ownerTeam, 'pyro', false, false);
      }
    }

    if (f.age >= f.life) {
      scene.remove(f.group);
      f.flames.forEach(fl => { fl.mesh.geometry.dispose(); fl.mesh.material.dispose(); });
      activeFires.splice(i, 1);
    }
  }
}

function spawnSmokeCloud(pos) {
  // Smoke extinguishes any nearby pyro fire pools!
  for (let i = activeFires.length - 1; i >= 0; i--) {
    const f = activeFires[i];
    if (Math.hypot(f.pos.x - pos.x, f.pos.z - pos.z) < 7.2) {
      scene.remove(f.group);
      f.flames.forEach(fl => { fl.mesh.geometry.dispose(); fl.mesh.material.dispose(); });
      activeFires.splice(i, 1);
    }
  }
  sound.playSmokePop();
  const group = new THREE.Group();
  group.position.set(pos.x, Math.max(0.2, pos.y), pos.z);
  const palette = [0xd4d8dc, 0xbec3c9, 0xadb2b8, 0xe2e5e8];
  const puffs = [];
  for (let i = 0; i < 18; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: palette[i % palette.length],
      roughness: 1.0,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const rad = 1.9 + (i % 4) * 0.58;
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), mat);
    const a = (i / 18) * Math.PI * 2;
    const spread = i < 4 ? 0.7 : (i < 11 ? 2.55 : 4.05);
    const by = i < 6 ? 1.5 + (i % 3) * 0.8 : 0.85 + (i % 4) * 0.65;
    mesh.position.set(Math.cos(a) * spread, by, Math.sin(a) * spread);
    group.add(mesh);
    puffs.push({ mesh, baseY: by, phase: i * 0.9, baseScale: 1 });
  }
  scene.add(group);
  activeSmokes.push({ group, puffs, pos: group.position.clone(), radius: 5.8, age: 0, life: 14.0 });
}

function isBlockedBySmoke(a, b) {
  if (activeSmokes.length === 0) return false;
  const abx = b.x - a.x, abz = b.z - a.z;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 0.01) return false;
  for (const s of activeSmokes) {
    if (s.age < 0.6 || s.age > s.life - 1.5) continue;
    const t = Math.max(0, Math.min(1, ((s.pos.x - a.x) * abx + (s.pos.z - a.z) * abz) / lenSq));
    const cx = a.x + abx * t;
    const cz = a.z + abz * t;
    const d = Math.hypot(cx - s.pos.x, cz - s.pos.z);
    if (d < s.radius) return true;
  }
  return false;
}

function updateSmokes(dt) {
  for (let i = activeSmokes.length - 1; i >= 0; i--) {
    const s = activeSmokes[i];
    s.age += dt;
    const fadeIn = Math.min(1, s.age / 1.15);
    const fadeOut = Math.min(1, (s.life - s.age) / 2.6);
    const env = Math.max(0, Math.min(fadeIn, fadeOut));
    s.puffs.forEach((p, idx) => {
      const drift = Math.sin(s.age * 0.8 + p.phase) * 0.25;
      p.mesh.position.y = p.baseY + drift + s.age * 0.025;
      p.mesh.rotation.y += dt * (idx % 2 === 0 ? 0.2 : -0.18);
      p.mesh.scale.setScalar(0.55 + fadeIn * 0.6 + Math.sin(s.age + p.phase) * 0.05);
      p.mesh.material.opacity = env * 0.78;
    });
    if (s.age >= s.life) {
      scene.remove(s.group);
      s.puffs.forEach(p => { p.mesh.geometry.dispose(); p.mesh.material.dispose(); });
      activeSmokes.splice(i, 1);
    }
  }
}

function spawnGrenade(origin, vel, ownerId, ownerName, ownerTeam, grenadeType = 'he') {
  const mesh = buildWeaponProp(THREE, grenadeType);
  mesh.scale.setScalar(grenadeType === 'flash' ? 1.4 : (grenadeType === 'smoke' ? 1.3 : (grenadeType === 'pyro' ? 1.4 : 1.35)));
  mesh.position.copy(origin);
  scene.add(mesh);
  activeGrenades.push({
    mesh,
    type: grenadeType,
    pos: origin.clone(),
    vel: vel.clone(),
    fuse: grenadeType === 'flash' ? 1.4 : (grenadeType === 'smoke' ? 1.6 : (grenadeType === 'pyro' ? 1.7 : 1.8)),
    ownerId,
    ownerName,
    ownerTeam,
    spin: new THREE.Vector3(Math.random() * 6 + 4, Math.random() * 4, Math.random() * 5)
  });
}

function detonateGrenade(g) {
  if (g.type === 'pyro') {
    spawnFirePool(g.pos, g.ownerId, g.ownerName, g.ownerTeam);
    return;
  }
  if (g.type === 'smoke') {
    spawnSmokeCloud(g.pos);
    return;
  }
  if (g.type === 'flash') {
    vfx.triggerMuzzleLight(g.pos, 0xffffff, 36, 0.25);
    vfx.spawnImpact(g.pos, false, 10);

    // Check player line-of-sight & look angle (turning away saves you!)
    let playerStrength = 0;
    if (player.alive && !player.banned) {
      const { eye, dir } = getAimRay();
      const toFlash = g.pos.clone().sub(eye);
      const dist = toFlash.length();
      if (dist < 26) {
        const fDir = toFlash.clone().divideScalar(Math.max(0.01, dist));
        const wallDist = raycastMap(eye.x, eye.y, eye.z, fDir.x, fDir.y, fDir.z, dist);
        if (wallDist >= dist - 0.5) {
          const facing = dir.dot(fDir); // 1.0 = looking straight at flash, -1.0 = turned around
          const distFactor = Math.max(0.2, 1 - dist / 28);
          const angleFactor = facing > 0.2 ? Math.min(1, (facing - 0.1) / 0.65) : 0.18;
          playerStrength = distFactor * angleFactor;
          const dur = facing > 0.2 ? (1.2 + playerStrength * 2.4) : 0.45;
          flashBlindTimer = Math.max(flashBlindTimer, dur);
          flashMaxDur = Math.max(dur, 0.5);
        }
      }
    }
    sound.playFlashbang(playerStrength > 0 ? Math.min(1, playerStrength + 0.25) : 0.15);

    // Blind AI bots with line-of-sight to the flashbang!
    for (const ent of entities.values()) {
      if (!ent.isBot || !ent.alive || ent.banned) continue;
      const eye = new THREE.Vector3(ent.pos.x, ent.pos.y + 1.55, ent.pos.z);
      const toFlash = g.pos.clone().sub(eye);
      const dist = toFlash.length();
      if (dist < 24) {
        const fDir = toFlash.clone().divideScalar(Math.max(0.01, dist));
        if (raycastMap(eye.x, eye.y, eye.z, fDir.x, fDir.y, fDir.z, dist) >= dist - 0.5) {
          ent.flashTimer = Math.max(ent.flashTimer || 0, 2.8 * (1 - dist / 28) + 0.8);
        }
      }
    }
    return;
  }

  vfx.triggerExplosion(g.pos);
  sound.playExplosion();
  const radius = 9.5;
  const maxDmg = 98;
  const attackerObj = g.ownerId === 'local'
    ? player
    : (entities.get(g.ownerId) || { id: g.ownerId, name: g.ownerName, team: g.ownerTeam, kills: 0, headshots: 0, activeCheats: new Set() });

  // Splash damage to bots
  for (const ent of entities.values()) {
    if (!ent.isBot || !ent.alive || ent.banned) continue;
    if (ent.team === g.ownerTeam && ent.id !== g.ownerId) continue;
    const d = ent.pos.distanceTo(g.pos);
    if (d < radius) {
      const dmg = Math.round(maxDmg * Math.max(0.15, 1 - d / radius));
      damageEntity(ent, dmg, attackerObj, 'he', false);
    }
  }
  // Splash damage to local player (self or enemy grenade)
  if (player.alive && !player.banned && (g.ownerTeam !== player.team || g.ownerId === 'local')) {
    const d = player.pos.distanceTo(g.pos);
    if (d < radius) {
      const mult = g.ownerId === 'local' ? 0.55 : 1.0;
      const dmg = Math.round(maxDmg * Math.max(0.12, 1 - d / radius) * mult);
      damageLocal(dmg, g.ownerName, g.ownerId, g.ownerTeam, 'he', false, false);
    }
  }
}

function updateGrenades(dt) {
  const r = 0.14;
  for (let i = activeGrenades.length - 1; i >= 0; i--) {
    const g = activeGrenades[i];
    g.fuse -= dt;
    g.vel.y -= 20 * dt;
    const next = g.pos.clone().addScaledVector(g.vel, dt);

    // Bounce off map AABBs
    for (let k = 0; k < COLLIDERS.length; k++) {
      const b = COLLIDERS[k];
      if (next.x + r > b.minX && next.x - r < b.maxX &&
          next.y + r > b.minY && next.y - r < b.maxY &&
          next.z + r > b.minZ && next.z - r < b.maxZ) {
        const hitX = g.pos.x + r <= b.minX || g.pos.x - r >= b.maxX;
        const hitY = g.pos.y + r <= b.minY || g.pos.y - r >= b.maxY;
        const hitZ = g.pos.z + r <= b.minZ || g.pos.z - r >= b.maxZ;
        if (hitY) { g.vel.y *= -0.45; g.vel.x *= 0.72; g.vel.z *= 0.72; }
        else if (hitX) { g.vel.x *= -0.58; }
        else if (hitZ) { g.vel.z *= -0.58; }
        sound.playGrenadeBounce();
        next.copy(g.pos).addScaledVector(g.vel, dt * 0.5);
        break;
      }
    }

    // Ground bounce (pyro grenade shatters immediately on ground impact!)
    if (next.y < 0.14) {
      next.y = 0.14;
      if (g.type === 'pyro') {
        g.pos.copy(next);
        g.fuse = 0;
      } else {
        if (Math.abs(g.vel.y) > 1.2) sound.playGrenadeBounce();
        g.vel.y *= -0.44;
        g.vel.x *= 0.74;
        g.vel.z *= 0.74;
      }
    }

    g.pos.copy(next);
    g.mesh.position.copy(g.pos);
    g.mesh.rotation.x += g.spin.x * dt;
    g.mesh.rotation.y += g.spin.y * dt;
    g.mesh.rotation.z += g.spin.z * dt;

    if (g.fuse <= 0) {
      scene.remove(g.mesh);
      detonateGrenade(g);
      activeGrenades.splice(i, 1);
    }
  }
}

function fireWeapon() {
  if (!player.alive || player.banned || player.fireCd > 0 || player.reloading > 0) return;
  inspectAnim = 0;
  const w = WEAPONS[player.weapon];

  // Throw M67 HE, M-84 Flashbang, M18 Smoke Red, or Pyro Grenade!
  if (w.id === 'he' || w.id === 'flash' || w.id === 'smoke' || w.id === 'pyro') {
    if ((player.ammo[w.id] || 0) <= 0) return;
    const hasInfAmmo = player.activeCheats.has('infammo');
    if (!hasInfAmmo) {
      player.ammo[w.id] = 0;
      player.ownedWeapons.delete(w.id);
    } else {
      player.susScore += 8;
    }
    sound.playPinPull();
    const { eye, dir } = getAimRay();
    const origin = eye.clone().addScaledVector(dir, 0.55);
    const throwVel = dir.clone().multiplyScalar(17.5).add(new THREE.Vector3(0, 4.2, 0)).addScaledVector(player.vel, 0.35);
    spawnGrenade(origin, throwVel, 'local', player.name, player.team, w.id);
    if (net.connected) {
      net.send({
        type: 'round_event',
        event: 'grenade_throw',
        data: { ox: origin.x, oy: origin.y, oz: origin.z, vx: throwVel.x, vy: throwVel.y, vz: throwVel.z, ownerId: net.id, ownerName: player.name, ownerTeam: player.team, grenadeType: w.id }
      });
    }
    if (!hasInfAmmo) {
      switchWeapon(getBestFallbackWeapon());
    } else {
      player.fireCd = 0.45;
    }
    return;
  }

  const hasInfAmmo = player.activeCheats.has('infammo');
  if (w.id !== 'knife' && !hasInfAmmo && player.ammo[w.id] <= 0) {
    startReload();
    return;
  }

  player.fireCd = 60 / w.rpm;
  if (w.id !== 'knife') {
    if (!hasInfAmmo) player.ammo[w.id]--;
    else player.susScore += 0.6;
  } else slashAnim = 0.001;
  sound.playShot(w.id, 0.45);
  player.vmKick = 0.08;
  vmMuzzle.material.opacity = w.id === 'knife' ? 0 : 1;

  const noRecoil = player.activeCheats.has('norecoil');
  const { eye, dir: baseDir } = getAimRay();
  const horizSpeed = Math.hypot(player.vel.x, player.vel.z);
  const moveRatio = (player.grounded && !isAds && !isScoped) ? Math.min(1, Math.max(0, (horizSpeed - 2.0) / 5.8)) : 0;
  const runSpread = w.id === 'knife' ? 0 : moveRatio * (w.runSpread ?? 0.022);
  const baseSpread = noRecoil ? 0 : ((((isAds || isScoped) && w.adsSpread !== undefined) ? w.adsSpread : w.spread) + player.bloom + runSpread + (player.grounded ? 0 : (w.airSpread ?? 0.04)));
  const pellets = w.pellets || 1;
  const bigHead = player.activeCheats.has('bighead');

  if (!noRecoil) {
    player.pitch = Math.min(Math.PI / 2 - 0.05, player.pitch + w.recoil * 0.45);
    player.bloom = Math.min(0.08, player.bloom + w.recoil * (w.bloomMult ?? 0.5));
  }

  const hitsByEnt = new Map();
  let anyHit = false;
  let anyHeadshot = false;
  let firstHitPoint = null;
  let firstDir = baseDir.clone();

  for (let p = 0; p < pellets; p++) {
    const dir = baseDir.clone();
    const spread = pellets > 1 ? Math.max(0.055, baseSpread) : baseSpread;
    dir.x += (Math.random() - 0.5) * spread;
    dir.y += (Math.random() - 0.5) * spread;
    dir.z += (Math.random() - 0.5) * spread;
    dir.normalize();
    if (p === 0) firstDir = dir.clone();

    const wallDist = raycastMap(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, w.range);
    let bestDist = wallDist;
    let hitEnt = null;
    let isHeadshot = false;

    for (const ent of entities.values()) {
      if (!ent.alive || ent.banned || ent.team === player.team) continue;
      // Cylinder + Head sphere check
      const headCenter = new THREE.Vector3(ent.pos.x, ent.pos.y + 1.68, ent.pos.z);
      const headRadius = bigHead ? 0.62 : 0.3;
      const tHead = intersectSphere(eye, dir, headCenter, headRadius);
      if (tHead !== null && tHead < bestDist) {
        bestDist = tHead;
        hitEnt = ent;
        isHeadshot = true;
        continue;
      }
      const bodyCenter = new THREE.Vector3(ent.pos.x, ent.pos.y + 1.0, ent.pos.z);
      const tBody = intersectSphere(eye, dir, bodyCenter, 0.54);
      if (tBody !== null && tBody < bestDist) {
        bestDist = tBody;
        hitEnt = ent;
        isHeadshot = false;
      }
    }

    const hitPoint = eye.clone().addScaledVector(dir, bestDist);
    if (p === 0) firstHitPoint = hitPoint;

    if (w.id !== 'knife') {
      const startTracer = eye.clone().addScaledVector(dir, 0.7).add(new THREE.Vector3(0, -0.1, 0));
      spawnTracer(startTracer, hitPoint, player.activeCheats.has('aimbot') ? 0xff4444 : 0xffe066);
      if (p === 0) {
        vfx.triggerMuzzleLight(startTracer, 0xffc857, w.id === 'awp' ? 9.5 : (w.id === 'shotgun' ? 8.8 : (w.id === 'sa1216' ? 7.8 : ((w.id === 'm11' || w.id === 'v9s') ? 2.4 : (w.id === 'p90' ? 4.2 : (w.id === 'lh1' ? 7.2 : 5.5))))), (w.id === 'm11' || w.id === 'v9s') ? 0.035 : 0.055);
        vfx.addTrauma(w.id === 'awp' ? 0.34 : (w.id === 'shotgun' ? 0.32 : (w.id === 'sa1216' ? 0.22 : (w.id === 'lh1' ? 0.16 : (w.id === 'deagle' ? 0.18 : ((w.id === 'm11' || w.id === 'v9s') ? 0.045 : (w.id === 'p90' ? 0.055 : (w.id === 'fcar' ? 0.055 : 0.08))))))));
      }
      if (bestDist < w.range) {
        vfx.spawnImpact(hitPoint, !!hitEnt, hitEnt ? (pellets > 1 ? 3 : 8) : (pellets > 1 ? 3 : 6));
      }
    }

    if (hitEnt) {
      let pDmg = Math.round(w.dmg * (isHeadshot ? w.hsMult : 1));
      if (w.falloffStart !== undefined && bestDist > w.falloffStart) {
        const t = Math.min(1, (bestDist - w.falloffStart) / (w.falloffEnd - w.falloffStart));
        pDmg = Math.max(1, Math.round(pDmg * (1 - t * (1 - (w.minFalloff ?? 0.3)))));
      }
      anyHit = true;
      if (isHeadshot) anyHeadshot = true;
      const prev = hitsByEnt.get(hitEnt.id) || { ent: hitEnt, dmg: 0, hs: false, hitPoint };
      prev.dmg += pDmg;
      prev.hs = prev.hs || isHeadshot;
      prev.hitPoint = hitPoint;
      hitsByEnt.set(hitEnt.id, prev);
    }
  }

  if (anyHit) {
    player.hitmarker = 0.14;
    player.hitmarkerHs = anyHeadshot;
    sound.playHit(anyHeadshot);

    if (player.activeCheats.has('aimbot')) {
      player.snaps++;
      player.susScore += anyHeadshot ? 14 : 6;
    }
    if (player.activeCheats.has('triggerbot')) {
      player.prefires++;
      player.susScore += 8;
    }

    for (const h of hitsByEnt.values()) {
      if (h.ent.isBot) {
        damageEntity(h.ent, h.dmg, player, w.id, h.hs);
      } else if (h.ent.alive) {
        // Predict remote human damage/death immediately so corpses vanish on the killing frame instead of lingering for ~RTT!
        let estActual = h.dmg;
        let estArmor = typeof h.ent.armor === 'number' ? h.ent.armor : 0;
        if (estArmor > 0) {
          const absorbRate = WEAPONS[w.id]?.armorAbsorb ?? 0.45;
          const absorbed = Math.min(estArmor, Math.round(h.dmg * absorbRate));
          estArmor -= absorbed;
          estActual = h.dmg - absorbed;
        }
        h.ent.armor = estArmor;
        h.ent.hp = Math.max(0, (typeof h.ent.hp === 'number' ? h.ent.hp : 100) - estActual);
        h.ent.predHitUntil = performance.now() + 300;
        if (h.ent.hp <= 0) {
          h.ent.alive = false;
          h.ent.predDeadUntil = performance.now() + 1200;
          if (h.ent.model) h.ent.model.group.visible = false;
          sound.playKill();
          checkRoundConditions();
        }
      }
    }
  }

  if (net.connected) {
    const remoteHits = [...hitsByEnt.values()].filter(h => !h.ent.isBot);
    if (remoteHits.length > 0) {
      for (const h of remoteHits) {
        net.send({
          type: 'shoot',
          origin: { x: eye.x, y: eye.y, z: eye.z },
          dir: { x: firstDir.x, y: firstDir.y, z: firstDir.z },
          weapon: w.id,
          hitPos: { x: h.hitPoint.x, y: h.hitPoint.y, z: h.hitPoint.z },
          hitPlayerId: h.ent.id,
          damage: h.dmg,
          headshot: h.hs
        });
      }
    } else if (firstHitPoint) {
      net.send({
        type: 'shoot',
        origin: { x: eye.x, y: eye.y, z: eye.z },
        dir: { x: firstDir.x, y: firstDir.y, z: firstDir.z },
        weapon: w.id,
        hitPos: { x: firstHitPoint.x, y: firstHitPoint.y, z: firstHitPoint.z },
        hitPlayerId: null,
        damage: 0,
        headshot: false
      });
    }
  }
}

function intersectSphere(orig, dir, center, radius) {
  const oc = orig.clone().sub(center);
  const b = oc.dot(dir);
  const c = oc.dot(oc) - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : null;
}

function startReload() {
  const w = WEAPONS[player.weapon];
  if (w.id === 'knife' || w.id === 'he' || w.id === 'flash' || w.id === 'smoke' || w.id === 'pyro' || player.reloading > 0) return;
  if (player.ammo[w.id] >= w.mag || player.reserve[w.id] <= 0) return;
  isScoped = false;
  isAds = false;
  inspectAnim = 0;
  $('awp-scope').classList.add('hidden');
  player.reloading = w.reload;
  reloadSfxStage = 0;
  addChat('SYS', `Reloading ${w.name}...`, 'SYS');
}

function getSiteAt(pos) {
  for (const key of ['A', 'B']) {
    const s = BOMB_SITES[key];
    if (Math.hypot(pos.x - s.x, pos.z - s.z) <= s.radius) return s;
  }
  return null;
}

function getLivingByTeam(team) {
  const list = [];
  if (player.team === team && player.alive && !player.banned) list.push(player);
  for (const e of entities.values()) {
    if (e.team === team && e.alive && !e.banned) list.push(e);
  }
  return list;
}

function startNewRound(increment = false) {
  if (matchOver) return;
  if (increment) {
    roundNum++;
    // Count down 2-round hack suspension on each new round!
    if (player.hackBanRounds > 0) {
      player.hackBanRounds--;
      if (player.hackBanRounds === 0) {
        addChat('SYS', '[ADMIN] Your hack suspension has ended. (Be careful!)', 'SYS');
      } else {
        addChat('WARN', `[ADMIN] Hack suspension active: ${player.hackBanRounds} round left.`, 'WARN');
      }
    }
    for (const ent of entities.values()) {
      if (ent.hackBanRounds > 0) ent.hackBanRounds--;
    }
  }
  ROUND_FREEZE_TIME = lobbySettings.freezeTime;
  ROUND_LIVE_TIME = lobbySettings.roundTime;
  BOMB_EXPLODE_TIME = lobbySettings.bombTimer;
  roundPhase = ROUND_FREEZE_TIME > 0 ? 'freeze' : 'live';
  roundTimer = ROUND_FREEZE_TIME > 0 ? ROUND_FREEZE_TIME : ROUND_LIVE_TIME;
  buyHistory = [];
  plantProgress = 0;
  defuseProgress = 0;
  botPlantProgress = 0;
  botDefuseProgress = 0;
  spectateId = null;

  bomb.state = 'carried';
  bomb.carrierId = null;
  bomb.site = null;
  bomb.targetSite = Math.random() < 0.5 ? 'A' : 'B';
  bomb.timer = BOMB_EXPLODE_TIME;
  bomb.beepAccum = 0;
  c4Group.visible = false;
  while (activeSmokes.length > 0) {
    const s = activeSmokes.pop();
    scene.remove(s.group);
    s.puffs.forEach(p => { p.mesh.geometry.dispose(); p.mesh.material.dispose(); });
  }
  while (activeGrenades.length > 0) {
    scene.remove(activeGrenades.pop().mesh);
  }
  while (activeFires.length > 0) {
    const f = activeFires.pop();
    scene.remove(f.group);
    f.flames.forEach(fl => { fl.mesh.geometry.dispose(); fl.mesh.material.dispose(); });
  }
  clearDroppedWeapons();

  $('round-banner').classList.add('hidden');
  $('bomb-banner').classList.add('hidden');
  $('bomb-action-wrap').classList.add('hidden');
  $('death-banner').classList.add('hidden');
  $('spectate-bar').classList.add('hidden');

  if (!player.banned) respawnLocal();
  let ctSlot = player.team === 'CT' ? 1 : 0;
  let tSlot = player.team === 'T' ? 1 : 0;
  for (const ent of entities.values()) {
    ent.predDeadUntil = 0;
    ent.predHitUntil = 0;
    ent.radarRevealUntil = 0;
    if (ent.isBot && !ent.banned) {
      const slot = ent.team === 'CT' ? ctSlot++ : tSlot++;
      ent.pos.copy(getRandomSpawn(ent.team, slot));
      ent.visualY = ent.pos.y;
      ent.yaw = ent.team === 'CT' ? Math.PI : 0;
      ent.model.group.position.copy(ent.pos);
      ent.model.group.rotation.y = ent.yaw;
      if (ent.model.animState) ent.model.animState.facingYaw = ent.yaw;
      ent.hp = 100;
      ent.armor = Math.random() < 0.65 ? 100 : 0;
      ent.hasDefuseKit = ent.team === 'CT' && Math.random() < 0.5;
      ent.alive = true;
      ent.model.group.visible = true;
      ent.respawnTimer = 0;
      ent.targetWp = WAYPOINTS[Math.floor(Math.random() * WAYPOINTS.length)];
      ent.path = [];
      ent.pathIdx = 0;
      ent.repathTimer = Math.random() * 0.5;
      ent.lastGoalKey = '';
      ent.stuckTimer = 0;
      ent.stuckCount = 0;
      ent.unstuckTimer = 0;
      ent.lastStuckPos = ent.pos.clone();
      ent.lastSeenPos = null;
      ent.lastSeenTimer = 0;
    }
  }

  // Assign C4 to a living Terrorist (prioritize local player on T for fun!)
  const livingT = getLivingByTeam('T');
  if (livingT.length > 0) {
    const carrier = (player.team === 'T' && player.alive && !player.banned)
      ? player
      : livingT[Math.floor(Math.random() * livingT.length)];
    bomb.carrierId = carrier.id;
    if (carrier.id === 'local') {
      addChat('SYS', 'You have the C4! Reach Site A or B and hold [E] to plant.', 'WARN');
    }
  }

  if (net.connected && net.isHost) {
    net.send({ type: 'round_event', event: 'new_round', data: { roundNum, scoreCT, scoreT, targetSite: bomb.targetSite } });
  }
}

function endRound(winnerTeam, reason, fromRemote = false) {
  if (roundPhase === 'ended') return;
  roundPhase = 'ended';
  roundTimer = 4.2;
  plantProgress = 0;
  defuseProgress = 0;
  $('bomb-action-wrap').classList.add('hidden');
  $('bomb-banner').classList.add('hidden');

  if (winnerTeam === 'CT') {
    scoreCT++;
    $('round-banner-title').textContent = 'COUNTER-TERRORISTS WIN';
    $('round-banner-title').style.color = '#6ec4ff';
  } else {
    scoreT++;
    $('round-banner-title').textContent = 'TERRORISTS WIN';
    $('round-banner-title').style.color = '#ffb347';
  }
  addMoney(player.team === winnerTeam ? 2400 : 1400, player.team === winnerTeam ? 'Round Win' : 'Round Loss');
  $('round-banner-sub').textContent = reason;
  $('round-banner').classList.remove('hidden');

  if (bomb.state !== 'exploded') {
    sound.playRoundEnd(winnerTeam === 'CT');
  }
  addChat('SYS', `[ROUND ${roundNum}] ${winnerTeam === 'CT' ? 'Counter-Terrorists' : 'Terrorists'} win — ${reason}`, 'SYS');

  // Any client that detects the round end broadcasts it so host & guest never desync (e.g. host kills guest in 1v1!)
  if (net.connected && !fromRemote) {
    net.send({ type: 'round_event', event: 'end_round', data: { winnerTeam, reason, scoreCT, scoreT } });
  }

  // Check if match win limit reached!
  if (lobbySettings.roundsToWin > 0 && (scoreCT >= lobbySettings.roundsToWin || scoreT >= lobbySettings.roundsToWin)) {
    matchOver = true;
    setTimeout(() => showMatchOver(winnerTeam), 2400);
  }
}

function showMatchOver(winnerTeam) {
  if (document.pointerLockElement) document.exitPointerLock();
  closeOverlays();
  $('round-banner').classList.add('hidden');
  $('match-over-title').textContent = winnerTeam === 'CT' ? 'CT WINS THE MATCH!' : 'T WINS THE MATCH!';
  $('match-over-title').style.color = winnerTeam === 'CT' ? '#6ec4ff' : '#ffb347';
  $('match-over-score').textContent = `CT ${scoreCT} — ${scoreT} T`;
  const canHost = !net.connected || net.isHost;
  $('btn-match-rematch').style.display = canHost ? '' : 'none';
  $('btn-match-lobby').style.display = canHost ? '' : 'none';
  $('match-over-overlay').classList.remove('hidden');
}

function plantBombAt(pos, siteId, planterName) {
  if (bomb.state === 'planted') return;
  bomb.state = 'planted';
  bomb.carrierId = null;
  bomb.site = siteId;
  bomb.pos.set(pos.x, (pos.y || 0) + 0.08, pos.z);
  bomb.timer = BOMB_EXPLODE_TIME;
  bomb.beepAccum = 0;
  roundPhase = 'planted';

  c4Group.position.copy(bomb.pos);
  c4Group.visible = true;

  $('bomb-banner').textContent = `C4 PLANTED AT SITE ${siteId}`;
  $('bomb-banner').classList.remove('hidden');
  sound.playBombBeep(false);
  addChat('SYS', `[C4] ${planterName} planted the bomb at Site ${siteId}!`, 'WARN');

  if (net.connected) {
    net.send({ type: 'round_event', event: 'plant', data: { x: pos.x, z: pos.z, siteId, planterName } });
  }
}

function dropBombAt(pos) {
  bomb.state = 'dropped';
  bomb.carrierId = null;
  bomb.pos.set(pos.x, (pos.y || 0) + 0.08, pos.z);
  c4Group.position.copy(bomb.pos);
  c4Group.visible = true;
  addChat('SYS', '[C4] The bomb has been dropped!', 'WARN');
  if (net.connected) {
    net.send({ type: 'round_event', event: 'drop', data: { x: pos.x, z: pos.z } });
  }
}

function checkRoundConditions() {
  if (roundPhase === 'ended' || roundPhase === 'freeze') return;
  const ctAlive = getLivingByTeam('CT').length;
  const tAlive = getLivingByTeam('T').length;

  if (ctAlive === 0 && tAlive > 0) {
    endRound('T', 'All Counter-Terrorists eliminated!');
  } else if (tAlive === 0 && bomb.state !== 'planted') {
    endRound('CT', 'All Terrorists eliminated!');
  }
}

function damageEntity(victim, dmg, attacker, weaponId, hs) {
  if (!victim.alive) return;
  let actual = dmg;
  if (victim.armor > 0) {
    const absorbRate = WEAPONS[weaponId]?.armorAbsorb ?? 0.45;
    const absorbed = Math.min(victim.armor, Math.round(dmg * absorbRate));
    victim.armor -= absorbed;
    actual = dmg - absorbed;
  }
  victim.hp -= actual;
  if (victim.hp <= 0) {
    victim.hp = 0;
    victim.alive = false;
    victim.deaths++;
    victim.model.group.visible = false;

    if (bomb.state === 'carried' && bomb.carrierId === victim.id) {
      dropBombAt(victim.pos);
    }
    if (victim.isBot && isDeathDropWeapon(victim.weapon)) {
      spawnDroppedWeapon(victim.weapon, victim.pos);
    }

    const sus = attacker.activeCheats && (attacker.activeCheats.has('spinbot') || attacker.activeCheats.has('aimbot') || (attacker.activeCheats.has('wallhack') && hs));
    attacker.kills++;
    if (hs) attacker.headshots++;
    if (attacker.id === 'local') {
      sound.playKill();
      const reward = (weaponId === 'knife' ? 600 : 300) + (hs ? 150 : 0);
      addMoney(reward, hs ? 'Headshot Kill' : 'Kill');
    }

    addKillfeed(attacker.name, victim.name, weaponId, hs, sus);
    if (net.connected) {
      net.send({
        type: 'kill',
        killerId: attacker.id,
        killerName: attacker.name,
        victimId: victim.id,
        victimName: victim.name,
        weapon: weaponId,
        headshot: hs,
        sus
      });
    }

    checkRoundConditions();

    // Bots react in chat if killed suspiciously!
    if (victim.isBot && sus && Math.random() < 0.7) {
      setTimeout(() => {
        if (!victim.banned) {
          addChat(victim.name, CHAT_SUS_LINES[Math.floor(Math.random() * CHAT_SUS_LINES.length)], victim.team);
        }
      }, 650);
    }
  }
}

function damageLocal(dmg, attackerName, attackerId, attackerTeam, weaponId, hs, sus) {
  if (!player.alive || player.banned) return;
  let actual = dmg;
  if (player.armor > 0) {
    const absorbRate = WEAPONS[weaponId]?.armorAbsorb ?? 0.45;
    const absorbed = Math.min(player.armor, Math.round(dmg * absorbRate));
    player.armor -= absorbed;
    actual = dmg - absorbed;
  }
  player.hp -= actual;
  vfx.addTrauma(0.28);
  const flash = $('damage-flash');
  flash.style.opacity = '0.9';
  setTimeout(() => (flash.style.opacity = '0'), 140);

  if (player.hp <= 0) {
    player.hp = 0;
    player.alive = false;
    player.deaths++;
    player.lastKiller = { id: attackerId, name: attackerName };
    player.lastKillSus = !!sus;

    if (bomb.state === 'carried' && bomb.carrierId === 'local') {
      dropBombAt(player.pos);
    }

    // Drop the player's primary weapon (or bought Deagle) with remaining ammo
    const dropWeaponId = PRIMARY_WEAPONS.includes(player.weapon)
      ? player.weapon
      : (PRIMARY_WEAPONS.find(id => player.ownedWeapons.has(id)) || (player.ownedWeapons.has('deagle') ? 'deagle' : null));
    if (dropWeaponId) {
      spawnDroppedWeapon(dropWeaponId, player.pos, player.ammo[dropWeaponId], player.reserve[dropWeaponId]);
    }

    // CS-style: lose primary weapon & bought Deagle on death, revert to free V9S
    for (const id of PRIMARY_WEAPONS) {
      player.ownedWeapons.delete(id);
    }
    player.ownedWeapons.delete('deagle');
    player.ownedWeapons.add('v9s');
    if (PRIMARY_WEAPONS.includes(player.weapon) || player.weapon === 'deagle') {
      player.weapon = 'v9s';
      updateViewmodelMesh('v9s');
      document.querySelectorAll('.wpn-slot').forEach(el => {
        el.classList.toggle('active', el.dataset.w === 'secondary');
      });
    }

    addKillfeed(attackerName, player.name, weaponId, hs, sus);

    $('death-detail').textContent = `Killed by ${attackerName} [${weaponId.toUpperCase()}${hs ? ' HS' : ''}] — Waiting for next round`;
    $('death-sus').classList.toggle('hidden', !sus);
    $('death-banner').classList.remove('hidden');

    checkRoundConditions();
  }
}

// ================== HACKUSATION & ADMIN TRIAL ==================
function callHackusation(targetId) {
  if (!lobbySettings.hackusationsEnabled) {
    addChat('WARN', 'Hackusations are disabled in this lobby.', 'WARN');
    return;
  }
  if (trialActive) {
    addChat('WARN', 'An Admin Trial is already running!', 'WARN');
    return;
  }
  const ent = entities.get(targetId);
  if (!ent || ent.banned) return;

  const reason = ent.activeCheats?.has('spinbot')
    ? 'BLATANT SPINBOTTING'
    : ent.snaps > 2
      ? 'Suspicious Aimbot Snaps'
      : ent.prefires > 2
        ? 'Wallhacking / Pre-firing'
        : 'Suspicious Play';

  const evidence = {
    kills: ent.kills,
    deaths: ent.deaths,
    headshots: ent.headshots,
    snaps: ent.snaps,
    prefires: ent.prefires,
    spinTicks: ent.spinTicks,
    susScore: Math.round(ent.susScore)
  };

  if (net.connected) {
    net.send({
      type: 'accuse',
      targetId: ent.id,
      targetName: ent.name,
      reason,
      evidence,
      usedCheats: Array.from(ent.cheatHistory || [])
    });
    return;
  }

  // Local solo trial
  startLocalTrial({
    id: 'local_' + Date.now(),
    accuserId: 'local',
    accuserName: player.name,
    targetId: ent.id,
    targetName: ent.name,
    reason,
    evidence,
    usedCheats: Array.from(ent.cheatHistory || []),
    banVotes: 1,
    innocentVotes: 0,
    endsAt: Date.now() + 14000
  });
}

function startLocalTrial(t) {
  trialActive = t;
  myVotedTrialId = t.accuserId === 'local' ? t.id : null;
  showTrialModal(t);
  sound.playTrialAlarm();

  // Accused bot tries to defend itself!
  const target = entities.get(t.targetId);
  if (target && target.isBot) {
    setTimeout(() => {
      addChat(target.name, CHAT_DEFEND_LINES[Math.floor(Math.random() * CHAT_DEFEND_LINES.length)], target.team);
    }, 800);
  }

  // Bots vote after short thinking delay based on real observed evidence!
  const botList = Array.from(entities.values()).filter(e => e.isBot && !e.banned && e.id !== t.targetId);
  botList.forEach((b, idx) => {
    setTimeout(() => {
      if (!trialActive || trialActive.id !== t.id) return;
      const ev = t.evidence || {};
      let banChance = 0.28; // gullibility baseline
      banChance += Math.min(0.65, (ev.susScore || 0) / 85);
      if ((ev.spinTicks || 0) > 10) banChance = 0.98;
      if ((ev.snaps || 0) > 2) banChance += 0.22;
      const choice = Math.random() < banChance ? 'BAN' : 'INNOCENT';
      if (choice === 'BAN') t.banVotes++; else t.innocentVotes++;
      updateTrialVotes(t);
    }, 1400 + idx * 900);
  });

  // Resolve after 10s in solo
  const localEnd = Date.now() + 9500;
  t.endsAt = localEnd;
  setTimeout(() => {
    if (!trialActive || trialActive.id !== t.id) return;
    resolveLocalTrial(t);
  }, 9600);
}

function resolveLocalTrial(t) {
  const banned = t.banVotes > t.innocentVotes;
  const guilty = (t.usedCheats || []).length > 0;
  showVerdict({
    targetId: t.targetId,
    targetName: t.targetName,
    accuserId: t.accuserId,
    accuserName: t.accuserName,
    banned,
    guilty,
    usedCheats: t.usedCheats || [],
    banVotes: t.banVotes,
    innocentVotes: t.innocentVotes
  });
  trialActive = null;
}

function showTrialModal(t) {
  closeOverlays();
  if (document.pointerLockElement) document.exitPointerLock();
  $('trial-overlay').classList.remove('hidden');
  $('trial-target-name').textContent = t.targetName;
  $('trial-reason').textContent = `Accused by ${t.accuserName} — "${t.reason}"`;
  const ev = t.evidence || {};
  const k = ev.kills || 0;
  const hsPct = k > 0 ? Math.round(((ev.headshots || 0) / k) * 100) : 0;
  $('ev-kd').textContent = `${k}/${ev.deaths || 0}`;
  $('ev-hs').textContent = `${hsPct}%`;
  $('ev-sus').textContent = String(Math.round(ev.susScore || 0));
  $('ev-snaps').textContent = String(ev.snaps || 0);
  $('ev-prefires').textContent = String(ev.prefires || 0);
  $('ev-spins').textContent = String(ev.spinTicks || 0);
  updateTrialVotes(t);
}

function updateTrialVotes(t) {
  $('vote-ban-cnt').textContent = String(t.banVotes || 0);
  $('vote-inno-cnt').textContent = String(t.innocentVotes || 0);
}

function castVote(choice) {
  if (!trialActive || myVotedTrialId === trialActive.id) return;
  myVotedTrialId = trialActive.id;
  if (net.connected) {
    net.send({ type: 'vote', choice });
  } else {
    if (choice === 'BAN') trialActive.banVotes++;
    else trialActive.innocentVotes++;
    updateTrialVotes(trialActive);
  }
  addChat('SYS', `You voted ${choice} on ${trialActive.targetName}.`, 'SYS');
}

function showVerdict(res) {
  $('trial-overlay').classList.add('hidden');
  const overlay = $('verdict-overlay');
  const box = $('verdict-box');
  const stamp = $('verdict-stamp');
  const detail = $('verdict-detail');
  const cheatsEl = $('verdict-cheats');

  overlay.classList.remove('hidden');
  box.classList.toggle('clean', !res.banned);

  if (res.banned) {
    sound.playBanhammer();
    const isSelfTarget = (res.targetId === net.id || res.targetId === 'local');
    const isSelfAccuser = (res.accuserId === net.id || res.accuserId === 'local');
    const ent = entities.get(res.targetId);

    if (res.guilty) {
      // GUILTY CHEATER: Still plays, cheats stripped, NO hacks allowed for 2 rounds!
      if (ent) {
        ent.hackBanRounds = 2;
        ent.activeCheats?.clear();
        ent.cheatHistory?.clear();
        ent.susScore = 0;
        ent.snaps = 0;
        ent.prefires = 0;
        ent.spinTicks = 0;
      }
      if (isSelfTarget) {
        player.hackBanRounds = 2;
        player.activeCheats.clear();
        player.cheatHistory.clear();
        player.susScore = 0;
        player.snaps = 0;
        player.prefires = 0;
        player.spinTicks = 0;
        updateActiveCheatStrip();
        if (browserOpen) renderCheatBrowser();
        if (cheatMenuOpen) renderCheatMenu();
      }
      stamp.style.color = '#ff3c3c';
      stamp.textContent = 'CAUGHT! NO HAX FOR 2 ROUNDS';
      detail.textContent = `${res.targetName} (${res.banVotes}-${res.innocentVotes}) can keep playing, but hacks are LOCKED for 2 rounds!`;
      cheatsEl.textContent = 'Detected cheats: ' + res.usedCheats.map(id => CHEAT_BY_ID[id]?.name || id).join(', ');
      addChat('SYS', `[ADMIN] ${res.targetName} caught cheating! Hacks locked for 2 rounds.`, 'WARN');
      if (isSelfAccuser || !res.accuserId) {
        addMoney(800, 'Cheater Caught Bounty');
      }
    } else {
      // FALSE BAN (LEGIT): Accused plays normally! False accuser pays $1000 fine to accused!
      stamp.style.color = '#ffba26';
      stamp.textContent = 'FALSE ACCUSATION! ($1000 FINE)';
      detail.textContent = `${res.targetName} was 100% LEGIT and keeps playing! ${res.accuserName} pays $1000 to ${res.targetName}!`;
      cheatsEl.textContent = 'Detected cheats: NONE. Just pure skill (or luck).';
      addChat('SYS', `[ADMIN] FALSE ACCUSATION! ${res.accuserName} fined $1000 → paid to ${res.targetName}!`, 'WARN');

      if (isSelfAccuser) {
        player.money = Math.max(0, player.money - 1000);
        if ($('browser-money')) $('browser-money').textContent = `$${player.money}`;
        addChat('WARN', `[FINE] -$1000 deducted for falsely accusing ${res.targetName}!`, 'WARN');
      }
      if (isSelfTarget) {
        addMoney(1000, `False Accusation Compensation from ${res.accuserName}`);
      }
    }
  } else {
    sound.playInnocent();
    stamp.style.color = '#4dff6b';
    stamp.textContent = 'NOT GUILTY';
    detail.textContent = `${res.targetName} survived the Admin Trial (${res.banVotes}-${res.innocentVotes}).`;
    cheatsEl.textContent = res.guilty ? '(Whisper: they might actually be toggling...)' : '';
    addChat('SYS', `[ADMIN] Trial dismissed for ${res.targetName}.`, 'SYS');
  }

  setTimeout(() => overlay.classList.add('hidden'), 4200);
}

// ================== SCOREBOARD ==================
function renderScoreboard() {
  const tbody = $('sb-body');
  tbody.innerHTML = '';
  $('sb-room-lbl').textContent = `ROOM: ${roomId}`;

  const rows = [
    { id: 'local', name: player.name + ' (YOU)', team: player.team, kills: player.kills, deaths: player.deaths, hs: player.headshots, ping: net.connected ? player.ping : 0, isBot: false, hackBanRounds: player.hackBanRounds || 0, isSelf: true },
    ...Array.from(entities.values()).map(e => ({
      id: e.id, name: e.name, team: e.team, kills: e.kills, deaths: e.deaths, hs: e.headshots, ping: e.ping ?? 0, isBot: !!e.isBot, hackBanRounds: e.hackBanRounds || 0, isSelf: false
    }))
  ].sort((a, b) => (a.team === b.team ? b.kills - a.kills : (a.team === 'CT' ? -1 : 1)));

  for (const r of rows) {
    const hsPct = r.kills > 0 ? Math.round((r.hs / r.kills) * 100) : 0;
    const statusTxt = r.hackBanRounds > 0 ? `NO HAX (${r.hackBanRounds}R)` : 'ACTIVE';
    const statusCol = r.hackBanRounds > 0 ? '#ffba26' : '#8dff9b';
    let pingTxt = 'BOT';
    let pingCol = '#8a9199';
    if (!r.isBot) {
      if (r.isSelf && !net.connected) {
        pingTxt = '0 ms';
        pingCol = '#4dff6b';
      } else if (r.ping > 0) {
        pingTxt = `${r.ping} ms`;
        pingCol = r.ping < 60 ? '#4dff6b' : (r.ping <= 120 ? '#ffba26' : '#ff5a5a');
      } else {
        pingTxt = '—';
        pingCol = '#8a9199';
      }
    }
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="${r.team === 'CT' ? 'sb-team-ct' : 'sb-team-t'}">${r.team}</td>
      <td>${escapeHtml(r.name)}</td>
      <td>${r.kills}</td>
      <td>${r.deaths}</td>
      <td>${hsPct}%</td>
      <td style="color:${pingCol};font-weight:bold;">${pingTxt}</td>
      <td style="color:${statusCol};">${statusTxt}</td>
      <td>${!r.isSelf ? `<button class="sb-accuse-btn" data-id="${r.id}">HACKUSATE</button>` : '—'}</td>
    `;
    tbody.appendChild(tr);
  }

  tbody.querySelectorAll('.sb-accuse-btn').forEach(btn => {
    btn.onclick = () => callHackusation(btn.dataset.id);
  });
}

// ================== INPUT & OVERLAYS ==================
function closeOverlays() {
  browserOpen = false;
  cheatMenuOpen = false;
  scoreboardOpen = false;
  settingsOpen = false;
  listeningBind = null;
  $('browser-overlay').classList.add('hidden');
  $('cheat-menu').classList.add('hidden');
  $('scoreboard').classList.add('hidden');
  $('settings-overlay').classList.add('hidden');
}

function requestLock() {
  if (!inGame || browserOpen || cheatMenuOpen || scoreboardOpen || settingsOpen || chatOpen || trialActive) return;
  try {
    const p = gameCanvas.requestPointerLock?.();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_) {
    // Pointer lock unsupported in this surface
  }
  if (document.fullscreenElement) lockBrowserHotkeys();
}

// ================== BROWSER HOTKEY PROTECTION & FULLSCREEN KEY LOCK ==================
const LOCKABLE_KEYS = [
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyE', 'KeyQ', 'KeyB',
  'KeyG', 'KeyC', 'KeyX', 'KeyV', 'KeyT', 'KeyO', 'KeyF', 'Space', 'Tab',
  'ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight',
  'Digit1', 'Digit2', 'Digit3', 'Digit4'
];

function lockBrowserHotkeys() {
  try {
    const p = navigator.keyboard?.lock?.(LOCKABLE_KEYS);
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_) {}
}

function unlockBrowserHotkeys() {
  try {
    navigator.keyboard?.unlock?.();
  } catch (_) {}
}

function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen?.().catch(() => {});
  } else {
    document.documentElement.requestFullscreen?.()
      .then(() => lockBrowserHotkeys())
      .catch(() => {});
  }
}

document.addEventListener('fullscreenchange', () => {
  const isFs = !!document.fullscreenElement;
  if (isFs) lockBrowserHotkeys();
  else unlockBrowserHotkeys();
  if ($('btn-fullscreen')) $('btn-fullscreen').textContent = isFs ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
});

if ($('btn-fullscreen')) {
  $('btn-fullscreen').onclick = () => toggleFullscreen();
}

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === gameCanvas;
  $('lock-banner').classList.toggle('hidden', !inGame || pointerLocked || browserOpen || cheatMenuOpen || scoreboardOpen || settingsOpen || chatOpen || !!trialActive);
});

$('lock-banner').onclick = requestLock;
function cycleSpectate(dir = 1) {
  const mates = getLivingByTeam(player.team).filter(e => e.id !== 'local');
  const pool = mates.length > 0 ? mates : Array.from(entities.values()).filter(e => e.alive && !e.banned);
  if (pool.length === 0) return;
  const idx = pool.findIndex(e => e.id === spectateId);
  const nextIdx = (idx + dir + pool.length) % pool.length;
  spectateId = pool[nextIdx].id;
}

gameCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
gameCanvas.addEventListener('mousedown', (e) => {
  if (!inGame || browserOpen || cheatMenuOpen || scoreboardOpen || settingsOpen || chatOpen || trialActive) return;
  sound.ensure();
  if (!player.alive) {
    if (e.button === 0) cycleSpectate(1);
    else if (e.button === 2) {
      spectateFirstPerson = !spectateFirstPerson;
      $('spec-mode-lbl').textContent = spectateFirstPerson ? '1st Person' : '3rd Person';
    }
    return;
  }
  if (!pointerLocked) {
    requestLock();
    return;
  }
  if (e.button === 0) {
    mouseDown = true;
    fireWeapon();
  } else if (e.button === 2 && player.weapon === 'awp' && player.alive) {
    inspectAnim = 0;
    isScoped = !isScoped;
    $('awp-scope').classList.toggle('hidden', !isScoped);
  } else if (e.button === 2 && player.weapon === 'lh1' && player.alive && player.reloading <= 0) {
    inspectAnim = 0;
    isAds = !isAds;
  }
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseDown = false;
});

window.addEventListener('mousemove', (e) => {
  if (!pointerLocked || !inGame || settingsOpen) return;
  const baseSens = 0.0022 * userPrefs.sens;
  const sens = (isScoped && player.weapon === 'awp')
    ? baseSens * userPrefs.scopeSens
    : ((isAds && player.weapon === 'lh1') ? baseSens * Math.min(1, userPrefs.scopeSens + 0.18) : baseSens);
  const ySign = userPrefs.invertY ? -1 : 1;
  player.yaw -= e.movementX * sens;
  player.pitch = Math.max(-Math.PI / 2 + 0.06, Math.min(Math.PI / 2 - 0.06, player.pitch - e.movementY * sens * ySign));
});

window.addEventListener('keydown', (e) => {
  // Capture key rebinding inside Settings -> Controls
  if (settingsOpen && listeningBind) {
    e.preventDefault();
    if (e.code !== 'Escape') {
      userPrefs.binds[listeningBind] = e.code;
      savePrefs();
      sound.playToggle(true);
    }
    listeningBind = null;
    renderKeybindsUI();
    return;
  }

  if (settingsOpen && (e.code === 'Escape' || e.code === userPrefs.binds.settings)) {
    e.preventDefault();
    closeSettingsModal();
    return;
  }

  if (!inGame) return;

  // Toggle Fullscreen + Keyboard Lock with F10 anytime in-game
  if (e.code === 'F10' && !e.repeat) {
    e.preventDefault();
    toggleFullscreen();
    return;
  }

  if (chatOpen) {
    if (e.key === 'Escape') {
      chatOpen = false;
      $('chat-input').classList.add('hidden');
      $('chat-input').blur();
      requestLock();
    } else if (e.key === 'Enter') {
      const text = $('chat-input').value.trim();
      if (text) {
        addChat(player.name, text, player.team);
        if (net.connected) net.send({ type: 'chat', text });
      }
      $('chat-input').value = '';
      chatOpen = false;
      $('chat-input').classList.add('hidden');
      $('chat-input').blur();
      requestLock();
    }
    return;
  }

  // Block interceptable browser hotkeys while playing (Ctrl+D/S/F/G/O/P/A/etc., F1/F3/F5/F6/F7, Alt, Space, Tab)
  if ((e.ctrlKey || e.metaKey) && (
    e.code === 'KeyW' || e.code === 'KeyR' || e.code === 'KeyT' || e.code === 'KeyQ' ||
    e.code === 'KeyD' || e.code === 'KeyS' || e.code === 'KeyF' || e.code === 'KeyG' ||
    e.code === 'KeyO' || e.code === 'KeyP' || e.code === 'KeyA' || e.code === 'KeyE' ||
    e.code === 'KeyB' || e.code === 'KeyC' || e.code === 'KeyV' || e.code === 'Tab' ||
    e.code === 'Space'
  )) {
    e.preventDefault();
  } else if (
    e.code === 'Tab' || e.code === 'Space' || e.code === 'AltLeft' || e.code === 'AltRight' ||
    e.code === 'F1' || e.code === 'F3' || e.code === 'F5' || e.code === 'F6' || e.code === 'F7'
  ) {
    e.preventDefault();
  }

  keys[e.code] = true;

  const binds = userPrefs.binds;

  // Toggle crouch mode handling
  if (userPrefs.crouchMode === 'toggle' && (
    e.code === binds.crouch ||
    (binds.crouch === 'ControlLeft' && e.code === 'ControlRight') ||
    (binds.crouch === 'ShiftLeft' && e.code === 'ShiftRight')
  ) && !e.repeat) {
    crouchToggled = !crouchToggled;
  }

  // Require fresh press for normal jump (SpacebarBhop.cfg uniquely unlocks holding Space!)
  if (e.code === binds.jump && !e.repeat) {
    jumpQueued = true;
  }

  if (trialActive) {
    if (e.key === '1') castVote('BAN');
    if (e.key === '2') castVote('INNOCENT');
    return;
  }

  // Spectator controls while dead
  if (!player.alive && !browserOpen && !cheatMenuOpen && !scoreboardOpen && !settingsOpen) {
    if (e.code === binds.left || e.code === 'ArrowLeft') {
      cycleSpectate(-1);
      return;
    }
    if (e.code === binds.right || e.code === 'ArrowRight') {
      cycleSpectate(1);
      return;
    }
    if (e.code === binds.jump) {
      e.preventDefault();
      spectateFirstPerson = !spectateFirstPerson;
      $('spec-mode-lbl').textContent = spectateFirstPerson ? '1st Person' : '3rd Person';
      return;
    }
  }

  if (e.code === binds.settings) {
    e.preventDefault();
    if (settingsOpen) closeSettingsModal();
    else { closeOverlays(); openSettingsModal(); }
  } else if (e.code === binds.browser || e.code === binds.buy) {
    e.preventDefault();
    const wantTab = (e.code === binds.buy || !lobbySettings.hacksEnabled) ? 'buy' : 'cheats';
    if (browserOpen && browserTab === wantTab) {
      closeOverlays();
      requestLock();
    } else {
      closeOverlays();
      browserOpen = true;
      setBrowserTab(wantTab);
      $('browser-overlay').classList.remove('hidden');
      if (document.pointerLockElement) document.exitPointerLock();
    }
  } else if (e.code === binds.cheatMenu) {
    e.preventDefault();
    if (!lobbySettings.hacksEnabled) {
      addChat('WARN', 'Hacks are disabled in this lobby!', 'WARN');
      return;
    }
    cheatMenuOpen = !cheatMenuOpen;
    if (cheatMenuOpen) {
      renderCheatMenu();
      $('cheat-menu').classList.remove('hidden');
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      $('cheat-menu').classList.add('hidden');
      requestLock();
    }
  } else if (e.code === binds.scoreboard) {
    e.preventDefault();
    scoreboardOpen = !scoreboardOpen;
    if (scoreboardOpen) {
      renderScoreboard();
      $('scoreboard').classList.remove('hidden');
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      $('scoreboard').classList.add('hidden');
      requestLock();
    }
  } else if (e.code === binds.chat) {
    e.preventDefault();
    chatOpen = true;
    if (document.pointerLockElement) document.exitPointerLock();
    $('chat-input').classList.remove('hidden');
    setTimeout(() => $('chat-input').focus(), 10);
  } else if (e.code === binds.hackusate) {
    if (player.lastKiller && !player.alive) {
      callHackusation(player.lastKiller.id);
    } else {
      scoreboardOpen = true;
      renderScoreboard();
      $('scoreboard').classList.remove('hidden');
      if (document.pointerLockElement) document.exitPointerLock();
    }
  } else if (e.code === 'Escape') {
    if (browserOpen || cheatMenuOpen || scoreboardOpen || settingsOpen) {
      closeOverlays();
      requestLock();
    }
  } else if (e.code === binds.reload) {
    startReload();
  } else if (e.code === binds.interact && !e.repeat && !isBombInteractAvailable && !browserOpen && !cheatMenuOpen && !scoreboardOpen && !chatOpen && !trialActive && !settingsOpen) {
    tryPickupDroppedWeapon();
  } else if (e.code === binds.drop && !e.repeat && !browserOpen && !cheatMenuOpen && !scoreboardOpen && !chatOpen && !trialActive && !settingsOpen) {
    dropCurrentWeapon();
  } else if (e.code === 'KeyF' && player.alive && !player.banned && player.reloading <= 0 && !isScoped && !isAds) {
    inspectAnim = 0.001;
  } else if (e.key === '1') equipPrimary();
  else if (e.key === '2') equipSecondary();
  else if (e.key === '3') switchWeapon('knife');
  else if (e.key === '4') cycleGrenade();
});

window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function equipPrimary() {
  const ownedPrimary = PRIMARY_WEAPONS.find(id => player.ownedWeapons.has(id));
  if (!ownedPrimary) {
    addChat('WARN', `No primary weapon owned! Press [G] to buy one.`, 'WARN');
    return;
  }
  switchWeapon(ownedPrimary);
}

function equipSecondary() {
  if (player.ownedWeapons.has('deagle')) switchWeapon('deagle');
  else if (player.ownedWeapons.has('v9s')) switchWeapon('v9s');
  else addChat('WARN', `No secondary weapon owned! Press [G] to buy one.`, 'WARN');
}

const GRENADE_IDS = ['he', 'flash', 'smoke', 'pyro'];
const GRENADE_SHORT = { he: 'HE', flash: 'FLASH', smoke: 'SMOKE', pyro: 'PYRO' };

function cycleGrenade() {
  const ownedNades = GRENADE_IDS.filter(id => player.ownedWeapons.has(id) && (player.ammo[id] || 0) > 0);
  if (ownedNades.length === 0) {
    addChat('WARN', `You don't have any grenades! Press [G] to buy one.`, 'WARN');
    return;
  }
  const curIdx = ownedNades.indexOf(player.weapon);
  if (curIdx === -1) {
    switchWeapon(ownedNades[0]);
  } else if (ownedNades.length > 1) {
    switchWeapon(ownedNades[(curIdx + 1) % ownedNades.length]);
  }
}

const WEAPON_ORDER = ['ak47', 'fcar', 'lewis', 'lh1', 'awp', 'm11', 'p90', 'shotgun', 'sa1216', 'deagle', 'v9s', 'knife', 'he', 'flash', 'smoke', 'pyro'];
let lastWheelSwap = 0;

window.addEventListener('wheel', (e) => {
  if (!inGame || !player.alive || player.banned) return;
  if (chatOpen || browserOpen || cheatMenuOpen || scoreboardOpen || settingsOpen || trialActive) return;
  if (Math.abs(e.deltaY) < 4) return;
  e.preventDefault();

  const now = performance.now();
  if (now - lastWheelSwap < 65) return;

  const owned = WEAPON_ORDER.filter((id) => {
    if (!player.ownedWeapons.has(id)) return false;
    if (id === 'he' || id === 'flash' || id === 'smoke' || id === 'pyro') {
      return (player.ammo[id] || 0) > 0;
    }
    return true;
  });
  if (owned.length <= 1) return;

  const curIdx = owned.indexOf(player.weapon);
  const step = e.deltaY > 0 ? 1 : -1;
  const nextIdx = curIdx === -1 ? 0 : (curIdx + step + owned.length) % owned.length;
  lastWheelSwap = now;
  switchWeapon(owned[nextIdx]);
}, { passive: false });

function switchWeapon(wId) {
  if (!WEAPONS[wId] || player.weapon === wId) return;
  if (!player.ownedWeapons.has(wId)) {
    addChat('WARN', `You don't own ${WEAPONS[wId].name}! Press [G] to buy it.`, 'WARN');
    return;
  }
  isScoped = false;
  isAds = false;
  $('awp-scope').classList.add('hidden');
  player.weapon = wId;
  player.reloading = 0;
  drawAnim = 0;
  slashAnim = 0;
  inspectAnim = 0;
  reloadSfxStage = 0;
  updateViewmodelMesh(wId);
  document.querySelectorAll('.wpn-slot').forEach(el => {
    const slotKey = el.dataset.w;
    if (slotKey === 'primary') el.classList.toggle('active', PRIMARY_WEAPONS.includes(wId));
    else if (slotKey === 'secondary') el.classList.toggle('active', SECONDARY_WEAPONS.includes(wId));
    else if (slotKey === 'grenade') el.classList.toggle('active', GRENADE_IDS.includes(wId));
    else el.classList.toggle('active', slotKey === wId);
  });
}

// Button bindings
$('btn-close-browser').onclick = () => { closeOverlays(); requestLock(); };
$('tab-cheats').onclick = () => setBrowserTab('cheats');
$('tab-buy').onclick = () => setBrowserTab('buy');
$('btn-undo-buy').onclick = () => undoLastBuy();
$('btn-vote-ban').onclick = () => castVote('BAN');
$('btn-vote-inno').onclick = () => castVote('INNOCENT');
$('btn-death-accuse').onclick = () => {
  if (player.lastKiller) callHackusation(player.lastKiller.id);
};
$('btn-mute').onclick = () => {
  userPrefs.muted = !userPrefs.muted;
  applyAudioPrefs();
  savePrefs();
};

// Settings menu bindings
$('btn-open-settings').onclick = () => { sound.ensure(); openSettingsModal('aim'); };
$('btn-sb-settings').onclick = () => { closeOverlays(); openSettingsModal(); };
$('btn-close-settings').onclick = closeSettingsModal;
['aim', 'controls', 'sound'].forEach(t => {
  $('stab-' + t).onclick = () => setSettingsTab(t);
});

$('opt-sens').oninput = (e) => {
  userPrefs.sens = parseFloat(e.target.value);
  $('val-sens').textContent = userPrefs.sens.toFixed(2);
  savePrefs();
};
$('opt-scope-sens').oninput = (e) => {
  userPrefs.scopeSens = parseFloat(e.target.value);
  $('val-scope-sens').textContent = userPrefs.scopeSens.toFixed(2);
  savePrefs();
};
$('opt-invert-y').onclick = () => {
  userPrefs.invertY = !userPrefs.invertY;
  $('opt-invert-y').textContent = userPrefs.invertY ? 'ON' : 'OFF';
  savePrefs();
};
$('opt-ch-color').onchange = (e) => {
  userPrefs.chColor = e.target.value;
  drawCrosshairPreview();
  savePrefs();
};
$('opt-ch-size').oninput = (e) => {
  userPrefs.chSize = parseInt(e.target.value, 10);
  $('val-ch-size').textContent = String(userPrefs.chSize);
  drawCrosshairPreview();
  savePrefs();
};
$('opt-ch-gap').oninput = (e) => {
  userPrefs.chGap = parseInt(e.target.value, 10);
  $('val-ch-gap').textContent = String(userPrefs.chGap);
  drawCrosshairPreview();
  savePrefs();
};
$('opt-crouch-mode').onclick = () => {
  userPrefs.crouchMode = userPrefs.crouchMode === 'toggle' ? 'hold' : 'toggle';
  crouchToggled = false;
  $('opt-crouch-mode').textContent = userPrefs.crouchMode === 'toggle' ? 'TOGGLE' : 'HOLD';
  savePrefs();
};
$('btn-reset-binds').onclick = () => {
  userPrefs.binds = { ...DEFAULT_BINDS };
  userPrefs.crouchMode = 'hold';
  crouchToggled = false;
  listeningBind = null;
  savePrefs();
  syncSettingsUI();
  sound.playToggle(true);
};
$('opt-vol-master').oninput = (e) => {
  userPrefs.masterVol = parseInt(e.target.value, 10);
  $('val-vol-master').textContent = `${userPrefs.masterVol}%`;
  applyAudioPrefs();
  savePrefs();
};
$('opt-vol-sfx').oninput = (e) => {
  userPrefs.sfxVol = parseInt(e.target.value, 10);
  $('val-vol-sfx').textContent = `${userPrefs.sfxVol}%`;
  applyAudioPrefs();
  savePrefs();
};
$('opt-vol-env').oninput = (e) => {
  userPrefs.envVol = parseInt(e.target.value, 10);
  $('val-vol-env').textContent = `${userPrefs.envVol}%`;
  applyAudioPrefs();
  savePrefs();
};
$('opt-vol-ui').oninput = (e) => {
  userPrefs.uiVol = parseInt(e.target.value, 10);
  $('val-vol-ui').textContent = `${userPrefs.uiVol}%`;
  applyAudioPrefs();
  savePrefs();
};
$('btn-test-shot').onclick = () => { sound.ensure(); sound.playShot('ak47', 0.5); };
$('btn-test-ui').onclick = () => { sound.ensure(); sound.playDownload(); };

// ================== LOBBY & MATCH LAUNCH SYSTEM ==================
const SETTING_IDS = [
  'mapId', 'teamSize', 'botBackfill', 'botCheaters', 'roundsToWin',
  'roundTime', 'freezeTime', 'bombTimer', 'startingMoney',
  'hacksEnabled', 'hackusationsEnabled'
];

function readSettingsFromUI() {
  return {
    mapId: 'overpass',
    teamSize: parseInt($('set-teamSize').value, 10) || 4,
    botBackfill: $('set-botBackfill').value === '1',
    botCheaters: parseInt($('set-botCheaters').value, 10) || 0,
    roundsToWin: parseInt($('set-roundsToWin').value, 10) || 0,
    roundTime: parseInt($('set-roundTime').value, 10) || 90,
    freezeTime: parseInt($('set-freezeTime').value, 10) || 0,
    bombTimer: parseInt($('set-bombTimer').value, 10) || 40,
    startingMoney: parseInt($('set-startingMoney').value, 10) || 0,
    hacksEnabled: $('set-hacksEnabled').value === '1',
    hackusationsEnabled: $('set-hackusationsEnabled').value === '1'
  };
}

function applySettingsToUI(s, isHostView) {
  lobbySettings = { ...DEFAULT_LOBBY_SETTINGS, ...s };
  $('set-mapId').value = lobbySettings.mapId || 'overpass';
  $('set-teamSize').value = String(lobbySettings.teamSize);
  $('set-botBackfill').value = lobbySettings.botBackfill ? '1' : '0';
  $('set-botCheaters').value = String(lobbySettings.botCheaters);
  $('set-roundsToWin').value = String(lobbySettings.roundsToWin);
  $('set-roundTime').value = String(lobbySettings.roundTime);
  $('set-freezeTime').value = String(lobbySettings.freezeTime);
  $('set-bombTimer').value = String(lobbySettings.bombTimer);
  $('set-startingMoney').value = String(lobbySettings.startingMoney);
  $('set-hacksEnabled').value = lobbySettings.hacksEnabled ? '1' : '0';
  $('set-hackusationsEnabled').value = lobbySettings.hackusationsEnabled ? '1' : '0';

  SETTING_IDS.forEach(k => {
    $('set-' + k).disabled = !isHostView;
  });

  $('lobby-max-players').textContent = String(lobbySettings.teamSize * 2);
  $('lobby-settings-note').textContent = isHostView ? 'HOST CONTROLS' : 'SYNCED WITH HOST';
  $('lobby-role-badge').textContent = isHostView ? 'HOST LOBBY' : 'IN LOBBY';
  $('btn-start-match').disabled = !isHostView;
  $('btn-start-match').style.opacity = isHostView ? '1' : '0.5';
  $('lobby-wait-msg').textContent = isHostView
    ? 'Configure your rules, invite friends, and click Start Match!'
    : 'Waiting for the host to start the match...';

  renderLobbyRosters();
}

function renderLobbyRosters() {
  const ctEl = $('lobby-roster-ct');
  const tEl = $('lobby-roster-t');
  ctEl.innerHTML = '';
  tEl.innerHTML = '';

  const roster = net.connected ? lobbyRoster : [{ id: 'local', name: player.name, team: player.team, isHost: true }];
  const ctHumans = roster.filter(p => p.team === 'CT');
  const tHumans = roster.filter(p => p.team === 'T');

  const fillCol = (el, humans) => {
    for (const h of humans) {
      const div = document.createElement('div');
      div.className = 'roster-slot';
      const isMe = h.id === net.id || h.id === 'local';
      div.innerHTML = `<span>${escapeHtml(h.name)}${isMe ? ' (YOU)' : ''}</span>${h.isHost ? '<span class="roster-host">HOST</span>' : ''}`;
      el.appendChild(div);
    }
    if (lobbySettings.botBackfill) {
      const botsNeeded = Math.max(0, lobbySettings.teamSize - humans.length);
      for (let i = 0; i < botsNeeded; i++) {
        const div = document.createElement('div');
        div.className = 'roster-slot bot';
        div.textContent = '[AI BOT]';
        el.appendChild(div);
      }
    }
  };

  fillCol(ctEl, ctHumans);
  fillCol(tEl, tHumans);
  $('lobby-ct-cnt').textContent = `(${ctHumans.length})`;
  $('lobby-t-cnt').textContent = `(${tHumans.length})`;
  $('lobby-player-count').textContent = String(roster.length);
}

function randomRoomCode() {
  const words = ['DUST', 'MID', 'BAN', 'VAC', 'RUSH', 'ACE', 'SUS', 'AWP'];
  const w = words[Math.floor(Math.random() * words.length)];
  const n = Math.floor(100 + Math.random() * 899);
  return `${w}_${n}`;
}

function showLobbyScreen(isHostView, showCodeSetup = false) {
  inLobby = true;
  inGame = false;
  $('menu-overlay').classList.add('hidden');
  $('join-overlay').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('chat-wrap').classList.add('hidden');
  $('match-over-overlay').classList.add('hidden');
  $('lobby-overlay').classList.remove('hidden');
  $('lobby-room-code').textContent = roomId;
  $('inp-lobby-code').value = roomId;
  $('lobby-code-setup').classList.toggle('hidden', !showCodeSetup);
  $('lobby-conn-status').textContent = net.connected ? 'ONLINE' : 'LOCAL';
  applySettingsToUI(lobbySettings, isHostView);
}

async function fetchActiveRooms() {
  const list = $('rooms-list');
  list.innerHTML = '<div style="font-size:12px;color:#999;padding:8px;">Loading active lobbies...</div>';
  try {
    const info = await fetch('/api/info').then(r => r.json());
    const rooms = info.rooms || [];
    if (rooms.length === 0) {
      list.innerHTML = '<div style="font-size:12px;color:#999;padding:8px;">No active multiplayer lobbies right now. Create one or enter a code above!</div>';
      return;
    }
    list.innerHTML = '';
    for (const r of rooms) {
      const full = r.players >= r.maxPlayers;
      const row = document.createElement('div');
      row.className = 'room-row';
      row.innerHTML = `
        <div>
          <strong style="color:#ffba26;">${escapeHtml(r.id)}</strong>
          <div class="room-row-meta">
            Dust Overpass • Host: ${escapeHtml(r.hostName)} • ${r.teamSize}v${r.teamSize} • ${r.hacksEnabled ? 'HACKS ON' : 'LEGIT ONLY'} • ${r.roundsToWin > 0 ? 'FT' + r.roundsToWin : 'ENDLESS'} • ${r.started ? 'IN MATCH' : 'WAITING'}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="color:${full ? '#ff5555' : '#7dff9b'};font-weight:bold;">${r.players}/${r.maxPlayers}</span>
          <button class="btn-secondary" style="padding:5px 10px;font-size:11px;" ${full ? 'disabled' : ''}>${full ? 'FULL' : 'JOIN'}</button>
        </div>
      `;
      if (!full) {
        row.querySelector('button').onclick = () => joinLobbyRoom(r.id);
      }
      list.appendChild(row);
    }
  } catch (_) {
    list.innerHTML = '<div style="font-size:12px;color:#ff8080;padding:8px;">Could not reach server. Start node server.js for multiplayer lobbies.</div>';
  }
}

async function joinLobbyRoom(code, asCreate = false) {
  player.name = $('inp-name').value.trim() || 'DefinitelyLegit';
  roomId = (String(code || 'OVERPASS_04').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16)) || 'OVERPASS_04';
  $('join-error').classList.add('hidden');
  try {
    const welcome = await net.connect(roomId, player.name, player.team, asCreate ? readSettingsFromUI() : null);
    lobbySettings = { ...DEFAULT_LOBBY_SETTINGS, ...(welcome.settings || {}) };
    lobbyRoster = welcome.roster || [];
    mode = 'multi';
    if (welcome.started && !asCreate) {
      // Join directly into active match
      launchMatch(lobbySettings, lobbyRoster);
    } else {
      showLobbyScreen(!!welcome.isHost, false);
    }
  } catch (err) {
    $('join-error').textContent = err.message || 'Could not join lobby.';
    $('join-error').classList.remove('hidden');
    if (asCreate) {
      addChat('WARN', 'Server unreachable — using local lobby.', 'WARN');
      showLobbyScreen(true, false);
    }
  }
}

function launchMatch(settings = lobbySettings, roster = []) {
  lobbySettings = { ...DEFAULT_LOBBY_SETTINGS, ...settings };
  setActiveMap(lobbySettings.mapId || 'overpass');
  buildBotNavGraph();
  bakeTopDownMinimap();
  ROUND_FREEZE_TIME = lobbySettings.freezeTime;
  ROUND_LIVE_TIME = lobbySettings.roundTime;
  BOMB_EXPLODE_TIME = lobbySettings.bombTimer;

  // Reset match scores & player inventory cleanly
  scoreCT = 0;
  scoreT = 0;
  roundNum = 1;
  matchOver = false;
  inLobby = false;
  player.banned = false;
  player.hackBanRounds = 0;
  player.kills = 0;
  player.deaths = 0;
  player.headshots = 0;
  player.armor = 0;
  player.hasDefuseKit = false;
  player.money = lobbySettings.startingMoney;
  buyHistory = [];
  player.ownedWeapons = new Set(['v9s', 'knife']);
  player.weapon = 'v9s';
  const rolledKnife = KNIFE_SKINS[Math.floor(Math.random() * KNIFE_SKINS.length)];
  player.knifeSkin = rolledKnife.id;
  vm.setKnifeSkin(rolledKnife.id);
  addChat('SYS', `[KNIFE] This match's knife skin: ${rolledKnife.name}! ([3] to equip, [F] to inspect)`, 'SYS');
  player.downloadedCheats.clear();
  player.activeCheats.clear();
  player.cheatHistory.clear();
  updateActiveCheatStrip();

  // Hide menus / overlays
  $('menu-overlay').classList.add('hidden');
  $('join-overlay').classList.add('hidden');
  $('lobby-overlay').classList.add('hidden');
  $('match-over-overlay').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('chat-wrap').classList.remove('hidden');

  // Hide H4X tab when hacks disabled
  $('tab-cheats').classList.toggle('hidden', !lobbySettings.hacksEnabled);
  if (!lobbySettings.hacksEnabled) setBrowserTab('buy');

  inGame = true;
  setCharacterTeam(THREE, localModel, player.team);
  respawnLocal();
  updateViewmodelMesh('v9s');
  document.querySelectorAll('.wpn-slot').forEach(el => {
    el.classList.toggle('active', el.dataset.w === 'secondary');
  });

  // Reset remote peer models cleanly
  for (const [id, ent] of entities) {
    scene.remove(ent.model.group);
    entities.delete(id);
  }
  if (net.connected) {
    (roster || lobbyRoster).forEach(p => { if (p.id !== net.id) addRemotePeer(p); });
  }
  if (!net.connected || net.isHost) {
    populateBots();
  }

  const ruleTag = `${lobbySettings.teamSize}v${lobbySettings.teamSize} • ${lobbySettings.roundsToWin > 0 ? 'FT' + lobbySettings.roundsToWin : 'ENDLESS'} • ${lobbySettings.hacksEnabled ? 'HACKS ON' : 'LEGIT ONLY'}`;
  addChat('SYS', `MATCH LIVE (${ruleTag}) — $${lobbySettings.startingMoney} start cash!`, 'SYS');
  startNewRound(false);
  requestLock();
}

// Menu & Lobby button bindings
$('btn-create-lobby').onclick = () => {
  sound.ensure();
  player.name = $('inp-name').value.trim() || 'DefinitelyLegit';
  player.team = $('inp-team').value === 'T' ? 'T' : 'CT';
  net.close();
  mode = 'multi';
  roomId = randomRoomCode();
  lobbyRoster = [{ id: 'local', name: player.name, team: player.team, isHost: true }];
  showLobbyScreen(true, true);
};

$('btn-open-join').onclick = () => {
  sound.ensure();
  player.name = $('inp-name').value.trim() || 'DefinitelyLegit';
  player.team = $('inp-team').value === 'T' ? 'T' : 'CT';
  $('menu-overlay').classList.add('hidden');
  $('join-overlay').classList.remove('hidden');
  $('join-error').classList.add('hidden');
  fetchActiveRooms();
};

$('btn-join-back').onclick = () => {
  $('join-overlay').classList.add('hidden');
  $('menu-overlay').classList.remove('hidden');
};
$('btn-refresh-rooms').onclick = fetchActiveRooms;
$('btn-join-code').onclick = () => joinLobbyRoom($('inp-join-code').value);

$('btn-rand-code').onclick = () => {
  roomId = randomRoomCode();
  $('inp-lobby-code').value = roomId;
  $('lobby-room-code').textContent = roomId;
};

$('btn-open-room').onclick = async () => {
  const chosenType = $('inp-lobby-type').value;
  roomId = ($('inp-lobby-code').value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16)) || randomRoomCode();
  $('lobby-room-code').textContent = roomId;
  if (chosenType === 'multi') {
    await joinLobbyRoom(roomId, true);
  } else {
    net.close();
    mode = 'solo';
    showLobbyScreen(true, false);
  }
};

$('btn-copy-invite').onclick = () => {
  const url = `${location.origin}/?room=${encodeURIComponent(roomId)}`;
  navigator.clipboard?.writeText(url);
  $('btn-copy-invite').textContent = 'COPIED!';
  setTimeout(() => ($('btn-copy-invite').textContent = 'COPY INVITE LINK'), 1400);
};

$('btn-lobby-leave').onclick = () => {
  net.close();
  inLobby = false;
  $('lobby-overlay').classList.add('hidden');
  $('menu-overlay').classList.remove('hidden');
};

$('btn-switch-ct').onclick = () => {
  player.team = 'CT';
  if (net.connected) net.send({ type: 'switch_team', team: 'CT' });
  else renderLobbyRosters();
};
$('btn-switch-t').onclick = () => {
  player.team = 'T';
  if (net.connected) net.send({ type: 'switch_team', team: 'T' });
  else renderLobbyRosters();
};

SETTING_IDS.forEach(k => {
  $('set-' + k).addEventListener('change', () => {
    lobbySettings = readSettingsFromUI();
    $('lobby-max-players').textContent = String(lobbySettings.teamSize * 2);
    renderLobbyRosters();
    if (net.connected && net.isHost) {
      net.send({ type: 'update_settings', settings: lobbySettings });
    }
  });
});

$('btn-start-match').onclick = () => {
  sound.ensure();
  lobbySettings = readSettingsFromUI();
  if (net.connected) {
    if (net.isHost) net.send({ type: 'start_match', settings: lobbySettings });
  } else {
    launchMatch(lobbySettings, []);
  }
};

$('btn-match-rematch').onclick = () => {
  if (net.connected && net.isHost) net.send({ type: 'start_match', settings: lobbySettings });
  else if (!net.connected) launchMatch(lobbySettings, []);
};

$('btn-match-lobby').onclick = () => {
  if (net.connected && net.isHost) {
    net.send({ type: 'return_to_lobby' });
  } else if (!net.connected) {
    showLobbyScreen(true, false);
  }
};

// Quick Play Solo instant start
$('btn-play').onclick = () => {
  sound.ensure();
  net.close();
  mode = 'solo';
  player.name = $('inp-name').value.trim() || 'DefinitelyLegit';
  player.team = $('inp-team').value === 'T' ? 'T' : 'CT';
  roomId = 'SOLO_OVERPASS';
  lobbySettings = { ...DEFAULT_LOBBY_SETTINGS };
  launchMatch(lobbySettings, []);
};

// Auto-fill invite link ?room=CODE
const urlRoom = new URLSearchParams(location.search).get('room');
if (urlRoom) {
  $('inp-join-code').value = urlRoom.toUpperCase().slice(0, 16);
  $('menu-overlay').classList.add('hidden');
  $('join-overlay').classList.remove('hidden');
  fetchActiveRooms();
}

// ================== NETWORK HANDLERS ==================
net.on('lobby_settings', (msg) => {
  applySettingsToUI(msg.settings, net.isHost);
});
net.on('peer_team', (msg) => {
  if (Array.isArray(msg.roster)) lobbyRoster = msg.roster;
  renderLobbyRosters();
});
net.on('match_start', (msg) => {
  if (Array.isArray(msg.roster)) lobbyRoster = msg.roster;
  launchMatch(msg.settings || lobbySettings, lobbyRoster);
});
net.on('lobby_return', (msg) => {
  if (Array.isArray(msg.roster)) lobbyRoster = msg.roster;
  if (msg.settings) lobbySettings = { ...DEFAULT_LOBBY_SETTINGS, ...msg.settings };
  showLobbyScreen(net.isHost, false);
});
net.on('peer_join', (msg) => {
  if (!lobbyRoster.some(p => p.id === msg.player.id)) lobbyRoster.push(msg.player);
  if (inLobby) renderLobbyRosters();
  if (inGame) {
    addRemotePeer(msg.player);
    addChat('SYS', `${msg.player.name} joined the server.`, 'SYS');
  }
});
net.on('peer_leave', (msg) => {
  if (msg.newHostId) {
    net.isHost = msg.newHostId === net.id;
  }
  if (Array.isArray(msg.roster)) lobbyRoster = msg.roster;
  else lobbyRoster = lobbyRoster.filter(p => p.id !== msg.id);
  if (inLobby) applySettingsToUI(lobbySettings, net.isHost);
  const ent = entities.get(msg.id);
  if (ent) {
    scene.remove(ent.model.group);
    entities.delete(msg.id);
    addChat('SYS', `${ent.name} disconnected.`, 'SYS');
  }
});
net.on('peer_state', (msg) => {
  const ent = entities.get(msg.id);
  if (!ent || !msg.state) return;
  const now = performance.now();
  const wasAlive = ent.alive;
  ent.pos.set(msg.state.x, msg.state.y, msg.state.z);
  ent.yaw = msg.state.yaw;
  ent.pitch = msg.state.pitch;
  ent.weapon = msg.state.weapon;
  if (typeof msg.ping === 'number') ent.ping = msg.ping;
  ent.spinbot = !!msg.spinbot;

  // Guard predicted remote death/damage against stale in-flight peer_state packets
  if (msg.state.alive === false) {
    ent.predDeadUntil = 0;
    ent.predHitUntil = 0;
    ent.hp = 0;
    ent.alive = false;
    if (typeof msg.state.armor === 'number') ent.armor = msg.state.armor;
  } else {
    if (now >= (ent.predDeadUntil || 0)) {
      ent.alive = msg.state.alive;
      if (now >= (ent.predHitUntil || 0)) {
        ent.hp = msg.state.hp;
        if (typeof msg.state.armor === 'number') ent.armor = msg.state.armor;
      } else if (typeof msg.state.hp === 'number' && msg.state.hp < ent.hp) {
        ent.hp = msg.state.hp;
        if (typeof msg.state.armor === 'number') ent.armor = msg.state.armor;
      }
    }
  }
  if (ent.model) ent.model.group.visible = ent.alive && !ent.banned;

  if (msg.stats) {
    ent.kills = msg.stats.kills;
    ent.deaths = msg.stats.deaths;
    ent.headshots = msg.stats.headshots;
    ent.susScore = msg.stats.susScore;
    ent.snaps = msg.stats.snaps;
    ent.prefires = msg.stats.prefires;
    ent.spinTicks = msg.stats.spinTicks;
  }
  // If a remote peer just died, check elimination immediately so the round ends on our screen too!
  if (wasAlive && !ent.alive) {
    checkRoundConditions();
  }
});
net.on('peer_shoot', (msg) => {
  const ent = entities.get(msg.id);
  const shotOrigin = msg.origin ? new THREE.Vector3(msg.origin.x, msg.origin.y, msg.origin.z) : (ent ? ent.pos : null);
  if (shotOrigin && msg.hitPos) {
    spawnTracer(
      shotOrigin,
      new THREE.Vector3(msg.hitPos.x, msg.hitPos.y, msg.hitPos.z),
      0xffdd66
    );
  }
  playSpatialShot(msg.weapon, shotOrigin, 0.40);
  if (ent && ent.team !== player.team && msg.weapon !== 'knife') {
    ent.radarRevealUntil = performance.now() + 2200;
    ent.radarShotX = msg.origin ? msg.origin.x : ent.pos.x;
    ent.radarShotZ = msg.origin ? msg.origin.z : ent.pos.z;
  }
  if (msg.hitPlayerId === net.id && msg.damage > 0) {
    damageLocal(msg.damage, ent?.name || 'Enemy', msg.id, ent?.team || 'T', msg.weapon, msg.headshot, !!ent?.spinbot);
  }
});
net.on('chat', (msg) => {
  if (msg.senderId !== net.id) addChat(msg.senderName, msg.text, msg.team);
});
net.on('pong', (msg) => {
  if (typeof msg.ts !== 'number') return;
  const rtt = Math.max(1, Math.round(performance.now() - msg.ts));
  player.ping = player.ping > 0 ? Math.round(player.ping * 0.4 + rtt * 0.6) : rtt;
  if (scoreboardOpen) renderScoreboard();
});
let lastPingSend = 0;
net.on('trial_start', (msg) => {
  trialActive = msg.trial;
  myVotedTrialId = msg.trial.accuserId === net.id ? msg.trial.id : null;
  showTrialModal(msg.trial);
  sound.playTrialAlarm();
  // Host reports AI bot votes in shared multiplayer lobby
  if (net.isHost) {
    const botVotes = Array.from(entities.values())
      .filter(e => e.isBot && !e.banned && e.id !== msg.trial.targetId)
      .map(b => {
        const sus = msg.trial.evidence?.susScore || 0;
        const choice = Math.random() < Math.min(0.95, 0.25 + sus / 85) ? 'BAN' : 'INNOCENT';
        return { id: b.id, choice };
      });
    setTimeout(() => net.send({ type: 'bot_votes', votes: botVotes }), 2200);
  }
});
net.on('trial_update', (msg) => {
  trialActive = msg.trial;
  updateTrialVotes(msg.trial);
});
net.on('trial_result', (msg) => {
  showVerdict(msg);
  trialActive = null;
});
net.on('round_event', (msg) => {
  const d = msg.data || {};
  if (msg.event === 'plant') {
    bomb.state = 'planted';
    bomb.carrierId = null;
    bomb.site = d.siteId;
    bomb.pos.set(d.x, 0.08, d.z);
    bomb.timer = BOMB_EXPLODE_TIME;
    roundPhase = 'planted';
    c4Group.position.copy(bomb.pos);
    c4Group.visible = true;
    $('bomb-banner').textContent = `C4 PLANTED AT SITE ${d.siteId}`;
    $('bomb-banner').classList.remove('hidden');
    sound.playBombBeep(false);
    addChat('SYS', `[C4] ${d.planterName || 'Terrorist'} planted at Site ${d.siteId}!`, 'WARN');
  } else if (msg.event === 'drop') {
    bomb.state = 'dropped';
    bomb.carrierId = null;
    bomb.pos.set(d.x, 0.08, d.z);
    c4Group.position.copy(bomb.pos);
    c4Group.visible = true;
  } else if (msg.event === 'pickup') {
    bomb.state = 'carried';
    bomb.carrierId = d.carrierId;
    c4Group.visible = false;
  } else if (msg.event === 'defuse') {
    bomb.state = 'defused';
    c4Group.visible = false;
    endRound('CT', `Bomb defused by ${d.defuserName || 'Counter-Terrorist'}!`, true);
  } else if (msg.event === 'end_round') {
    if (roundPhase !== 'ended') {
      endRound(d.winnerTeam, d.reason || '', true);
    }
    if (!net.isHost) {
      if (typeof d.scoreCT === 'number') scoreCT = d.scoreCT;
      if (typeof d.scoreT === 'number') scoreT = d.scoreT;
    }
    if (!matchOver && lobbySettings.roundsToWin > 0 && (scoreCT >= lobbySettings.roundsToWin || scoreT >= lobbySettings.roundsToWin)) {
      matchOver = true;
      setTimeout(() => showMatchOver(d.winnerTeam), 2400);
    }
  } else if (msg.event === 'grenade_throw') {
    spawnGrenade(
      new THREE.Vector3(d.ox, d.oy, d.oz),
      new THREE.Vector3(d.vx, d.vy, d.vz),
      d.ownerId, d.ownerName || 'Player', d.ownerTeam || 'T', d.grenadeType || 'he'
    );
    sound.playPinPull();
  } else if (msg.event === 'weapon_drop') {
    spawnDroppedWeapon(
      d.weaponId,
      new THREE.Vector3(d.x, d.y || 0, d.z),
      d.ammo,
      d.reserve,
      d.id,
      false,
      (typeof d.vx === 'number') ? { x: d.vx, y: d.vy, z: d.vz } : null
    );
  } else if (msg.event === 'weapon_pickup') {
    removeDroppedWeaponById(d.id);
  } else if (msg.event === 'new_round') {
    roundNum = d.roundNum ?? roundNum;
    scoreCT = d.scoreCT ?? scoreCT;
    scoreT = d.scoreT ?? scoreT;
    bomb.targetSite = d.targetSite || 'A';
    startNewRound(false);
  }
});

// ================== ROUND & BOMB UPDATE ==================
function updateRoundAndBomb(dt) {
  if (matchOver) return;
  if (roundPhase === 'freeze') {
    roundTimer -= dt;
    if (roundTimer <= 0) {
      roundPhase = 'live';
      roundTimer = ROUND_LIVE_TIME;
      addChat('SYS', 'GO GO GO!', 'SYS');
    }
    return;
  }

  if (roundPhase === 'ended') {
    roundTimer -= dt;
    // Host starts the next round and broadcasts new_round; guests wait briefly for host (1.2s failsafe) so both reset together
    if (!net.connected || net.isHost) {
      if (roundTimer <= 0) startNewRound(true);
    } else if (roundTimer <= -1.2) {
      startNewRound(true);
    }
    return;
  }

  if (bomb.state === 'planted') {
    bomb.timer -= dt;
    // Accelerating C4 beep + blinking red LED
    const interval = bomb.timer < 6 ? 0.16 : bomb.timer < 15 ? 0.35 : bomb.timer < 28 ? 0.65 : 1.0;
    bomb.beepAccum += dt;
    if (bomb.beepAccum >= interval) {
      bomb.beepAccum = 0;
      sound.playBombBeep(bomb.timer < 10);
      c4Led.material.color.setHex(0xffffff);
      setTimeout(() => c4Led.material.color.setHex(0xff1e1e), 90);
    }
    if (bomb.timer <= 0) {
      bomb.timer = 0;
      bomb.state = 'exploded';
      c4Group.visible = false;
      vfx.triggerExplosion(bomb.pos);
      sound.playExplosion();
      const flash = $('damage-flash');
      flash.style.opacity = '1';
      setTimeout(() => (flash.style.opacity = '0'), 550);
      endRound('T', 'Target successfully destroyed!');
    }
  } else if (roundPhase === 'live') {
    roundTimer -= dt;
    if (roundTimer <= 0) {
      roundTimer = 0;
      endRound('CT', 'Round time expired — bomb not planted!');
    }
  }
}

// ================== SMART TWO-LAYER A* BOT NAVIGATION ==================
const NAV_STEP = 2.5;
let navNodes = [];
let navCols = 0;
let navRows = 0;
let navOriginX = 0;
let navOriginZ = 0;
let navGridLookup = []; // [layer][cellIdx] -> nodeIndex or -1

function isBodyClearAt(x, y, z, radius = 0.52, height = 1.78) {
  const lim = MAP_HALF - 1.3 - radius;
  if (x < -lim || x > lim || z < -lim || z > lim) return false;
  for (let i = 0; i < COLLIDERS.length; i++) {
    const b = COLLIDERS[i];
    if (b.maxY <= y + 0.58 || b.minY >= y + height) continue;
    const cx = Math.max(b.minX, Math.min(x, b.maxX));
    const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dz * dz < radius * radius) return false;
  }
  return true;
}

function canStepBetween(ax, ay, az, bx, bz) {
  let curY = ay;
  const sub = 4;
  for (let i = 1; i <= sub; i++) {
    const t = i / sub;
    const sx = ax + (bx - ax) * t;
    const sz = az + (bz - az) * t;
    const sy = getFloorHeight(sx, sz, 0.22, curY);
    if (sy - curY > 0.65) return false;  // too steep upward
    if (curY - sy > 0.9) return false;   // avoid dropping off ledges/bridges
    if (!isBodyClearAt(sx, sy, sz, 0.45, 1.78)) return false;
    curY = sy;
  }
  return true;
}

function buildBotNavGraph() {
  navNodes = [];
  navOriginX = -MAP_HALF + 1.5;
  navOriginZ = -MAP_HALF + 1.5;
  const span = (MAP_HALF - 1.5) * 2;
  navCols = Math.floor(span / NAV_STEP) + 1;
  navRows = Math.floor(span / NAV_STEP) + 1;
  const totalCells = navCols * navRows;
  navGridLookup = [new Int32Array(totalCells).fill(-1), new Int32Array(totalCells).fill(-1)];

  for (let r = 0; r < navRows; r++) {
    for (let c = 0; c < navCols; c++) {
      const x = navOriginX + c * NAV_STEP;
      const z = navOriginZ + r * NAV_STEP;
      const cellIdx = r * navCols + c;

      // Layer 0: Ground / underpass / stairs bottom
      const y0 = getFloorHeight(x, z, 0.22, 0.2);
      if (isBodyClearAt(x, y0, z, 0.5, 1.78)) {
        const clearance = isBodyClearAt(x, y0, z, 0.95, 1.78) ? 0 : (isBodyClearAt(x, y0, z, 0.68, 1.78) ? 0.55 : 1.25);
        navGridLookup[0][cellIdx] = navNodes.length;
        navNodes.push({ id: navNodes.length, c, r, layer: 0, x, y: y0, z, clearance, adj: [] });
      }

      // Layer 1: Upper deck / Overpass bridge (only when meaningfully above layer 0)
      const y1 = getFloorHeight(x, z, 0.22, 3.3);
      if (y1 >= 1.2 && Math.abs(y1 - y0) > 1.0 && isBodyClearAt(x, y1, z, 0.5, 1.78)) {
        const clearance = isBodyClearAt(x, y1, z, 0.95, 1.78) ? 0 : (isBodyClearAt(x, y1, z, 0.68, 1.78) ? 0.55 : 1.25);
        navGridLookup[1][cellIdx] = navNodes.length;
        navNodes.push({ id: navNodes.length, c, r, layer: 1, x, y: y1, z, clearance, adj: [] });
      }
    }
  }

  // Connect adjacent nodes (cardinals + safe diagonals across BOTH elevation layers!)
  const dirs = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]
  ];
  for (const u of navNodes) {
    for (const [dc, dr, distMult] of dirs) {
      const nc = u.c + dc;
      const nr = u.r + dr;
      if (nc < 0 || nc >= navCols || nr < 0 || nr >= navRows) continue;
      const nCell = nr * navCols + nc;
      for (const nl of [0, 1]) {
        const vId = navGridLookup[nl][nCell];
        if (vId < 0) continue;
        const v = navNodes[vId];
        if (Math.abs(v.y - u.y) > 1.6) continue;
        if (!canStepBetween(u.x, u.y, u.z, v.x, v.z)) continue;
        const cost = NAV_STEP * distMult + Math.abs(v.y - u.y) * 0.4 + v.clearance;
        u.adj.push({ to: vId, cost });
      }
    }
  }
}

buildBotNavGraph();

function findNearestNavNode(pos) {
  let bestId = -1;
  let bestScore = Infinity;
  const c0 = Math.max(0, Math.min(navCols - 1, Math.round((pos.x - navOriginX) / NAV_STEP)));
  const r0 = Math.max(0, Math.min(navRows - 1, Math.round((pos.z - navOriginZ) / NAV_STEP)));
  const py = pos.y ?? 0;

  for (let rad = 0; rad <= 5; rad++) {
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        if (rad > 0 && Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
        const c = c0 + dc;
        const r = r0 + dr;
        if (c < 0 || c >= navCols || r < 0 || r >= navRows) continue;
        const cellIdx = r * navCols + c;
        for (let l = 0; l < 2; l++) {
          const nid = navGridLookup[l][cellIdx];
          if (nid < 0) continue;
          const n = navNodes[nid];
          const horiz = Math.hypot(n.x - pos.x, n.z - pos.z);
          const vert = Math.abs(n.y - py);
          // Heavily prefer matching floor layer (under vs over Overpass bridge!)
          const score = horiz + vert * 5.0;
          if (score < bestScore) {
            bestScore = score;
            bestId = nid;
          }
        }
      }
    }
    if (bestId >= 0 && bestScore < 4.5) break;
  }
  return bestId;
}

function findBotPath(startPos, goalPos) {
  if (navNodes.length === 0) return [{ x: goalPos.x, y: goalPos.y ?? 0, z: goalPos.z }];
  const startId = findNearestNavNode(startPos);
  const goalId = findNearestNavNode(goalPos);
  if (startId < 0 || goalId < 0) return [{ x: goalPos.x, y: goalPos.y ?? 0, z: goalPos.z }];
  if (startId === goalId) return [{ x: goalPos.x, y: goalPos.y ?? 0, z: goalPos.z }];

  const n = navNodes.length;
  const gScore = new Float32Array(n).fill(Infinity);
  const fScore = new Float32Array(n).fill(Infinity);
  const cameFrom = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const inOpen = new Uint8Array(n);
  const open = [startId];
  inOpen[startId] = 1;

  const goal = navNodes[goalId];
  gScore[startId] = 0;
  fScore[startId] = Math.hypot(goal.x - navNodes[startId].x, goal.z - navNodes[startId].z) + Math.abs(goal.y - navNodes[startId].y) * 1.2;

  let bestReached = startId;
  let bestHeuristic = fScore[startId];
  let iters = 0;

  while (open.length > 0 && iters++ < 2500) {
    let bestOpenIdx = 0;
    let current = open[0];
    let bestF = fScore[current];
    for (let i = 1; i < open.length; i++) {
      const f = fScore[open[i]];
      if (f < bestF) {
        bestF = f;
        current = open[i];
        bestOpenIdx = i;
      }
    }

    if (current === goalId) {
      bestReached = goalId;
      break;
    }

    open.splice(bestOpenIdx, 1);
    inOpen[current] = 0;
    closed[current] = 1;

    const u = navNodes[current];
    const hu = Math.hypot(goal.x - u.x, goal.z - u.z) + Math.abs(goal.y - u.y) * 1.2;
    if (hu < bestHeuristic) {
      bestHeuristic = hu;
      bestReached = current;
    }

    for (const edge of u.adj) {
      const vId = edge.to;
      if (closed[vId]) continue;
      const tentativeG = gScore[current] + edge.cost;
      if (tentativeG < gScore[vId]) {
        cameFrom[vId] = current;
        gScore[vId] = tentativeG;
        const v = navNodes[vId];
        fScore[vId] = tentativeG + Math.hypot(goal.x - v.x, goal.z - v.z) + Math.abs(goal.y - v.y) * 1.2;
        if (!inOpen[vId]) {
          open.push(vId);
          inOpen[vId] = 1;
        }
      }
    }
  }

  const out = [];
  let cur = bestReached;
  while (cur >= 0) {
    const node = navNodes[cur];
    out.push({ x: node.x, y: node.y, z: node.z });
    if (cur === startId) break;
    cur = cameFrom[cur];
  }
  out.reverse();
  if (out.length > 1) out.shift(); // skip start cell we're already standing on
  if (bestReached === goalId && out.length > 0) {
    out.push({ x: goalPos.x, y: goalPos.y ?? goal.y, z: goalPos.z });
  }
  return out;
}

function pickRandomReachableGoal() {
  if (navNodes.length > 0 && Math.random() < 0.72) {
    const n = navNodes[Math.floor(Math.random() * navNodes.length)];
    return { x: n.x, y: n.y, z: n.z };
  }
  const wp = WAYPOINTS[Math.floor(Math.random() * WAYPOINTS.length)];
  return { x: wp.x, y: wp.y ?? 0, z: wp.z };
}

// ================== AI BOT UPDATE ==================
function updateBots(dt) {
  if (roundPhase === 'freeze') {
    for (const bot of entities.values()) {
      if (!bot.isBot || bot.banned || !bot.alive) continue;
      bot.model.group.position.set(bot.pos.x, bot.visualY ?? bot.pos.y, bot.pos.z);
      animateCharacter(bot.model, {
        targetYaw: bot.yaw,
        pitch: 0,
        speed: 0,
        moveVx: 0,
        moveVz: 0,
        weaponId: bot.weapon,
        dt,
        time: animClock,
        crouch: false,
        grounded: true,
        spinAngle: null
      });
      bot.model.head.scale.setScalar(player.activeCheats.has('bighead') ? 2.2 : 1);
      if (bot.model.bombPack) {
        bot.model.bombPack.visible = bomb.state === 'carried' && bomb.carrierId === bot.id;
      }
    }
    return;
  }
  for (const bot of entities.values()) {
    if (!bot.isBot || bot.banned || !bot.alive) continue;

    // Skip firing if blinded by a flashbang!
    if ((bot.flashTimer || 0) > 0) {
      bot.flashTimer -= dt;
      continue;
    }

    // Auto-pickup dropped C4 for T bots
    if (bot.team === 'T' && bomb.state === 'dropped') {
      if (Math.hypot(bot.pos.x - bomb.pos.x, bot.pos.z - bomb.pos.z) < 2.2) {
        bomb.state = 'carried';
        bomb.carrierId = bot.id;
        c4Group.visible = false;
        addChat('SYS', `[C4] ${bot.name} picked up the bomb.`, 'WARN');
      }
    }

    const eye = new THREE.Vector3(bot.pos.x, bot.pos.y + 1.55, bot.pos.z);

    // Find closest visible enemy
    let target = null;
    let targetDist = 999;
    const candidates = [];
    if (player.alive && !player.banned && player.team !== bot.team) {
      candidates.push({ id: 'local', name: player.name, team: player.team, pos: player.pos, isLocal: true });
    }
    for (const o of entities.values()) {
      if (o.id !== bot.id && o.alive && !o.banned && o.team !== bot.team) {
        candidates.push({ id: o.id, name: o.name, team: o.team, pos: o.pos, ent: o });
      }
    }

    for (const c of candidates) {
      const to = new THREE.Vector3(c.pos.x - eye.x, (c.pos.y + 1.25) - eye.y, c.pos.z - eye.z);
      const d = to.length();
      if (d > 58 || d >= targetDist) continue;
      const dir = to.clone().divideScalar(d);
      const wallD = raycastMap(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, d);
      if (wallD >= d - 0.5 && !isBlockedBySmoke(eye, c.pos)) {
        targetDist = d;
        target = { ...c, dir };
      }
    }

    // Track last seen enemy position so bots push/hold angles smartly after LOS breaks
    if (target) {
      bot.lastSeenPos = target.pos.clone();
      bot.lastSeenTimer = 3.5;
    } else if ((bot.lastSeenTimer || 0) > 0) {
      bot.lastSeenTimer -= dt;
      if (bot.lastSeenTimer <= 0) bot.lastSeenPos = null;
    }

    // Movement
    let moveSpeed = 5.4 * (WEAPONS[bot.weapon]?.moveMult ?? 1.0);
    if (bot.activeCheats.has('speedhack')) moveSpeed = 8.8;
    let moveVec = new THREE.Vector3();

    const isCarrier = bomb.state === 'carried' && bomb.carrierId === bot.id;
    const siteAt = getSiteAt(bot.pos);
    const distToPlanted = bomb.state === 'planted' ? Math.hypot(bot.pos.x - bomb.pos.x, bot.pos.z - bomb.pos.z) : 999;

    // Bomb planting AI for T carrier
    if (isCarrier && siteAt && !target && roundPhase === 'live') {
      botPlantProgress += dt;
      if (botPlantProgress >= PLANT_DURATION) {
        botPlantProgress = 0;
        plantBombAt(bot.pos, siteAt.id, bot.name);
      }
    }

    // Bomb defusing AI for CT bots
    const canBotDefuse = bot.team === 'CT' && bomb.state === 'planted' && distToPlanted < 2.6 && Math.abs(bot.pos.y - bomb.pos.y) < 1.6 && !target;
    if (canBotDefuse) {
      botDefuseProgress += dt;
      const reqBotDefuse = bot.hasDefuseKit ? DEFUSE_KIT_DURATION : DEFUSE_DURATION;
      if (botDefuseProgress >= reqBotDefuse) {
        botDefuseProgress = 0;
        bomb.state = 'defused';
        c4Group.visible = false;
        endRound('CT', `Bomb defused by ${bot.name}!`);
        return;
      }
    } else if (target) {
      bot.yaw = Math.atan2(-target.dir.x, -target.dir.z);
      bot.strafeTimer -= dt;
      if (bot.strafeTimer <= 0) { bot.strafeTimer = 0.85 + Math.random() * 0.9; bot.strafeDir *= -1; }
      const right = new THREE.Vector3(-target.dir.z, 0, target.dir.x);
      // Check wall clearance before strafing sideways so bots don't pin themselves against walls
      const strafeCheckDir = right.clone().multiplyScalar(bot.strafeDir);
      const waist = new THREE.Vector3(bot.pos.x, bot.pos.y + 1.0, bot.pos.z);
      if (raycastMap(waist.x, waist.y, waist.z, strafeCheckDir.x, 0, strafeCheckDir.z, 1.8) < 1.5) {
        bot.strafeDir *= -1;
      }
      moveVec.addScaledVector(right, bot.strafeDir * moveSpeed * 0.65);

      // Shoot
      bot.fireCd -= dt;
      if (bot.fireCd <= 0) {
        const hasAimbot = bot.activeCheats.has('aimbot');
        const hasNoRecoil = bot.activeCheats.has('norecoil');
        const w = WEAPONS[bot.weapon];
        bot.fireCd = ((bot.weapon === 'm11' || bot.weapon === 'p90') ? 0.14 : (hasAimbot ? 0.24 : 0.48)) + Math.random() * ((bot.weapon === 'm11' || bot.weapon === 'p90') ? 0.1 : 0.35);

        const hitChance = hasAimbot ? 0.82 : (hasNoRecoil ? 0.52 : 0.3);
        const hs = Math.random() < (hasAimbot ? 0.68 : 0.16);
        let dmg = Math.round(w.dmg * (w.pellets ? Math.max(1, Math.round(w.pellets * 0.48)) : 1) * (hs ? 1.8 : 0.72));
        if (w.falloffStart !== undefined && targetDist > w.falloffStart) {
          const t = Math.min(1, (targetDist - w.falloffStart) / (w.falloffEnd - w.falloffStart));
          dmg = Math.max(1, Math.round(dmg * (1 - t * (1 - (w.minFalloff ?? 0.3)))));
        }
        const endPos = new THREE.Vector3(target.pos.x, target.pos.y + 1.3, target.pos.z);

        spawnTracer(eye, endPos, hasAimbot ? 0xff5555 : 0xffdf66);
        playSpatialShot(bot.weapon, eye, 0.36);
        if (bot.team !== player.team && bot.weapon !== 'knife') {
          bot.radarRevealUntil = performance.now() + 2200;
          bot.radarShotX = bot.pos.x;
          bot.radarShotZ = bot.pos.z;
        }

        if (hasAimbot) { bot.snaps++; bot.susScore += 4.5; }
        if (bot.activeCheats.has('wallhack')) bot.susScore += 1.5;

        if (Math.random() < hitChance) {
          if (target.isLocal) {
            const sus = hasAimbot || bot.activeCheats.has('spinbot') || (bot.activeCheats.has('wallhack') && hs);
            damageLocal(dmg, bot.name, bot.id, bot.team, bot.weapon, hs, sus);
          } else if (target.ent) {
            damageEntity(target.ent, dmg, bot, bot.weapon, hs);
          }
        }
      }
      bot.stuckTimer = 0;
      bot.lastStuckPos = bot.pos.clone();
    } else {
      // Smart objective-aware A* navigation
      let goal = bot.targetWp;
      let goalKey = `wp_${Math.round(goal.x)}_${Math.round(goal.z)}`;
      if (bomb.state === 'planted') {
        goal = { x: bomb.pos.x, y: bomb.pos.y, z: bomb.pos.z };
        goalKey = 'planted';
      } else if (isCarrier) {
        goal = BOMB_SITES[bomb.targetSite];
        goalKey = `site_${bomb.targetSite}`;
      } else if (bot.team === 'T' && bomb.state === 'dropped') {
        goal = { x: bomb.pos.x, y: bomb.pos.y, z: bomb.pos.z };
        goalKey = 'dropped';
      } else if (bot.lastSeenPos) {
        goal = { x: bot.lastSeenPos.x, y: bot.lastSeenPos.y, z: bot.lastSeenPos.z };
        goalKey = `seen_${Math.round(goal.x)}_${Math.round(goal.z)}`;
      }

      const distToGoal = Math.hypot(goal.x - bot.pos.x, goal.z - bot.pos.z);
      if (distToGoal < 2.2 && Math.abs((goal.y ?? bot.pos.y) - bot.pos.y) < 1.6) {
        if (bot.lastSeenPos && goalKey.startsWith('seen_')) {
          bot.lastSeenPos = null;
          bot.lastSeenTimer = 0;
        } else if (!isCarrier && bomb.state !== 'planted' && !(bot.team === 'T' && bomb.state === 'dropped')) {
          bot.targetWp = pickRandomReachableGoal();
          bot.path = [];
          bot.lastGoalKey = '';
          bot.stuckCount = 0;
        }
      } else {
        bot.repathTimer = (bot.repathTimer || 0) - dt;
        if (!bot.path || bot.path.length === 0 || bot.lastGoalKey !== goalKey || bot.repathTimer <= 0) {
          bot.path = findBotPath(bot.pos, goal);
          bot.pathIdx = 0;
          bot.lastGoalKey = goalKey;
          bot.repathTimer = 2.6 + Math.random() * 1.4;
        }

        // Advance along A* path waypoints
        while (bot.pathIdx < bot.path.length - 1) {
          const wp = bot.path[bot.pathIdx];
          if (Math.hypot(wp.x - bot.pos.x, wp.z - bot.pos.z) < 1.55 && Math.abs((wp.y ?? bot.pos.y) - bot.pos.y) < 1.35) {
            bot.pathIdx++;
          } else {
            break;
          }
        }

        if ((bot.unstuckTimer || 0) > 0) {
          // Execute smart lateral sidestep away from obstacle
          bot.unstuckTimer -= dt;
          moveVec.copy(bot.unstuckVec).multiplyScalar(moveSpeed * 0.9);
          bot.yaw = Math.atan2(-moveVec.x, -moveVec.z);
        } else {
          const steer = bot.path[bot.pathIdx] || goal;
          const dx = steer.x - bot.pos.x;
          const dz = steer.z - bot.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.15) {
            bot.yaw = Math.atan2(-dx, -dz);
            moveVec.set((dx / d) * moveSpeed, 0, (dz / d) * moveSpeed);

            // Light front-whisker steering around crate/corner lips
            const waist = new THREE.Vector3(bot.pos.x, bot.pos.y + 1.0, bot.pos.z);
            const fwdX = dx / d, fwdZ = dz / d;
            if (raycastMap(waist.x, waist.y, waist.z, fwdX, 0, fwdZ, 1.45) < 1.2) {
              const leftX = -fwdZ, leftZ = fwdX;
              const lClr = raycastMap(waist.x, waist.y, waist.z, leftX, 0, leftZ, 3.2);
              const rClr = raycastMap(waist.x, waist.y, waist.z, -leftX, 0, -leftZ, 3.2);
              const side = lClr >= rClr ? 1 : -1;
              moveVec.set((fwdX * 0.35 + leftX * side * 0.9) * moveSpeed, 0, (fwdZ * 0.35 + leftZ * side * 0.9) * moveSpeed);
            }
          }
        }

        // Stuck detection & automatic recovery
        bot.stuckTimer = (bot.stuckTimer || 0) + dt;
        if (!bot.lastStuckPos) bot.lastStuckPos = bot.pos.clone();
        if (bot.stuckTimer >= 0.55) {
          const moved = Math.hypot(bot.pos.x - bot.lastStuckPos.x, bot.pos.z - bot.lastStuckPos.z);
          bot.stuckTimer = 0;
          bot.lastStuckPos.copy(bot.pos);
          if (moved < 0.45 && moveVec.lengthSq() > 0.5) {
            bot.stuckCount = (bot.stuckCount || 0) + 1;
            const waist = new THREE.Vector3(bot.pos.x, bot.pos.y + 1.0, bot.pos.z);
            const fwdX = -Math.sin(bot.yaw), fwdZ = -Math.cos(bot.yaw);
            const lX = -fwdZ, lZ = fwdX;
            const lClr = raycastMap(waist.x, waist.y, waist.z, lX, 0, lZ, 4.0);
            const rClr = raycastMap(waist.x, waist.y, waist.z, -lX, 0, -lZ, 4.0);
            const side = (lClr >= rClr ? 1 : -1) * (bot.stuckCount % 2 === 0 ? -1 : 1);
            bot.unstuckVec = new THREE.Vector3(lX * side - fwdX * 0.35, 0, lZ * side - fwdZ * 0.35).normalize();
            bot.unstuckTimer = 0.55;
            bot.repathTimer = 0;
            if (bot.stuckCount >= 2 && !isCarrier && bomb.state !== 'planted') {
              bot.targetWp = pickRandomReachableGoal();
              bot.lastGoalKey = '';
              bot.path = [];
              bot.stuckCount = 0;
            }
          } else {
            bot.stuckCount = Math.max(0, (bot.stuckCount || 0) - 1);
          }
        }
      }
    }

    // Soft bot-to-bot separation so teammates don't body-block each other in doorways/stairs
    for (const o of entities.values()) {
      if (o.id === bot.id || !o.isBot || !o.alive || o.banned) continue;
      if (Math.abs(o.pos.y - bot.pos.y) > 1.4) continue;
      const sx = bot.pos.x - o.pos.x;
      const sz = bot.pos.z - o.pos.z;
      const sd = Math.hypot(sx, sz);
      if (sd > 0.01 && sd < 1.25) {
        const push = (1.25 - sd) * 3.8;
        moveVec.x += (sx / sd) * push;
        moveVec.z += (sz / sd) * push;
      }
    }

    bot.pos.x += moveVec.x * dt;
    bot.pos.z += moveVec.z * dt;
    resolveCircleCollisions(bot.pos, 0.45, 1.8);
    bot.pos.y = getFloorHeight(bot.pos.x, bot.pos.z, 0.45, bot.pos.y);
    if (bot.visualY === undefined) bot.visualY = bot.pos.y;
    bot.visualY += (bot.pos.y - bot.visualY) * Math.min(1, dt * 15);

    // Update 3D model with smooth turning, knee-jointed stride & lean!
    const isSpinning = bot.activeCheats.has('spinbot');
    if (isSpinning) {
      bot.spinAngle += dt * 15;
      bot.spinTicks++;
      bot.susScore += dt * 14;
    }
    bot.model.group.position.set(bot.pos.x, bot.visualY, bot.pos.z);
    animateCharacter(bot.model, {
      targetYaw: bot.yaw,
      pitch: bot.pitch || 0,
      speed: moveVec.length(),
      moveVx: moveVec.x,
      moveVz: moveVec.z,
      weaponId: bot.weapon,
      dt,
      time: animClock,
      crouch: false,
      grounded: true,
      spinAngle: isSpinning ? bot.spinAngle : null
    });
    bot.model.head.scale.setScalar(player.activeCheats.has('bighead') ? 2.2 : 1);
    if (bot.model.bombPack) {
      bot.model.bombPack.visible = bomb.state === 'carried' && bomb.carrierId === bot.id;
    }
  }
}

// ================== PLAYER UPDATE ==================
function updatePlayer(dt) {
  if (!player.alive) {
    // Full CS-style teammate spectating (1st-person or 3rd-person, cycle with A/D or arrows!)
    isScoped = false;
    $('awp-scope').classList.add('hidden');
    const mates = getLivingByTeam(player.team).filter(e => e.id !== 'local');
    const pool = mates.length > 0 ? mates : Array.from(entities.values()).filter(e => e.alive && !e.banned);
    const target = pool.find(e => e.id === spectateId) || pool[0];
    if (target) {
      spectateId = target.id;
      for (const ent of entities.values()) {
        if (ent.alive && !ent.banned && ent.model) ent.model.group.visible = true;
      }
      const hasC4 = bomb.state === 'carried' && bomb.carrierId === target.id;
      $('spectate-bar').classList.remove('hidden');
      $('spec-name').textContent = `${target.name}${hasC4 ? ' [C4]' : ''}`;
      $('spec-hp').textContent = `${Math.max(0, Math.round(target.hp))} HP`;
      $('spec-wpn').textContent = (target.weapon || 'ak47').toUpperCase();
      $('spec-mode-lbl').textContent = spectateFirstPerson ? '1st Person' : '3rd Person';

      if (spectateFirstPerson) {
        camera.position.set(target.pos.x, target.pos.y + 1.6, target.pos.z);
        camera.rotation.set(target.pitch || 0, target.yaw || 0, 0, 'YXZ');
        if (target.model) target.model.group.visible = false;
      } else {
        if (target.model) target.model.group.visible = true;
        const offset = new THREE.Vector3(0, 1.85, 4.4).applyEuler(new THREE.Euler(0, target.yaw || 0, 0, 'YXZ'));
        camera.position.set(target.pos.x + offset.x, target.pos.y + offset.y + 0.9, target.pos.z + offset.z);
        camera.lookAt(target.pos.x, target.pos.y + 1.35, target.pos.z);
      }
      vmGroup.visible = false;
    } else {
      $('spectate-bar').classList.add('hidden');
    }
    $('bomb-action-wrap').classList.add('hidden');
    return;
  }
  $('spectate-bar').classList.add('hidden');

  player.fireCd = Math.max(0, player.fireCd - dt);
  player.bloom = Math.max(0, player.bloom - dt * 0.08);
  player.vmKick = Math.max(0, player.vmKick - dt * 0.6);
  player.hitmarker = Math.max(0, player.hitmarker - dt);
  vmMuzzle.material.opacity = Math.max(0, vmMuzzle.material.opacity - dt * 16);

  if (player.reloading > 0) {
    player.reloading -= dt;
    if (player.reloading <= 0) {
      const w = WEAPONS[player.weapon];
      const need = w.mag - player.ammo[w.id];
      const take = Math.min(need, player.reserve[w.id]);
      player.ammo[w.id] += take;
      player.reserve[w.id] -= take;
    }
  }

  // Auto-pickup dropped C4 if Terrorist walks over it
  if (player.team === 'T' && bomb.state === 'dropped') {
    if (Math.hypot(player.pos.x - bomb.pos.x, player.pos.z - bomb.pos.z) < 2.1) {
      bomb.state = 'carried';
      bomb.carrierId = 'local';
      c4Group.visible = false;
      addChat('SYS', '[C4] You picked up the bomb! Reach Site A or B and hold [E] to plant.', 'WARN');
      if (net.connected) net.send({ type: 'round_event', event: 'pickup', data: { carrierId: net.id || 'local' } });
    }
  }

  // Plant / Defuse interaction with [E]
  const isLocalCarrier = bomb.state === 'carried' && bomb.carrierId === 'local';
  const siteHere = getSiteAt(player.pos);
  const canPlant = player.team === 'T' && isLocalCarrier && siteHere && roundPhase === 'live';
  const distToBomb = bomb.state === 'planted' ? Math.hypot(player.pos.x - bomb.pos.x, player.pos.z - bomb.pos.z) : 999;
  const canDefuse = player.team === 'CT' && bomb.state === 'planted' && distToBomb < 2.8 && roundPhase === 'planted';
  const holdingE = isBindDown('interact') && !browserOpen && !chatOpen && !trialActive && !scoreboardOpen && !settingsOpen;
  isBombInteractAvailable = !!(canPlant || canDefuse);

  const interactKey = formatKeyCode(userPrefs.binds.interact);
  if (canPlant) {
    $('bomb-action-wrap').classList.remove('hidden');
    $('bomb-action-label').textContent = `HOLD [${interactKey}] TO PLANT C4 (SITE ${siteHere.id})`;
    if (holdingE) {
      plantProgress += dt;
      plantSoundTimer -= dt;
      if (plantSoundTimer <= 0) { sound.playPlantKey(); plantSoundTimer = 0.25; }
      $('bomb-action-bar').classList.remove('hidden');
      $('bomb-action-fill').style.width = `${Math.min(100, (plantProgress / PLANT_DURATION) * 100)}%`;
      if (plantProgress >= PLANT_DURATION) {
        plantProgress = 0;
        addMoney(300, 'C4 Planted');
        plantBombAt(player.pos, siteHere.id, player.name);
      }
    } else {
      plantProgress = 0;
      $('bomb-action-bar').classList.add('hidden');
    }
  } else if (canDefuse) {
    const reqDefuse = player.hasDefuseKit ? DEFUSE_KIT_DURATION : DEFUSE_DURATION;
    $('bomb-action-wrap').classList.remove('hidden');
    $('bomb-action-label').textContent = player.hasDefuseKit ? `HOLD [${interactKey}] TO DEFUSE C4 (KIT ${DEFUSE_KIT_DURATION}s)` : `HOLD [${interactKey}] TO DEFUSE C4`;
    if (holdingE) {
      defuseProgress += dt;
      plantSoundTimer -= dt;
      if (plantSoundTimer <= 0) { sound.playDefuseTick(); plantSoundTimer = 0.45; }
      $('bomb-action-bar').classList.remove('hidden');
      $('bomb-action-fill').style.width = `${Math.min(100, (defuseProgress / reqDefuse) * 100)}%`;
      if (defuseProgress >= reqDefuse) {
        defuseProgress = 0;
        addMoney(500, 'C4 Defused');
        bomb.state = 'defused';
        c4Group.visible = false;
        if (net.connected) net.send({ type: 'round_event', event: 'defuse', data: { defuserName: player.name } });
        endRound('CT', `Bomb defused by ${player.name}!`);
      }
    } else {
      defuseProgress = 0;
      $('bomb-action-bar').classList.add('hidden');
    }
  } else {
    plantProgress = 0;
    defuseProgress = 0;
    const nearbyDrop = getNearbyDroppedWeapon();
    if (nearbyDrop && !browserOpen && !cheatMenuOpen && !chatOpen && !trialActive && !scoreboardOpen && !settingsOpen) {
      const dw = WEAPONS[nearbyDrop.item.weaponId];
      const isNade = GRENADE_IDS.includes(nearbyDrop.item.weaponId);
      $('bomb-action-wrap').classList.remove('hidden');
      $('bomb-action-bar').classList.add('hidden');
      $('bomb-action-label').textContent = nearbyDrop.ammoOnly
        ? `PRESS [${interactKey}] TO TAKE ${dw.name} AMMO`
        : isNade
          ? `PRESS [${interactKey}] TO PICK UP ${dw.name}`
          : nearbyDrop.swapWeaponId
            ? `PRESS [${interactKey}] TO SWAP ${WEAPONS[nearbyDrop.swapWeaponId].name} → ${dw.name} (${nearbyDrop.item.ammo}/${nearbyDrop.item.reserve})`
            : `PRESS [${interactKey}] TO PICK UP ${dw.name} (${nearbyDrop.item.ammo}/${nearbyDrop.item.reserve})`;
    } else {
      $('bomb-action-wrap').classList.add('hidden');
    }
  }

  const busyBomb = (canPlant || canDefuse) && holdingE;
  const canMove = roundPhase !== 'freeze' && !busyBomb && !browserOpen && !chatOpen && !trialActive && !scoreboardOpen && !settingsOpen;
  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  const move = new THREE.Vector3();

  if (canMove) {
    if (isBindDown('forward')) move.add(forward);
    if (isBindDown('back')) move.sub(forward);
    if (isBindDown('right')) move.add(right);
    if (isBindDown('left')) move.sub(right);
  }

  player.crouch = canMove && (userPrefs.crouchMode === 'toggle' ? crouchToggled : isBindDown('crouch'));
  if (!player.crouch) {
    // Stay crouched if uncrouching mid-air under a low ceiling (e.g. overpass bridge)
    const standCeil = getCeilingHeight(player.pos.x, player.pos.z, 0.45, player.pos.y, 1.25);
    if (standCeil < player.pos.y + 1.85) player.crouch = true;
  }
  crouchAmount += ((player.crouch ? 1 : 0) - crouchAmount) * Math.min(1, dt * 12);
  const walking = canMove && isBindDown('walk');
  const hasSpeed = player.activeCheats.has('speedhack');
  const baseSpeed = (player.crouch ? 3.8 : (walking ? 4.5 : 7.8)) * (WEAPONS[player.weapon]?.moveMult ?? 1.0);
  const maxSpeed = baseSpeed * (hasSpeed ? 1.8 : 1.0);

  const bhop = player.activeCheats.has('bhop');
  const curHoriz = Math.hypot(player.vel.x, player.vel.z);

  if (move.lengthSq() > 0) {
    move.normalize().multiplyScalar(maxSpeed);
    if (!player.grounded && bhop && curHoriz > maxSpeed) {
      // Preserve CS bhop momentum in the air while letting player steer toward move dir
      const targetDir = move.clone().normalize();
      const preservedSpeed = Math.min(18.5, curHoriz);
      player.vel.x = THREE.MathUtils.lerp(player.vel.x, targetDir.x * preservedSpeed, 3.2 * dt);
      player.vel.z = THREE.MathUtils.lerp(player.vel.z, targetDir.z * preservedSpeed, 3.2 * dt);
    } else {
      player.vel.x = THREE.MathUtils.lerp(player.vel.x, move.x, player.grounded ? 14 * dt : 4 * dt);
      player.vel.z = THREE.MathUtils.lerp(player.vel.z, move.z, player.grounded ? 14 * dt : 4 * dt);
    }
    if (player.grounded) {
      player.stepTimer -= dt;
      if (player.stepTimer <= 0) {
        if (player.crouch) {
          sound.playStep(0.38, 'stone', 'crouch');
          player.stepTimer = hasSpeed ? 0.36 : 0.56;
        } else if (walking) {
          sound.playStep(0.55, 'stone', 'walk');
          player.stepTimer = hasSpeed ? 0.30 : 0.46;
        } else {
          sound.playStep(1.0, 'stone', 'run');
          player.stepTimer = hasSpeed ? 0.20 : 0.34;
        }
      }
    }
  } else {
    player.vel.x = THREE.MathUtils.lerp(player.vel.x, 0, player.grounded ? 12 * dt : (bhop ? 0.6 * dt : 1.5 * dt));
    player.vel.z = THREE.MathUtils.lerp(player.vel.z, 0, player.grounded ? 12 * dt : (bhop ? 0.6 * dt : 1.5 * dt));
  }

  // Jump (fresh press required normally; hold Space to auto-bhop with SpacebarBhop.cfg!)
  const wantsJump = bhop ? isBindDown('jump') : jumpQueued;
  if (canMove && wantsJump && player.grounded) {
    player.vel.y = 7.4;
    player.grounded = false;
    jumpQueued = false;
    if (bhop && curHoriz > 1.0) {
      const boost = Math.min(18.5, curHoriz * 1.18) / curHoriz;
      player.vel.x *= boost;
      player.vel.z *= boost;
    }
  }
  if (!player.grounded) jumpQueued = false;

  // Gravity + buttery Source/CS2-style stair step smoothing (both going UP and DOWN!)
  const prevY = player.pos.y;
  const prevGrounded = player.grounded;
  const playerHeight = player.crouch ? 1.25 : 1.85;
  player.vel.y -= 21 * dt;

  // 1) Resolve horizontal motion at current height first (prevents overhead slabs from shoving you sideways)
  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;
  resolveCircleCollisions(player.pos, 0.45, playerHeight);

  // 2) Resolve vertical motion + ceiling collision (clean head bonk under the overpass bridge!)
  player.pos.y += player.vel.y * dt;
  if (player.vel.y > 0) {
    const ceil = getCeilingHeight(player.pos.x, player.pos.z, 0.45, prevY, playerHeight);
    if (player.pos.y + playerHeight > ceil) {
      player.pos.y = ceil - playerHeight;
      player.vel.y = 0;
    }
  }

  const floor = getFloorHeight(player.pos.x, player.pos.z, 0.45, player.pos.y);
  const stepDownDiff = prevY - floor;

  if (player.pos.y <= floor) {
    // Smooth camera vertically when stepping up a stair tread (no instant +0.5m teleport!)
    const dy = floor - prevY;
    if (prevGrounded && dy > 0.04 && dy <= 0.65) {
      stepSmoothY = Math.max(-0.65, Math.min(0.65, stepSmoothY - dy));
    }
    player.pos.y = floor;
    player.vel.y = 0;
    player.grounded = true;
  } else if (prevGrounded && !wantsJump && player.vel.y <= 0 && stepDownDiff > 0.04 && stepDownDiff <= 0.62) {
    // Sticky step-down: stay grounded across stair drops (prevents micro-falling & false landing thuds!)
    stepSmoothY = Math.max(-0.65, Math.min(0.65, stepSmoothY + stepDownDiff));
    player.pos.y = floor;
    player.vel.y = 0;
    player.grounded = true;
  } else {
    player.grounded = false;
  }
  stepSmoothY *= Math.exp(-15 * dt);
  if (Math.abs(stepSmoothY) < 0.002) stepSmoothY = 0;

  // Track Spinbot
  if (player.activeCheats.has('spinbot')) {
    player.spinAngle += dt * 16;
    player.spinTicks++;
    player.susScore += dt * 12;
  }

  // AIMBOT cheat (smoothly locks camera toward closest visible enemy head!)
  if (canMove && player.activeCheats.has('aimbot')) {
    const eye = new THREE.Vector3(player.pos.x, player.pos.y + 1.62, player.pos.z);
    let bestEnt = null;
    let bestDist = 80;
    for (const ent of entities.values()) {
      if (!ent.alive || ent.banned || ent.team === player.team) continue;
      const head = new THREE.Vector3(ent.pos.x, ent.pos.y + 1.68, ent.pos.z);
      const to = head.clone().sub(eye);
      const d = to.length();
      if (d >= bestDist) continue;
      const dir = to.clone().divideScalar(d);
      if (raycastMap(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, d) >= d - 0.45) {
        bestDist = d;
        bestEnt = head;
      }
    }
    if (bestEnt) {
      const dx = bestEnt.x - eye.x;
      const dy = bestEnt.y - eye.y;
      const dz = bestEnt.z - eye.z;
      const horiz = Math.hypot(dx, dz);
      player.yaw = Math.atan2(-dx, -dz);
      player.pitch = Math.atan2(dy, horiz);
    }
  }

  // TRIGGERBOT cheat (auto-fires when crosshair is on enemy!)
  if (canMove && player.activeCheats.has('triggerbot') && player.fireCd <= 0) {
    const { eye, dir } = getAimRay();
    const wDist = raycastMap(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, 95);
    for (const ent of entities.values()) {
      if (!ent.alive || ent.banned || ent.team === player.team) continue;
      const body = new THREE.Vector3(ent.pos.x, ent.pos.y + 1.25, ent.pos.z);
      const t = intersectSphere(eye, dir, body, 0.56);
      if (t !== null && t < wDist) {
        fireWeapon();
        break;
      }
    }
  }

  // Auto-fire for held trigger
  if (mouseDown && pointerLocked && WEAPONS[player.weapon].auto) {
    fireWeapon();
  }

  // Camera placement + figure-8 walk bob + turn sway + strafe bank + land dip + trauma shake
  const speedHoriz = Math.hypot(player.vel.x, player.vel.z);
  const moveFactor = Math.min(1, speedHoriz / 7.2);
  if (player.grounded && speedHoriz > 0.5) walkBob += dt * speedHoriz * 1.45;
  const bobY = player.grounded ? Math.abs(Math.sin(walkBob)) * -0.052 * moveFactor : 0;
  const bobX = player.grounded ? Math.sin(walkBob) * 0.032 * moveFactor : 0;

  // Landing thud dip when touching down from a jump
  if (player.grounded && !wasGrounded) {
    landDip = -0.095;
  }
  wasGrounded = player.grounded;
  landDip += (0 - landDip) * Math.min(1, dt * 10);

  // Smooth mouse turn lag / inertia sway
  let dYaw = player.yaw - prevYaw;
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;
  const dPitch = player.pitch - prevPitch;
  prevYaw = player.yaw;
  prevPitch = player.pitch;

  swayX += (Math.max(-0.08, Math.min(0.08, -dYaw * 0.65)) - swayX) * Math.min(1, dt * 12);
  swayY += (Math.max(-0.06, Math.min(0.06, -dPitch * 0.55)) - swayY) * Math.min(1, dt * 12);
  turnRoll += (Math.max(-0.1, Math.min(0.1, dYaw * 0.85)) - turnRoll) * Math.min(1, dt * 11);

  // Subtle CS strafe roll banking when holding left / right
  const strafeInput = canMove ? ((isBindDown('right') ? 1 : 0) - (isBindDown('left') ? 1 : 0)) : 0;
  const targetStrafe = -strafeInput * 0.022;
  strafeTilt += (targetStrafe - strafeTilt) * Math.min(1, dt * 10);

  const shake = vfx.trauma * vfx.trauma;
  const sx = (Math.random() - 0.5) * 0.08 * shake;
  const sy = (Math.random() - 0.5) * 0.08 * shake;

  const targetAds = (isAds && player.weapon === 'lh1' && player.reloading <= 0 && player.alive) ? 1 : 0;
  adsBlend = THREE.MathUtils.lerp(adsBlend, targetAds, Math.min(1, dt * 16));
  const bhopBoostFov = (bhop && speedHoriz > 8.5) ? Math.min(10, (speedHoriz - 8.5) * 1.1) : 0;
  const targetFov = (isScoped && player.weapon === 'awp')
    ? 26
    : THREE.MathUtils.lerp((hasSpeed ? 84 : 75) + bhopBoostFov, 50, adsBlend);
  camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 14));
  camera.updateProjectionMatrix();

  const eyeY = player.pos.y + stepSmoothY + THREE.MathUtils.lerp(1.62, 1.15, crouchAmount) + bobY + landDip * 0.55;
  const thirdP = player.activeCheats.has('thirdperson');
  if (thirdP) {
    const offset = new THREE.Vector3(0, 0.7, 3.6).applyEuler(new THREE.Euler(player.pitch * 0.6, player.yaw, 0, 'YXZ'));
    camera.position.set(player.pos.x + offset.x + sx, eyeY + offset.y + sy, player.pos.z + offset.z);
    camera.rotation.set(player.pitch * 0.85, player.yaw, 0, 'YXZ');
    localModel.group.visible = true;
    localModel.group.position.copy(player.pos);
    animateCharacter(localModel, {
      targetYaw: player.yaw,
      pitch: player.pitch,
      speed: speedHoriz,
      moveVx: player.vel.x,
      moveVz: player.vel.z,
      weaponId: player.weapon,
      dt,
      time: animClock,
      crouch: player.crouch,
      grounded: player.grounded,
      spinAngle: player.activeCheats.has('spinbot') ? player.spinAngle : null
    });
    vmGroup.visible = false;
  } else {
    camera.position.set(player.pos.x + bobX + sx, eyeY + sy, player.pos.z);
    camera.rotation.set(player.pitch + sy * 0.6, player.yaw + sx * 0.6, strafeTilt * 0.45, 'YXZ');
    localModel.group.visible = false;
    vmGroup.visible = !(isScoped && player.weapon === 'awp');
  }

  // Viewmodel recoil, figure-8 walk sway, turn lag, reload choreography, draw & knife slash
  drawAnim = Math.min(1, drawAnim + dt * 3.8);
  if (slashAnim > 0) {
    slashAnim += dt * 4.4;
    if (slashAnim >= 1) slashAnim = 0;
  }
  if (inspectAnim > 0) {
    if (player.reloading > 0 || isScoped || isAds || !player.alive) {
      inspectAnim = 0;
    } else {
      inspectAnim += dt / 3.4;
      if (inspectAnim >= 1) inspectAnim = 0;
    }
  }

  let reloadP = 0;
  const curW = WEAPONS[player.weapon];
  if (player.reloading > 0 && curW.reload > 0) {
    reloadP = Math.max(0, Math.min(1, 1 - (player.reloading / curW.reload)));
    if (reloadSfxStage === 0 && reloadP >= 0.22) { reloadSfxStage = 1; sound.playMagOut(); }
    if (reloadSfxStage === 1 && reloadP >= 0.68) { reloadSfxStage = 2; sound.playMagIn(); }
    if (reloadSfxStage === 2 && reloadP >= 0.78) { reloadSfxStage = 3; sound.playBoltRack(); }
  }

  const swayScale = 1 - adsBlend * 0.86;
  vmGroup.position.x = THREE.MathUtils.lerp(0.3 + bobX * 0.55, 0.0 + bobX * 0.08, adsBlend);
  vmGroup.position.z = THREE.MathUtils.lerp(-0.44 + player.vmKick, -0.30 + player.vmKick * 0.45, adsBlend);
  vmGroup.position.y = THREE.MathUtils.lerp(-0.24 + player.vmKick * 0.35 + bobY * 0.55, -0.072 + player.vmKick * 0.1 + bobY * 0.08, adsBlend);
  vm.animate({
    reloadP,
    isReloading: player.reloading > 0,
    kick: player.vmKick * (1 - adsBlend * 0.5),
    drawP: drawAnim,
    slashP: slashAnim,
    inspectP: inspectAnim,
    swayX: swayX * swayScale,
    swayY: swayY * swayScale,
    turnRoll: turnRoll * swayScale,
    strafeTilt: strafeTilt * 1.6 * swayScale,
    landDip: landDip * 0.45 * swayScale,
    breath: Math.sin(animClock * 1.9) * swayScale
  });

  // Send state to multiplayer server
  const now = performance.now();
  if (net.connected && now - lastPingSend > 2000) {
    lastPingSend = now;
    net.send({ type: 'ping', ts: now });
  }
  if (net.connected && now - lastStateSend > 55) {
    lastStateSend = now;
    const jitter = player.activeCheats.has('fakelag') ? (Math.random() - 0.5) * 1.6 : 0;
    net.send({
      type: 'state',
      ping: player.ping,
      state: {
        x: player.pos.x + jitter,
        y: player.pos.y,
        z: player.pos.z + jitter,
        yaw: player.yaw,
        pitch: player.pitch,
        hp: player.hp,
        armor: player.armor,
        alive: player.alive,
        weapon: player.weapon
      },
      stats: {
        kills: player.kills,
        deaths: player.deaths,
        headshots: player.headshots,
        susScore: player.susScore,
        snaps: player.snaps,
        prefires: player.prefires,
        spinTicks: player.spinTicks
      },
      activeCheats: Array.from(player.activeCheats)
    });
  }
}

// ================== 2D ESP, CROSSHAIR & RADAR ==================
function drawEspAndCrosshair() {
  const w = espCanvas.width;
  const h = espCanvas.height;
  espCtx.clearRect(0, 0, w, h);
  if (!inGame) return;

  const hasWallhack = player.activeCheats.has('wallhack');
  const hasChams = player.activeCheats.has('chams');

  if (hasWallhack || hasChams) {
    for (const ent of entities.values()) {
      if (!ent.alive || ent.banned || ent.team === player.team) continue;

      const feet = new THREE.Vector3(ent.pos.x, ent.pos.y, ent.pos.z).project(camera);
      const head = new THREE.Vector3(ent.pos.x, ent.pos.y + 1.92, ent.pos.z).project(camera);
      if (feet.z > 1 || head.z > 1 || feet.z < -1 || head.z < -1) continue;

      const fx = (feet.x * 0.5 + 0.5) * w;
      const fy = (-feet.y * 0.5 + 0.5) * h;
      const hy = (-head.y * 0.5 + 0.5) * h;
      const boxH = Math.max(12, Math.abs(fy - hy));
      const boxW = boxH * 0.56;
      const bx = fx - boxW / 2;
      const by = hy;

      if (hasWallhack) {
        espCtx.strokeStyle = '#ff2a55';
        espCtx.lineWidth = 2;
        espCtx.strokeRect(bx, by, boxW, boxH);

        // HP bar
        const hpRatio = Math.max(0, ent.hp / 100);
        espCtx.fillStyle = '#000';
        espCtx.fillRect(bx - 6, by, 4, boxH);
        espCtx.fillStyle = hpRatio > 0.5 ? '#39ff14' : '#ffaa00';
        espCtx.fillRect(bx - 5, by + boxH * (1 - hpRatio), 2, boxH * hpRatio);

        // Name & distance
        const dist = Math.round(player.pos.distanceTo(ent.pos));
        espCtx.font = 'bold 11px Courier New';
        espCtx.fillStyle = '#fff';
        espCtx.textAlign = 'center';
        espCtx.fillText(`${ent.name} [${dist}m]`, fx, by - 4);
      }

      if (hasChams) {
        // Neon skeleton overlay
        espCtx.strokeStyle = '#00ffff';
        espCtx.lineWidth = 2;
        espCtx.beginPath();
        const headR = boxW * 0.24;
        espCtx.arc(fx, by + headR * 1.15, headR, 0, Math.PI * 2);
        // Spine
        espCtx.moveTo(fx, by + headR * 2.15);
        espCtx.lineTo(fx, by + boxH * 0.62);
        // Arms
        espCtx.moveTo(fx - boxW * 0.35, by + boxH * 0.35);
        espCtx.lineTo(fx + boxW * 0.35, by + boxH * 0.35);
        // Legs
        espCtx.moveTo(fx, by + boxH * 0.62);
        espCtx.lineTo(fx - boxW * 0.26, fy);
        espCtx.moveTo(fx, by + boxH * 0.62);
        espCtx.lineTo(fx + boxW * 0.26, fy);
        espCtx.stroke();
      }
    }
  }

  // Dynamic CS Crosshair (hidden while aiming down LH1 physical iron sights!)
  const cx = w / 2;
  const cy = h / 2;
  if (adsBlend < 0.6) {
    const gap = userPrefs.chGap + (player.activeCheats.has('norecoil') ? 0 : player.bloom * 180);
    const len = userPrefs.chSize;
    espCtx.strokeStyle = userPrefs.chColor;
    espCtx.lineWidth = 2;
    espCtx.beginPath();
    espCtx.moveTo(cx - gap - len, cy); espCtx.lineTo(cx - gap, cy);
    espCtx.moveTo(cx + gap, cy); espCtx.lineTo(cx + gap + len, cy);
    espCtx.moveTo(cx, cy - gap - len); espCtx.lineTo(cx, cy - gap);
    espCtx.moveTo(cx, cy + gap); espCtx.lineTo(cx, cy + gap + len);
    espCtx.stroke();
  }

  // Hitmarker X
  if (player.hitmarker > 0) {
    espCtx.strokeStyle = player.hitmarkerHs ? '#ff3c3c' : '#fff';
    espCtx.lineWidth = 2.5;
    const s = 9;
    espCtx.beginPath();
    espCtx.moveTo(cx - s, cy - s); espCtx.lineTo(cx - 3, cy - 3);
    espCtx.moveTo(cx + s, cy - s); espCtx.lineTo(cx + 3, cy - 3);
    espCtx.moveTo(cx - s, cy + s); espCtx.lineTo(cx - 3, cy + 3);
    espCtx.moveTo(cx + s, cy + s); espCtx.lineTo(cx + 3, cy + 3);
    espCtx.stroke();
  }
}

// Pre-bake exact top-down minimap texture from MAP_BOXES (zero per-frame geometry cost!)
const MINIMAP_RES = 512;
const minimapCanvas = document.createElement('canvas');
minimapCanvas.width = MINIMAP_RES;
minimapCanvas.height = MINIMAP_RES;
const mmCtx = minimapCanvas.getContext('2d');

function bakeTopDownMinimap() {
  const s = MINIMAP_RES / (MAP_HALF * 2);
  const toX = (wx) => (wx + MAP_HALF) * s;
  const toY = (wz) => (wz + MAP_HALF) * s;

  // Walkable desert ground base
  mmCtx.fillStyle = '#c8ae82';
  mmCtx.fillRect(0, 0, MINIMAP_RES, MINIMAP_RES);

  // Subtle tile grid so motion reads crisply
  mmCtx.strokeStyle = 'rgba(70, 52, 28, 0.14)';
  mmCtx.lineWidth = 1;
  const step = 8 * s;
  for (let i = 0; i <= MINIMAP_RES; i += step) {
    mmCtx.beginPath(); mmCtx.moveTo(i, 0); mmCtx.lineTo(i, MINIMAP_RES); mmCtx.stroke();
    mmCtx.beginPath(); mmCtx.moveTo(0, i); mmCtx.lineTo(MINIMAP_RES, i); mmCtx.stroke();
  }

  // Faint shaded footprint under enclosed B Tunnels / Suicide roof so lanes stay readable
  for (const b of MAP_BOXES) {
    if (b.type !== 'roof') continue;
    mmCtx.fillStyle = 'rgba(55, 42, 28, 0.24)';
    mmCtx.fillRect(toX(b.x - b.w / 2), toY(b.z - b.d / 2), b.w * s, b.d * s);
  }

  // Walkable raised platforms (A Site Plat, A Ramp, Short A, Upper Level decks!)
  for (const b of MAP_BOXES) {
    if (b.type !== 'plat' && b.type !== 'bridge') continue;
    const x = toX(b.x - b.w / 2), y = toY(b.z - b.d / 2), w = b.w * s, h = b.d * s;
    mmCtx.fillStyle = b.type === 'bridge' ? '#9e8f77' : '#e0cca3';
    mmCtx.fillRect(x, y, w, h);
    mmCtx.strokeStyle = b.type === 'bridge' ? '#ff7a1a' : '#6f5a3d';
    mmCtx.lineWidth = b.type === 'bridge' ? 2 : 1.5;
    mmCtx.strokeRect(x, y, w, h);
  }

  // Subtle orange crossing arrow on the Overpass Bridge
  for (const b of MAP_BOXES) {
    if (b.type !== 'bridge') continue;
    const cx = toX(b.x), cy = toY(b.z);
    mmCtx.strokeStyle = '#ff7a1a';
    mmCtx.lineWidth = 2.5;
    mmCtx.beginPath();
    mmCtx.moveTo(cx - b.w * s * 0.3, cy);
    mmCtx.lineTo(cx + b.w * s * 0.25, cy);
    mmCtx.stroke();
    mmCtx.fillStyle = '#ff7a1a';
    mmCtx.beginPath();
    mmCtx.moveTo(cx + b.w * s * 0.32, cy);
    mmCtx.lineTo(cx + b.w * s * 0.16, cy - 5);
    mmCtx.lineTo(cx + b.w * s * 0.16, cy + 5);
    mmCtx.closePath();
    mmCtx.fill();
  }

  // Bomb Site A & B painted zones
  for (const key of ['A', 'B']) {
    const site = BOMB_SITES[key];
    const cx = toX(site.x), cy = toY(site.z), r = site.radius * s;
    mmCtx.fillStyle = 'rgba(220, 48, 36, 0.26)';
    mmCtx.beginPath(); mmCtx.arc(cx, cy, r, 0, Math.PI * 2); mmCtx.fill();
    mmCtx.strokeStyle = 'rgba(255, 65, 50, 0.85)';
    mmCtx.lineWidth = 2;
    mmCtx.stroke();
  }

  // Solid walls, tunnel walls, bridge parapets, outer borders
  for (const b of MAP_BOXES) {
    if (b.type !== 'wall' && b.type !== 'tunnel' && b.type !== 'border' && b.type !== 'parapet') continue;
    const x = toX(b.x - b.w / 2), y = toY(b.z - b.d / 2), w = b.w * s, h = b.d * s;
    mmCtx.fillStyle = b.type === 'tunnel' ? '#3d342a' : (b.type === 'border' ? '#24211d' : (b.type === 'parapet' ? '#6e5c47' : '#4a4035'));
    mmCtx.fillRect(x, y, w, h);
    mmCtx.strokeStyle = '#1b1713';
    mmCtx.lineWidth = b.type === 'parapet' ? 1 : 1.5;
    mmCtx.strokeRect(x, y, w, h);
  }

  // Wooden crates (cover)
  for (const b of MAP_BOXES) {
    if (b.type !== 'crate') continue;
    const x = toX(b.x - b.w / 2), y = toY(b.z - b.d / 2), w = b.w * s, h = b.d * s;
    mmCtx.fillStyle = '#8b5e30';
    mmCtx.fillRect(x, y, w, h);
    mmCtx.strokeStyle = '#3b240e';
    mmCtx.lineWidth = 1.5;
    mmCtx.strokeRect(x, y, w, h);
  }

  // Iconic green steel doors
  for (const b of MAP_BOXES) {
    if (b.type !== 'door') continue;
    const x = toX(b.x - b.w / 2), y = toY(b.z - b.d / 2), w = b.w * s, h = b.d * s;
    mmCtx.fillStyle = '#3e8a7d';
    mmCtx.fillRect(x, y, w, h);
    mmCtx.strokeStyle = '#163631';
    mmCtx.lineWidth = 1;
    mmCtx.strokeRect(x, y, w, h);
  }
}
bakeTopDownMinimap();

function drawRadar() {
  const ctx = radarCtx;
  const size = radarCanvas.width;
  const half = size / 2;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  // Clip to circular radar dish
  ctx.beginPath();
  ctx.arc(half, half, half - 1, 0, Math.PI * 2);
  ctx.clip();

  // Dark slate background outside arena walls
  ctx.fillStyle = '#1b1f22';
  ctx.fillRect(0, 0, size, size);

  // Zoomed-out top-down map rotated so player's forward aim is ALWAYS UP!
  const zoom = 1.95; // pixels per world unit (zoomed out for better map awareness)
  const pxPerMap = MINIMAP_RES / (MAP_HALF * 2);
  const scaleDraw = zoom / pxPerMap;
  const playerMapX = (player.pos.x + MAP_HALF) * pxPerMap;
  const playerMapY = (player.pos.z + MAP_HALF) * pxPerMap;

  ctx.save();
  ctx.translate(half, half);
  ctx.rotate(player.yaw); // yaw=0 faces -Z (North/up on map)
  ctx.scale(scaleDraw, scaleDraw);
  ctx.drawImage(minimapCanvas, -playerMapX, -playerMapY);

  // Crisp A / B labels rotated upright inside world
  ctx.font = 'bold 11px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const key of ['A', 'B']) {
    const s = BOMB_SITES[key];
    const sx = (s.x + MAP_HALF) * pxPerMap - playerMapX;
    const sy = (s.z + MAP_HALF) * pxPerMap - playerMapY;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-player.yaw);
    ctx.scale(1 / scaleDraw, 1 / scaleDraw);
    ctx.fillStyle = '#ff3b2f';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.strokeText(key, 0, 0);
    ctx.fillText(key, 0, 0);
    ctx.restore();
  }
  ctx.restore();

  // Subtle player FOV vision cone pointing straight up
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(half, half);
  ctx.arc(half, half, half * 0.62, -Math.PI / 2 - 0.56, -Math.PI / 2 + 0.56);
  ctx.closePath();
  ctx.fill();

  const hasRadarHack = player.activeCheats.has('radar');
  const cos = Math.cos(player.yaw);
  const sin = Math.sin(player.yaw);
  const worldToRadar = (wx, wz) => {
    const dx = wx - player.pos.x;
    const dz = wz - player.pos.z;
    return [
      half + (dx * cos - dz * sin) * zoom,
      half + (dx * sin + dz * cos) * zoom
    ];
  };

  // Active Pyro fire pools on radar
  for (const f of activeFires) {
    const [fx, fy] = worldToRadar(f.pos.x, f.pos.z);
    ctx.fillStyle = (Math.floor(performance.now() / 160) % 2 === 0) ? 'rgba(255, 110, 20, 0.58)' : 'rgba(255, 180, 30, 0.5)';
    ctx.beginPath();
    ctx.arc(fx, fy, f.radius * zoom, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active M18 Red Smoke clouds on radar
  for (const s of activeSmokes) {
    const [sx, sy] = worldToRadar(s.pos.x, s.pos.z);
    ctx.fillStyle = 'rgba(215, 222, 228, 0.58)';
    ctx.strokeStyle = 'rgba(245, 208, 27, 0.78)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(sx, sy, s.radius * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Teammates, Radar Hack live enemies, and gunfire-revealed enemy blips
  const nowMs = performance.now();
  for (const ent of entities.values()) {
    if (!ent.alive || ent.banned) continue;
    const isTeammate = ent.team === player.team;
    const isShotRevealed = !isTeammate && !hasRadarHack && nowMs < (ent.radarRevealUntil || 0);
    if (!isTeammate && !hasRadarHack && !isShotRevealed) continue;

    const wx = isShotRevealed ? ent.radarShotX : ent.pos.x;
    const wz = isShotRevealed ? ent.radarShotZ : ent.pos.z;
    let [px, py] = worldToRadar(wx, wz);
    // Clamp off-radar blips neatly to rim
    const ox = px - half, oy = py - half;
    const dist = Math.hypot(ox, oy);
    const maxR = half - 8;
    if (dist > maxR) {
      px = half + (ox / dist) * maxR;
      py = half + (oy / dist) * maxR;
    }

    if (isShotRevealed) {
      const rem = ent.radarRevealUntil - nowMs;
      const alpha = Math.min(1, rem / 1400);
      const age = 2200 - rem;
      ctx.save();
      ctx.globalAlpha = alpha;
      // Expanding red gunfire sound-ripple ring for the first 600ms after firing
      if (age < 600) {
        const ringT = age / 600;
        ctx.strokeStyle = '#ff5245';
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = alpha * (1 - ringT);
        ctx.beginPath();
        ctx.arc(px, py, 4.5 + ringT * 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = alpha;
      }
      ctx.fillStyle = '#ff3b2f';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      continue;
    }

    ctx.fillStyle = isTeammate ? '#4db8ff' : '#ff3333';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Gold ring if teammate carries C4
    if (isTeammate && bomb.state === 'carried' && bomb.carrierId === ent.id) {
      ctx.strokeStyle = '#ffdf33';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 6.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Dropped / planted C4 pulsing dot
  if (bomb.state === 'dropped' || bomb.state === 'planted') {
    let [px, py] = worldToRadar(bomb.pos.x, bomb.pos.z);
    const ox = px - half, oy = py - half;
    const dist = Math.hypot(ox, oy);
    const maxR = half - 9;
    if (dist > maxR) {
      px = half + (ox / dist) * maxR;
      py = half + (oy / dist) * maxR;
    }
    ctx.fillStyle = (Math.floor(performance.now() / 220) % 2 === 0) ? '#ff2222' : '#ffff00';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.fillRect(px - 4.5, py - 4.5, 9, 9);
    ctx.strokeRect(px - 4.5, py - 4.5, 9, 9);
  }

  // Player center arrow
  ctx.fillStyle = '#39ff14';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(half, half - 7);
  ctx.lineTo(half - 5, half + 5);
  ctx.lineTo(half, half + 2.5);
  ctx.lineTo(half + 5, half + 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function formatTimer(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

// ================== HUD SYNC ==================
function updateHUD() {
  $('hud-hp').textContent = String(Math.max(0, Math.round(player.hp)));
  $('hud-armor').textContent = String(Math.max(0, Math.round(player.armor)));
  $('hud-money').textContent = `$${player.money}`;
  $('radar-label').textContent = getCallout(player.pos);
  const w = WEAPONS[player.weapon];
  const knifeEntry = player.weapon === 'knife' ? KNIFE_SKINS.find(s => s.id === player.knifeSkin) : null;
  $('hud-wpn-name').textContent = knifeEntry ? knifeEntry.name : w.name;
  $('hud-ammo').textContent = w.id === 'knife' ? '∞' : (player.activeCheats.has('infammo') ? '∞ / ∞' : ((w.id === 'he' || w.id === 'flash' || w.id === 'smoke' || w.id === 'pyro') ? `${player.ammo[w.id] || 0}/1` : (player.reloading > 0 ? 'RLD' : `${player.ammo[w.id]}/${player.reserve[w.id]}`)));
  document.querySelectorAll('.wpn-slot').forEach(el => {
    const slotKey = el.dataset.w;
    if (slotKey === 'primary') {
      const ownedPrimary = PRIMARY_WEAPONS.find(id => player.ownedWeapons.has(id));
      el.style.opacity = ownedPrimary ? '1' : '0.38';
      el.textContent = ownedPrimary ? `[1] ${WEAPONS[ownedPrimary].name}` : '[1] PRIMARY';
      el.classList.toggle('active', PRIMARY_WEAPONS.includes(player.weapon));
    } else if (slotKey === 'secondary') {
      const sec = player.ownedWeapons.has('deagle') ? 'deagle' : (player.ownedWeapons.has('v9s') ? 'v9s' : null);
      el.style.opacity = sec ? '1' : '0.38';
      el.textContent = sec ? `[2] ${WEAPONS[sec].name}` : '[2] SECONDARY';
      el.classList.toggle('active', SECONDARY_WEAPONS.includes(player.weapon));
    } else if (slotKey === 'grenade') {
      const ownedNades = GRENADE_IDS.filter(id => player.ownedWeapons.has(id) && (player.ammo[id] || 0) > 0);
      el.style.opacity = ownedNades.length > 0 ? '1' : '0.38';
      if (ownedNades.length === 0) {
        el.textContent = '[4] NADES';
      } else {
        const shown = GRENADE_IDS.includes(player.weapon) ? player.weapon : ownedNades[0];
        el.textContent = `[4] ${GRENADE_SHORT[shown]}${ownedNades.length > 1 ? ` (${ownedNades.length})` : ''}`;
      }
      el.classList.toggle('active', GRENADE_IDS.includes(player.weapon));
    } else {
      const owned = player.ownedWeapons.has(slotKey);
      el.style.opacity = owned ? '1' : '0.38';
      el.classList.toggle('active', player.weapon === slotKey);
    }
  });
  $('score-ct').textContent = String(scoreCT);
  $('score-t').textContent = String(scoreT);
  $('round-num').textContent = `R${roundNum}`;
  $('alive-ct').textContent = `(${getLivingByTeam('CT').length})`;
  $('alive-t').textContent = `(${getLivingByTeam('T').length})`;

  const timerEl = $('round-timer');
  if (bomb.state === 'planted') {
    timerEl.textContent = formatTimer(bomb.timer);
    timerEl.classList.add('planted');
  } else {
    timerEl.textContent = roundPhase === 'freeze' ? `BUY ${Math.ceil(roundTimer)}` : formatTimer(roundTimer);
    timerEl.classList.remove('planted');
  }

  $('c4-badge').classList.toggle('hidden', !(bomb.state === 'carried' && bomb.carrierId === 'local' && player.alive));

  if (trialActive && trialActive.endsAt) {
    const pct = Math.max(0, Math.min(100, ((trialActive.endsAt - Date.now()) / 9500) * 100));
    $('trial-timer-fill').style.width = pct + '%';
  }
}

// ================== MAIN LOOP ==================
let lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (!inGame) {
    // Cinematic rotating camera on title screen
    menuAngle += dt * 0.14;
    camera.position.set(Math.sin(menuAngle) * 26, 11, Math.cos(menuAngle) * 26);
    camera.lookAt(0, 1.5, 0);
    renderer.render(scene, camera);
    return;
  }

  animClock += dt;
  vfx.update(dt);
  updateGrenades(dt);
  updateSmokes(dt);
  updateFires(dt);
  updateDroppedWeapons(dt);
  if (flashBlindTimer > 0) {
    flashBlindTimer = Math.max(0, flashBlindTimer - dt);
    const ratio = flashBlindTimer / Math.max(0.5, flashMaxDur);
    // Stay fully blind for first ~55% then fade smoothly out!
    const alpha = Math.min(1, ratio * 1.85);
    $('flashbang-overlay').style.opacity = String(alpha);
  } else {
    $('flashbang-overlay').style.opacity = '0';
  }

  if (!trialActive) {
    updateRoundAndBomb(dt);
    updatePlayer(dt);
    updateBots(dt);
  }

  // Sync remote peer visuals with smooth walking & turning!
  for (const ent of entities.values()) {
    if (ent.isBot) continue;
    ent.model.group.visible = ent.alive && !ent.banned;
    const prevPos = ent.lastVisPos || ent.pos.clone();
    const moveSpd = ent.pos.distanceTo(prevPos) / Math.max(0.008, dt);
    ent.lastVisPos = ent.pos.clone();
    ent.model.group.position.copy(ent.pos);
    if (ent.spinbot) ent.spinAngle += dt * 15;
    animateCharacter(ent.model, {
      targetYaw: ent.yaw || 0,
      pitch: ent.pitch || 0,
      speed: Math.min(14, moveSpd),
      moveVx: ent.pos.x - prevPos.x,
      moveVz: ent.pos.z - prevPos.z,
      weaponId: ent.weapon,
      dt,
      time: animClock,
      crouch: false,
      grounded: ent.pos.y <= 0.1,
      spinAngle: ent.spinbot ? ent.spinAngle : null
    });
    ent.model.head.scale.setScalar(player.activeCheats.has('bighead') ? 2.2 : 1);
  }

  renderer.render(scene, camera);
  drawEspAndCrosshair();
  drawRadar();
  updateHUD();
}

requestAnimationFrame(loop);
