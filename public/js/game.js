import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sound } from './audio.js';
import { createTextures } from './textures.js';
import { CHEATS, CHEAT_BY_ID } from './cheats.js';
import {
  MAP_HALF, CT_SPAWNS, T_SPAWNS, WAYPOINTS, BOMB_SITES,
  buildMapMeshes, raycastMap, resolveCircleCollisions, getFloorHeight, getCallout
} from './map.js';
import { createCharacterMesh, createViewmodels } from './models.js';
import { createSkyDome, VfxManager } from './vfx.js';
import { NetClient } from './net.js';

// ================== WEAPON SPECS ==================
const WEAPONS = {
  ak47:   { id: 'ak47',   name: 'AK-47',  dmg: 34, hsMult: 3.1, rpm: 600, mag: 30, reserve: 90, reload: 1.5, spread: 0.022, recoil: 0.026, range: 95, auto: true,  color: 0x6b4423 },
  awp:    { id: 'awp',    name: 'AWP',    dmg: 112,hsMult: 2.0, rpm: 55,  mag: 10, reserve: 30, reload: 2.1, spread: 0.004, recoil: 0.075, range: 120,auto: false, color: 0x2f5a3c },
  deagle: { id: 'deagle', name: 'DEAGLE', dmg: 52, hsMult: 2.6, rpm: 220, mag: 7,  reserve: 35, reload: 1.3, spread: 0.018, recoil: 0.045, range: 85, auto: false, color: 0xb5bec7 },
  knife:  { id: 'knife',  name: 'KNIFE',  dmg: 58, hsMult: 1.7, rpm: 140, mag: 99, reserve: 0,  reload: 0,   spread: 0.0,   recoil: 0.01,  range: 3.4,auto: true,  color: 0xd0d8e0 }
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

// Lighting (warm CS2 Dust 2 sunlight + cool azure sky bounce)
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
let walkBob = 0;
let drawAnim = 1;
let slashAnim = 0;
let reloadSfxStage = 0;

// Upgraded multi-part CS first-person viewmodels attached to camera
const vm = createViewmodels(THREE);
const vmGroup = vm.root;
const vmMuzzle = vm.muzzle;
camera.add(vmGroup);

function updateViewmodelMesh(wpnId) {
  vm.setWeapon(wpnId);
  vm.setTeam(player.team);
}

// Buyable Weapons & Gear catalog
const SHOP_ITEMS = [
  { id: 'ak47',      type: 'weapon', name: 'AK-47 Rifle',     price: 2400, desc: 'Iconic high-damage automatic rifle. 1-tap headshots!' },
  { id: 'awp',       type: 'weapon', name: 'AWP Sniper',      price: 4200, desc: 'Heavy bolt-action sniper. One-shot body kill anywhere.' },
  { id: 'deagle',    type: 'weapon', name: 'Desert Eagle',    price: 0,    desc: 'Starter heavy pistol. Always free in your inventory.' },
  { id: 'armor',     type: 'gear',   name: 'Kevlar + Helmet', price: 800,  desc: '100 Armor. Absorbs 45% of incoming bullet damage.' },
  { id: 'defusekit', type: 'gear',   name: 'Defuse Kit (CT)', price: 400,  desc: 'Cuts C4 defuse time from 4.5s down to 2.5s!' }
];

// Tracers routed through pooled VFX manager
function spawnTracer(from, to, color = 0xffdd66) {
  vfx.spawnTracer(from, to, color);
}

// ================== GAME STATE ==================
const net = new NetClient();
let inGame = false;
let mode = 'solo'; // 'solo' | 'multi'
let roomId = 'DE_DUST2_04';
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
  ownedWeapons: new Set(['deagle', 'knife']),
  alive: true,
  banned: false,
  grounded: true,
  crouch: false,
  weapon: 'deagle',
  ammo: { ak47: 30, awp: 10, deagle: 7, knife: 99 },
  reserve: { ak47: 90, awp: 30, deagle: 35, knife: 0 },
  reloading: 0,
  fireCd: 0,
  bloom: 0,
  kills: 0,
  deaths: 0,
  headshots: 0,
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

// Match scores & Bomb Defusal round state
const ROUND_FREEZE_TIME = 3.5;
const ROUND_LIVE_TIME = 90;
const BOMB_EXPLODE_TIME = 40;
const PLANT_DURATION = 3.0;
const DEFUSE_DURATION = 4.5;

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
  if (tab === 'cheats') renderCheatBrowser();
  else renderBuyMenu();
}

function renderBuyMenu() {
  const grid = $('buy-grid');
  grid.innerHTML = '';
  $('browser-money').textContent = `$${player.money}`;

  for (const item of SHOP_ITEMS) {
    if (item.id === 'defusekit' && player.team !== 'CT') continue;
    const isOwned = (item.type === 'weapon' && player.ownedWeapons.has(item.id)) ||
                    (item.id === 'armor' && player.armor >= 100) ||
                    (item.id === 'defusekit' && player.hasDefuseKit);
    const canAfford = player.money >= item.price;

    const card = document.createElement('div');
    card.className = 'cheat-card' + (isOwned ? ' active' : '');
    card.innerHTML = `
      <div class="cheat-card-top">
        <span class="cheat-name">${item.name}</span>
        <span class="price-tag">${item.price === 0 ? 'FREE' : '$' + item.price}</span>
      </div>
      <div class="cheat-desc">${item.desc}</div>
      <button class="cheat-btn ${isOwned ? 'on' : (canAfford ? 'dl' : 'broke')}" id="buybtn-${item.id}">
        ${isOwned ? '✔ OWNED / EQUIPPED' : (canAfford ? 'BUY — $' + item.price : 'NEED $' + (item.price - player.money))}
      </button>
    `;
    grid.appendChild(card);

    card.querySelector(`#buybtn-${item.id}`).onclick = () => {
      if (isOwned) {
        if (item.type === 'weapon') switchWeapon(item.id);
        return;
      }
      if (!canAfford) return;
      player.money -= item.price;
      sound.playToggle(true);
      if (item.type === 'weapon') {
        player.ownedWeapons.add(item.id);
        player.ammo[item.id] = WEAPONS[item.id].mag;
        player.reserve[item.id] = WEAPONS[item.id].reserve;
        switchWeapon(item.id);
        addChat('SYS', `[BUY] Purchased ${item.name} for $${item.price}!`, 'SYS');
      } else if (item.id === 'armor') {
        player.armor = 100;
        addChat('SYS', `[BUY] Purchased Kevlar + Helmet!`, 'SYS');
      } else if (item.id === 'defusekit') {
        player.hasDefuseKit = true;
        addChat('SYS', `[BUY] Purchased Defuse Kit! (2.5s defuse)`, 'SYS');
      }
      renderBuyMenu();
    };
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

  for (const c of CHEATS) {
    const owned = player.downloadedCheats.has(c.id);
    const active = player.activeCheats.has(c.id);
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
      <button class="cheat-btn ${owned ? (active ? 'on' : 'off') : (canAfford ? 'dl' : 'broke')}" id="cbtn-${c.id}">
        ${owned ? (active ? '✔ ENABLED (Click to disable)' : 'ENABLE CHEAT') : (canAfford ? '⬇ BUY & DOWNLOAD ($' + c.price + ')' : 'NEED $' + (c.price - player.money))}
      </button>
    `;
    grid.appendChild(card);

    card.querySelector(`#cbtn-${c.id}`).onclick = () => {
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

function toggleCheat(id, forceState = null) {
  if (!player.downloadedCheats.has(id)) return;
  const want = forceState !== null ? forceState : !player.activeCheats.has(id);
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
  player.hp = 100;
  player.alive = true;
  player.reloading = 0;
  player.ammo = { ak47: 30, awp: 10, deagle: 7, knife: 99 };
  player.reserve = { ak47: 90, awp: 30, deagle: 35, knife: 0 };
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
    alive: true,
    banned: false,
    weapon: Math.random() < 0.25 ? 'awp' : (Math.random() < 0.3 ? 'deagle' : 'ak47'),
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
    walkPhase: Math.random() * 10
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

  // Fill to 4v4
  const ctCount = (player.team === 'CT' ? 1 : 0) + Array.from(entities.values()).filter(e => !e.isBot && e.team === 'CT').length;
  const tCount = (player.team === 'T' ? 1 : 0) + Array.from(entities.values()).filter(e => !e.isBot && e.team === 'T').length;
  const needCT = Math.max(0, 4 - ctCount);
  const needT = Math.max(0, 4 - tCount);

  const created = [];
  for (let i = 0; i < needCT; i++) created.push(spawnBot('CT', pickName()));
  for (let i = 0; i < needT; i++) created.push(spawnBot('T', pickName()));

  // Secretly give 2-3 random bots cheats (subtle, medium, or rage spinbot!)
  const shuffled = created.sort(() => Math.random() - 0.5);
  const numCheaters = Math.min(shuffled.length, 3);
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
  const eye = new THREE.Vector3(player.pos.x, player.pos.y + (player.crouch ? 1.15 : 1.62), player.pos.z);
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(player.pitch, player.yaw, 0, 'YXZ')).normalize();
  return { eye, dir };
}

function fireWeapon() {
  if (!player.alive || player.banned || player.fireCd > 0 || player.reloading > 0) return;
  const w = WEAPONS[player.weapon];
  if (w.id !== 'knife' && player.ammo[w.id] <= 0) {
    startReload();
    return;
  }

  player.fireCd = 60 / w.rpm;
  if (w.id !== 'knife') player.ammo[w.id]--;
  else slashAnim = 0.001;
  sound.playShot(w.id, 0.45);
  player.vmKick = 0.08;
  vmMuzzle.material.opacity = w.id === 'knife' ? 0 : 1;

  const noRecoil = player.activeCheats.has('norecoil');
  const { eye, dir } = getAimRay();

  // Apply spread
  const spread = noRecoil ? 0 : (w.spread + player.bloom + (player.grounded ? 0 : 0.04));
  dir.x += (Math.random() - 0.5) * spread;
  dir.y += (Math.random() - 0.5) * spread;
  dir.z += (Math.random() - 0.5) * spread;
  dir.normalize();

  if (!noRecoil) {
    player.pitch = Math.min(Math.PI / 2 - 0.05, player.pitch + w.recoil * 0.45);
    player.bloom = Math.min(0.08, player.bloom + w.recoil * 0.5);
  }

  const wallDist = raycastMap(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, w.range);
  let bestDist = wallDist;
  let hitEnt = null;
  let isHeadshot = false;
  const bigHead = player.activeCheats.has('bighead');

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
  if (w.id !== 'knife') {
    const startTracer = eye.clone().addScaledVector(dir, 0.7).add(new THREE.Vector3(0, -0.1, 0));
    spawnTracer(startTracer, hitPoint, player.activeCheats.has('aimbot') ? 0xff4444 : 0xffe066);
    vfx.triggerMuzzleLight(startTracer, 0xffc857, w.id === 'awp' ? 9.5 : 5.5, 0.055);
    vfx.addTrauma(w.id === 'awp' ? 0.34 : (w.id === 'deagle' ? 0.18 : 0.08));
    if (bestDist < w.range) {
      vfx.spawnImpact(hitPoint, !!hitEnt, hitEnt ? 8 : 6);
    }
  }

  let damage = 0;
  if (hitEnt) {
    damage = Math.round(w.dmg * (isHeadshot ? w.hsMult : 1));
    player.hitmarker = 0.14;
    player.hitmarkerHs = isHeadshot;
    sound.playHit(isHeadshot);

    if (player.activeCheats.has('aimbot')) {
      player.snaps++;
      player.susScore += isHeadshot ? 14 : 6;
    }
    if (player.activeCheats.has('triggerbot')) {
      player.prefires++;
      player.susScore += 8;
    }

    if (hitEnt.isBot) {
      damageEntity(hitEnt, damage, player, w.id, isHeadshot);
    }
  }

  if (net.connected) {
    net.send({
      type: 'shoot',
      origin: { x: eye.x, y: eye.y, z: eye.z },
      dir: { x: dir.x, y: dir.y, z: dir.z },
      weapon: w.id,
      hitPos: { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z },
      hitPlayerId: hitEnt && !hitEnt.isBot ? hitEnt.id : null,
      damage,
      headshot: isHeadshot
    });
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
  if (w.id === 'knife' || player.reloading > 0) return;
  if (player.ammo[w.id] >= w.mag || player.reserve[w.id] <= 0) return;
  isScoped = false;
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
  if (increment) roundNum++;
  roundPhase = 'freeze';
  roundTimer = ROUND_FREEZE_TIME;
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

  $('round-banner').classList.add('hidden');
  $('bomb-banner').classList.add('hidden');
  $('bomb-action-wrap').classList.add('hidden');
  $('death-banner').classList.add('hidden');
  $('spectate-bar').classList.add('hidden');

  if (!player.banned) respawnLocal();
  let ctSlot = player.team === 'CT' ? 1 : 0;
  let tSlot = player.team === 'T' ? 1 : 0;
  for (const ent of entities.values()) {
    if (ent.isBot && !ent.banned) {
      const slot = ent.team === 'CT' ? ctSlot++ : tSlot++;
      ent.pos.copy(getRandomSpawn(ent.team, slot));
      ent.hp = 100;
      ent.alive = true;
      ent.model.group.visible = true;
      ent.respawnTimer = 0;
      ent.targetWp = WAYPOINTS[Math.floor(Math.random() * WAYPOINTS.length)];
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

function endRound(winnerTeam, reason) {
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

  if (net.connected && net.isHost) {
    net.send({ type: 'round_event', event: 'end_round', data: { winnerTeam, reason, scoreCT, scoreT } });
  }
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
  victim.hp -= dmg;
  if (victim.hp <= 0) {
    victim.hp = 0;
    victim.alive = false;
    victim.deaths++;
    victim.model.group.visible = false;

    if (bomb.state === 'carried' && bomb.carrierId === victim.id) {
      dropBombAt(victim.pos);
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
    const absorbed = Math.min(player.armor, Math.round(dmg * 0.45));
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

    addKillfeed(attackerName, player.name, weaponId, hs, sus);

    $('death-detail').textContent = `Killed by ${attackerName} [${weaponId.toUpperCase()}${hs ? ' HS' : ''}] — Waiting for next round`;
    $('death-sus').classList.toggle('hidden', !sus);
    $('death-banner').classList.remove('hidden');

    checkRoundConditions();
  }
}

// ================== HACKUSATION & ADMIN TRIAL ==================
function callHackusation(targetId) {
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
    const ent = entities.get(res.targetId);
    if (ent) {
      ent.banned = true;
      ent.alive = false;
      ent.model.group.visible = false;
    }
    if (res.targetId === net.id || res.targetId === 'local') {
      player.banned = true;
      player.alive = false;
    }
    if (res.guilty) {
      stamp.style.color = '#ff3c3c';
      stamp.textContent = 'BANHAMMERED! (GUILTY)';
      detail.textContent = `${res.targetName} was BANNED (${res.banVotes}-${res.innocentVotes}). Justice served!`;
      cheatsEl.textContent = 'Detected cheats: ' + res.usedCheats.map(id => CHEAT_BY_ID[id]?.name || id).join(', ');
      addChat('SYS', `[ADMIN] ${res.targetName} was BANNED for cheating! (${res.usedCheats.join(', ')})`, 'WARN');
      if (res.accuserId === net.id || res.accuserId === 'local' || !res.accuserId) {
        addMoney(800, 'Cheater Caught Bounty');
      }
    } else {
      stamp.style.color = '#ffba26';
      stamp.textContent = 'FALSE BAN! (LEGIT)';
      detail.textContent = `OOPS! ${res.targetName} was 100% LEGIT! ${res.accuserName} fooled the server!`;
      cheatsEl.textContent = 'Detected cheats: NONE. Just pure skill (or luck).';
      addChat('SYS', `[ADMIN] ${res.targetName} was FALSELY BANNED by ${res.accuserName}!`, 'WARN');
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
    { id: 'local', name: player.name + ' (YOU)', team: player.team, kills: player.kills, deaths: player.deaths, hs: player.headshots, banned: player.banned, isSelf: true },
    ...Array.from(entities.values()).map(e => ({
      id: e.id, name: e.name, team: e.team, kills: e.kills, deaths: e.deaths, hs: e.headshots, banned: e.banned, isSelf: false
    }))
  ].sort((a, b) => (a.team === b.team ? b.kills - a.kills : (a.team === 'CT' ? -1 : 1)));

  for (const r of rows) {
    const hsPct = r.kills > 0 ? Math.round((r.hs / r.kills) * 100) : 0;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="${r.team === 'CT' ? 'sb-team-ct' : 'sb-team-t'}">${r.team}</td>
      <td>${escapeHtml(r.name)}</td>
      <td>${r.kills}</td>
      <td>${r.deaths}</td>
      <td>${hsPct}%</td>
      <td style="color:${r.banned ? '#ff3c3c' : '#8dff9b'};">${r.banned ? 'BANNED' : 'ACTIVE'}</td>
      <td>${!r.isSelf && !r.banned ? `<button class="sb-accuse-btn" data-id="${r.id}">HACKUSATE</button>` : '—'}</td>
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
  $('browser-overlay').classList.add('hidden');
  $('cheat-menu').classList.add('hidden');
  $('scoreboard').classList.add('hidden');
}

function requestLock() {
  if (!inGame || browserOpen || cheatMenuOpen || scoreboardOpen || chatOpen || trialActive) return;
  try {
    const p = gameCanvas.requestPointerLock?.();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_) {
    // Pointer lock unsupported in this surface
  }
}

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === gameCanvas;
  $('lock-banner').classList.toggle('hidden', !inGame || pointerLocked || browserOpen || cheatMenuOpen || scoreboardOpen || chatOpen || !!trialActive);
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
  if (!inGame || browserOpen || cheatMenuOpen || scoreboardOpen || chatOpen || trialActive) return;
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
    isScoped = !isScoped;
    $('awp-scope').classList.toggle('hidden', !isScoped);
  }
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseDown = false;
});

window.addEventListener('mousemove', (e) => {
  if (!pointerLocked || !inGame) return;
  const sens = 0.0022;
  player.yaw -= e.movementX * sens;
  player.pitch = Math.max(-Math.PI / 2 + 0.06, Math.min(Math.PI / 2 - 0.06, player.pitch - e.movementY * sens));
});

window.addEventListener('keydown', (e) => {
  if (!inGame) return;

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

  keys[e.code] = true;

  if (trialActive) {
    if (e.key === '1') castVote('BAN');
    if (e.key === '2') castVote('INNOCENT');
    return;
  }

  // Spectator controls while dead
  if (!player.alive && !browserOpen && !cheatMenuOpen && !scoreboardOpen) {
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
      cycleSpectate(-1);
      return;
    }
    if (e.code === 'KeyD' || e.code === 'ArrowRight') {
      cycleSpectate(1);
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      spectateFirstPerson = !spectateFirstPerson;
      $('spec-mode-lbl').textContent = spectateFirstPerson ? '1st Person' : '3rd Person';
      return;
    }
  }

  if (e.code === 'KeyB' || e.code === 'KeyG') {
    e.preventDefault();
    const wantTab = e.code === 'KeyG' ? 'buy' : 'cheats';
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
  } else if (e.code === 'KeyC') {
    e.preventDefault();
    cheatMenuOpen = !cheatMenuOpen;
    if (cheatMenuOpen) {
      renderCheatMenu();
      $('cheat-menu').classList.remove('hidden');
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      $('cheat-menu').classList.add('hidden');
      requestLock();
    }
  } else if (e.code === 'Tab') {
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
  } else if (e.code === 'KeyT') {
    e.preventDefault();
    chatOpen = true;
    if (document.pointerLockElement) document.exitPointerLock();
    $('chat-input').classList.remove('hidden');
    setTimeout(() => $('chat-input').focus(), 10);
  } else if (e.code === 'KeyV') {
    if (player.lastKiller && !player.alive) {
      callHackusation(player.lastKiller.id);
    } else {
      scoreboardOpen = true;
      renderScoreboard();
      $('scoreboard').classList.remove('hidden');
      if (document.pointerLockElement) document.exitPointerLock();
    }
  } else if (e.code === 'Escape') {
    if (browserOpen || cheatMenuOpen || scoreboardOpen) {
      closeOverlays();
      requestLock();
    }
  } else if (e.code === 'KeyR') {
    startReload();
  } else if (e.key === '1') switchWeapon('ak47');
  else if (e.key === '2') switchWeapon('awp');
  else if (e.key === '3') switchWeapon('deagle');
  else if (e.key === '4') switchWeapon('knife');
});

window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function switchWeapon(wId) {
  if (!WEAPONS[wId] || player.weapon === wId) return;
  if (!player.ownedWeapons.has(wId)) {
    addChat('WARN', `You don't own ${WEAPONS[wId].name}! Press [G] to buy it.`, 'WARN');
    return;
  }
  isScoped = false;
  $('awp-scope').classList.add('hidden');
  player.weapon = wId;
  player.reloading = 0;
  drawAnim = 0;
  slashAnim = 0;
  reloadSfxStage = 0;
  updateViewmodelMesh(wId);
  document.querySelectorAll('.wpn-slot').forEach(el => {
    el.classList.toggle('active', el.dataset.w === wId);
  });
}

// Button bindings
$('btn-close-browser').onclick = () => { closeOverlays(); requestLock(); };
$('tab-cheats').onclick = () => setBrowserTab('cheats');
$('tab-buy').onclick = () => setBrowserTab('buy');
$('btn-vote-ban').onclick = () => castVote('BAN');
$('btn-vote-inno').onclick = () => castVote('INNOCENT');
$('btn-death-accuse').onclick = () => {
  if (player.lastKiller) callHackusation(player.lastKiller.id);
};
$('btn-mute').onclick = () => {
  sound.muted = !sound.muted;
  $('btn-mute').textContent = `SFX: ${sound.muted ? 'OFF' : 'ON'}`;
};

// ================== START GAME ==================
$('btn-play').onclick = async () => {
  sound.ensure();
  player.name = $('inp-name').value.trim() || 'DefinitelyLegit';
  player.team = $('inp-team').value === 'T' ? 'T' : 'CT';
  mode = $('inp-mode').value;
  roomId = ($('inp-room').value.trim() || 'DE_DUST2_04').toUpperCase();

  $('menu-overlay').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('chat-wrap').classList.remove('hidden');
  $('radar-label').textContent = roomId.toLowerCase();

  inGame = true;
  localModel.torso.material.color.setHex(player.team === 'CT' ? 0x2f5f9e : 0xa86f28);
  respawnLocal();
  updateViewmodelMesh('deagle');
  document.querySelectorAll('.wpn-slot').forEach(el => {
    el.classList.toggle('active', el.dataset.w === 'deagle');
  });

  if (mode === 'multi') {
    try {
      const welcome = await net.connect(roomId, player.name, player.team);
      addChat('SYS', `Connected to ${welcome.roomId}! Share LAN link with friends.`, 'SYS');
      (welcome.roster || []).forEach(p => { if (p.id !== net.id) addRemotePeer(p); });
      if (net.isHost) populateBots();
    } catch (_) {
      addChat('WARN', 'Server unreachable — starting Solo vs AI Bots instead.', 'WARN');
      populateBots();
    }
  } else {
    populateBots();
    addChat('SYS', 'BOMB DEFUSAL — VAC DISABLED. Press [B] for cheats, [E] to Plant/Defuse, [V] to Hackusate!', 'SYS');
  }

  startNewRound(false);
  requestLock();
};

// ================== NETWORK HANDLERS ==================
net.on('peer_join', (msg) => {
  addRemotePeer(msg.player);
  addChat('SYS', `${msg.player.name} joined the server.`, 'SYS');
});
net.on('peer_leave', (msg) => {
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
  ent.pos.set(msg.state.x, msg.state.y, msg.state.z);
  ent.yaw = msg.state.yaw;
  ent.pitch = msg.state.pitch;
  ent.hp = msg.state.hp;
  ent.alive = msg.state.alive;
  ent.weapon = msg.state.weapon;
  ent.spinbot = !!msg.spinbot;
  if (msg.stats) {
    ent.kills = msg.stats.kills;
    ent.deaths = msg.stats.deaths;
    ent.headshots = msg.stats.headshots;
    ent.susScore = msg.stats.susScore;
    ent.snaps = msg.stats.snaps;
    ent.prefires = msg.stats.prefires;
    ent.spinTicks = msg.stats.spinTicks;
  }
});
net.on('peer_shoot', (msg) => {
  const ent = entities.get(msg.id);
  if (msg.origin && msg.hitPos) {
    spawnTracer(
      new THREE.Vector3(msg.origin.x, msg.origin.y, msg.origin.z),
      new THREE.Vector3(msg.hitPos.x, msg.hitPos.y, msg.hitPos.z),
      0xffdd66
    );
  }
  sound.playShot(msg.weapon, 0.25);
  if (msg.hitPlayerId === net.id && msg.damage > 0) {
    damageLocal(msg.damage, ent?.name || 'Enemy', msg.id, ent?.team || 'T', msg.weapon, msg.headshot, !!ent?.spinbot);
  }
});
net.on('chat', (msg) => {
  if (msg.senderId !== net.id) addChat(msg.senderName, msg.text, msg.team);
});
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
    endRound('CT', `Bomb defused by ${d.defuserName || 'Counter-Terrorist'}!`);
  } else if (msg.event === 'end_round') {
    scoreCT = d.scoreCT ?? scoreCT;
    scoreT = d.scoreT ?? scoreT;
    roundPhase = 'ended';
    roundTimer = 4.2;
    $('bomb-banner').classList.add('hidden');
    $('round-banner-title').textContent = d.winnerTeam === 'CT' ? 'COUNTER-TERRORISTS WIN' : 'TERRORISTS WIN';
    $('round-banner-title').style.color = d.winnerTeam === 'CT' ? '#6ec4ff' : '#ffb347';
    $('round-banner-sub').textContent = d.reason || '';
    $('round-banner').classList.remove('hidden');
    sound.playRoundEnd(d.winnerTeam === 'CT');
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
    if (roundTimer <= 0) {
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

// ================== AI BOT UPDATE ==================
function updateBots(dt) {
  if (roundPhase === 'freeze') return;
  for (const bot of entities.values()) {
    if (!bot.isBot || bot.banned || !bot.alive) continue;

    // Auto-pickup dropped C4 for T bots
    if (bot.team === 'T' && bomb.state === 'dropped') {
      if (Math.hypot(bot.pos.x - bomb.pos.x, bot.pos.z - bomb.pos.z) < 2.0) {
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
      if (wallD >= d - 0.5) {
        targetDist = d;
        target = { ...c, dir };
      }
    }

    // Movement
    let moveSpeed = 5.4;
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
    } else if (isCarrier && (!siteAt || target)) {
      // reset slowly if interrupted
    }

    // Bomb defusing AI for CT bots
    const canBotDefuse = bot.team === 'CT' && bomb.state === 'planted' && distToPlanted < 2.6 && !target;
    if (canBotDefuse) {
      botDefuseProgress += dt;
      if (botDefuseProgress >= DEFUSE_DURATION) {
        botDefuseProgress = 0;
        bomb.state = 'defused';
        c4Group.visible = false;
        endRound('CT', `Bomb defused by ${bot.name}!`);
        return;
      }
    } else if (target) {
      bot.yaw = Math.atan2(-target.dir.x, -target.dir.z);
      bot.strafeTimer -= dt;
      if (bot.strafeTimer <= 0) { bot.strafeTimer = 1.0 + Math.random(); bot.strafeDir *= -1; }
      const right = new THREE.Vector3(-target.dir.z, 0, target.dir.x);
      moveVec.addScaledVector(right, bot.strafeDir * moveSpeed * 0.65);

      // Shoot
      bot.fireCd -= dt;
      if (bot.fireCd <= 0) {
        const hasAimbot = bot.activeCheats.has('aimbot');
        const hasNoRecoil = bot.activeCheats.has('norecoil');
        const w = WEAPONS[bot.weapon];
        bot.fireCd = (hasAimbot ? 0.24 : 0.48) + Math.random() * 0.35;

        const hitChance = hasAimbot ? 0.82 : (hasNoRecoil ? 0.52 : 0.3);
        const hs = Math.random() < (hasAimbot ? 0.68 : 0.16);
        const dmg = Math.round(w.dmg * (hs ? 1.8 : 0.72));
        const endPos = new THREE.Vector3(target.pos.x, target.pos.y + 1.3, target.pos.z);

        spawnTracer(eye, endPos, hasAimbot ? 0xff5555 : 0xffdf66);
        if (targetDist < 42) sound.playShot(bot.weapon, 0.18 * (1 - targetDist / 50));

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
    } else {
      // Objective-aware navigation
      let goal = bot.targetWp;
      if (bomb.state === 'planted') {
        goal = { x: bomb.pos.x, z: bomb.pos.z };
      } else if (isCarrier) {
        goal = BOMB_SITES[bomb.targetSite];
      } else if (bot.team === 'T' && bomb.state === 'dropped') {
        goal = { x: bomb.pos.x, z: bomb.pos.z };
      }

      const dx = goal.x - bot.pos.x;
      const dz = goal.z - bot.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 2.2) {
        if (!isCarrier && bomb.state !== 'planted') {
          bot.targetWp = WAYPOINTS[Math.floor(Math.random() * WAYPOINTS.length)];
        }
      } else {
        bot.yaw = Math.atan2(-dx, -dz);
        moveVec.set((dx / d) * moveSpeed, 0, (dz / d) * moveSpeed);
      }
    }

    bot.pos.x += moveVec.x * dt;
    bot.pos.z += moveVec.z * dt;
    resolveCircleCollisions(bot.pos, 0.45, 1.8);
    bot.pos.y = getFloorHeight(bot.pos.x, bot.pos.z, 0.45, bot.pos.y);

    // Update 3D model
    const isSpinning = bot.activeCheats.has('spinbot');
    if (isSpinning) {
      bot.spinAngle += dt * 15;
      bot.spinTicks++;
      bot.susScore += dt * 14;
      bot.model.group.rotation.y = bot.spinAngle;
    } else {
      bot.model.group.rotation.y = bot.yaw;
    }
    bot.model.group.position.copy(bot.pos);
    bot.walkPhase += moveVec.length() * dt * 2.2;
    bot.model.legL.rotation.x = Math.sin(bot.walkPhase) * 0.5;
    bot.model.legR.rotation.x = -Math.sin(bot.walkPhase) * 0.5;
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
  const holdingE = !!keys['KeyE'] && !browserOpen && !chatOpen && !trialActive && !scoreboardOpen;

  if (canPlant) {
    $('bomb-action-wrap').classList.remove('hidden');
    $('bomb-action-label').textContent = `HOLD [E] TO PLANT C4 (SITE ${siteHere.id})`;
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
    const reqDefuse = player.hasDefuseKit ? 2.5 : DEFUSE_DURATION;
    $('bomb-action-wrap').classList.remove('hidden');
    $('bomb-action-label').textContent = player.hasDefuseKit ? 'HOLD [E] TO DEFUSE C4 (KIT 2.5s)' : 'HOLD [E] TO DEFUSE C4';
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
    $('bomb-action-wrap').classList.add('hidden');
  }

  const busyBomb = (canPlant || canDefuse) && holdingE;
  const canMove = roundPhase !== 'freeze' && !busyBomb && !browserOpen && !chatOpen && !trialActive && !scoreboardOpen;
  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  const move = new THREE.Vector3();

  if (canMove) {
    if (keys['KeyW']) move.add(forward);
    if (keys['KeyS']) move.sub(forward);
    if (keys['KeyD']) move.add(right);
    if (keys['KeyA']) move.sub(right);
  }

  player.crouch = canMove && !!(keys['ControlLeft'] || keys['ControlRight']);
  const walking = canMove && !!(keys['ShiftLeft'] || keys['ShiftRight']);
  const hasSpeed = player.activeCheats.has('speedhack');
  const baseSpeed = player.crouch ? 3.8 : (walking ? 4.5 : 7.8);
  const maxSpeed = baseSpeed * (hasSpeed ? 1.8 : 1.0);

  if (move.lengthSq() > 0) {
    move.normalize().multiplyScalar(maxSpeed);
    player.vel.x = THREE.MathUtils.lerp(player.vel.x, move.x, player.grounded ? 14 * dt : 4 * dt);
    player.vel.z = THREE.MathUtils.lerp(player.vel.z, move.z, player.grounded ? 14 * dt : 4 * dt);
    if (player.grounded) {
      player.stepTimer -= dt;
      if (player.stepTimer <= 0) {
        sound.playStep();
        player.stepTimer = hasSpeed ? 0.2 : 0.34;
      }
    }
  } else {
    player.vel.x = THREE.MathUtils.lerp(player.vel.x, 0, player.grounded ? 12 * dt : 1.5 * dt);
    player.vel.z = THREE.MathUtils.lerp(player.vel.z, 0, player.grounded ? 12 * dt : 1.5 * dt);
  }

  // Jump & Auto-Bhop
  const bhop = player.activeCheats.has('bhop');
  if (canMove && keys['Space'] && player.grounded) {
    player.vel.y = 7.4;
    player.grounded = false;
    if (bhop) {
      player.vel.x *= 1.12;
      player.vel.z *= 1.12;
    }
  }

  // Gravity
  player.vel.y -= 21 * dt;
  player.pos.addScaledVector(player.vel, dt);
  resolveCircleCollisions(player.pos, 0.45, player.crouch ? 1.25 : 1.85);
  const floor = getFloorHeight(player.pos.x, player.pos.z, 0.45, player.pos.y);
  if (player.pos.y <= floor) {
    player.pos.y = floor;
    player.vel.y = 0;
    player.grounded = true;
  } else {
    player.grounded = false;
  }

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

  // Camera placement (1st or 3rd person cheat) + walk bob + trauma shake + FOV feel
  const speedHoriz = Math.hypot(player.vel.x, player.vel.z);
  if (player.grounded && speedHoriz > 0.6) walkBob += dt * speedHoriz * 1.45;
  const bobY = player.grounded ? Math.sin(walkBob) * 0.045 * Math.min(1, speedHoriz / 7) : 0;
  const bobX = player.grounded ? Math.cos(walkBob * 0.5) * 0.028 * Math.min(1, speedHoriz / 7) : 0;
  const shake = vfx.trauma * vfx.trauma;
  const sx = (Math.random() - 0.5) * 0.08 * shake;
  const sy = (Math.random() - 0.5) * 0.08 * shake;

  const targetFov = (isScoped && player.weapon === 'awp') ? 26 : (hasSpeed ? 84 : 75);
  camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 14));
  camera.updateProjectionMatrix();

  const eyeY = player.pos.y + (player.crouch ? 1.15 : 1.62) + bobY;
  const thirdP = player.activeCheats.has('thirdperson');
  if (thirdP) {
    const offset = new THREE.Vector3(0, 0.7, 3.6).applyEuler(new THREE.Euler(player.pitch * 0.6, player.yaw, 0, 'YXZ'));
    camera.position.set(player.pos.x + offset.x + sx, eyeY + offset.y + sy, player.pos.z + offset.z);
    camera.rotation.set(player.pitch * 0.85, player.yaw, 0, 'YXZ');
    localModel.group.visible = true;
    localModel.group.position.copy(player.pos);
    localModel.group.rotation.y = player.activeCheats.has('spinbot') ? player.spinAngle : player.yaw;
    vmGroup.visible = false;
  } else {
    camera.position.set(player.pos.x + bobX + sx, eyeY + sy, player.pos.z);
    camera.rotation.set(player.pitch + sy * 0.6, player.yaw + sx * 0.6, 0, 'YXZ');
    localModel.group.visible = false;
    vmGroup.visible = !(isScoped && player.weapon === 'awp');
  }

  // Viewmodel recoil, walk sway, reload choreography, draw & knife slash
  drawAnim = Math.min(1, drawAnim + dt * 3.8);
  if (slashAnim > 0) {
    slashAnim += dt * 4.4;
    if (slashAnim >= 1) slashAnim = 0;
  }

  let reloadP = 0;
  const curW = WEAPONS[player.weapon];
  if (player.reloading > 0 && curW.reload > 0) {
    reloadP = Math.max(0, Math.min(1, 1 - (player.reloading / curW.reload)));
    if (reloadSfxStage === 0 && reloadP >= 0.22) { reloadSfxStage = 1; sound.playMagOut(); }
    if (reloadSfxStage === 1 && reloadP >= 0.68) { reloadSfxStage = 2; sound.playMagIn(); }
    if (reloadSfxStage === 2 && reloadP >= 0.78) { reloadSfxStage = 3; sound.playBoltRack(); }
  }

  vmGroup.position.x = 0.3 + bobX * 0.45;
  vmGroup.position.z = -0.44 + player.vmKick;
  vmGroup.position.y = -0.24 + player.vmKick * 0.35 + bobY * 0.45;
  vm.animate({
    reloadP,
    isReloading: player.reloading > 0,
    kick: player.vmKick,
    drawP: drawAnim,
    slashP: slashAnim
  });

  // Send state to multiplayer server
  const now = performance.now();
  if (net.connected && now - lastStateSend > 55) {
    lastStateSend = now;
    const jitter = player.activeCheats.has('fakelag') ? (Math.random() - 0.5) * 1.6 : 0;
    net.send({
      type: 'state',
      state: {
        x: player.pos.x + jitter,
        y: player.pos.y,
        z: player.pos.z + jitter,
        yaw: player.yaw,
        pitch: player.pitch,
        hp: player.hp,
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

  // Dynamic CS Crosshair
  const cx = w / 2;
  const cy = h / 2;
  const gap = 5 + (player.activeCheats.has('norecoil') ? 0 : player.bloom * 180);
  const len = 7;
  espCtx.strokeStyle = '#39ff14';
  espCtx.lineWidth = 2;
  espCtx.beginPath();
  espCtx.moveTo(cx - gap - len, cy); espCtx.lineTo(cx - gap, cy);
  espCtx.moveTo(cx + gap, cy); espCtx.lineTo(cx + gap + len, cy);
  espCtx.moveTo(cx, cy - gap - len); espCtx.lineTo(cx, cy - gap);
  espCtx.moveTo(cx, cy + gap); espCtx.lineTo(cx, cy + gap + len);
  espCtx.stroke();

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

function drawRadar() {
  const ctx = radarCtx;
  const size = radarCanvas.width;
  const half = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Subtle crosshairs
  ctx.strokeStyle = 'rgba(110, 220, 120, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(half, 0); ctx.lineTo(half, size);
  ctx.moveTo(0, half); ctx.lineTo(size, half);
  ctx.stroke();

  const scale = half / MAP_HALF;
  const hasRadarHack = player.activeCheats.has('radar');
  const cos = Math.cos(player.yaw);
  const sin = Math.sin(player.yaw);

  for (const ent of entities.values()) {
    if (!ent.alive || ent.banned) continue;
    const isTeammate = ent.team === player.team;
    if (!isTeammate && !hasRadarHack) continue;

    const dx = ent.pos.x - player.pos.x;
    const dz = ent.pos.z - player.pos.z;
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    const px = Math.max(8, Math.min(size - 8, half + rx * scale * 1.4));
    const py = Math.max(8, Math.min(size - 8, half + rz * scale * 1.4));

    ctx.fillStyle = isTeammate ? '#6ec4ff' : '#ff3c3c';
    ctx.beginPath();
    ctx.arc(px, py, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw Site A & B markers on radar
  ctx.font = 'bold 10px Courier New';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const key of ['A', 'B']) {
    const s = BOMB_SITES[key];
    const dx = s.x - player.pos.x;
    const dz = s.z - player.pos.z;
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    const px = Math.max(10, Math.min(size - 10, half + rx * scale * 1.4));
    const py = Math.max(10, Math.min(size - 10, half + rz * scale * 1.4));
    ctx.fillStyle = 'rgba(255, 186, 38, 0.9)';
    ctx.fillText(key, px, py);
  }

  // Draw dropped / planted C4 pulsing dot
  if (bomb.state === 'dropped' || bomb.state === 'planted') {
    const dx = bomb.pos.x - player.pos.x;
    const dz = bomb.pos.z - player.pos.z;
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    const px = Math.max(10, Math.min(size - 10, half + rx * scale * 1.4));
    const py = Math.max(10, Math.min(size - 10, half + rz * scale * 1.4));
    ctx.fillStyle = (Math.floor(performance.now() / 220) % 2 === 0) ? '#ff2222' : '#ffff00';
    ctx.fillRect(px - 4, py - 4, 8, 8);
  }

  // Player center arrow
  ctx.fillStyle = '#39ff14';
  ctx.beginPath();
  ctx.moveTo(half, half - 6);
  ctx.lineTo(half - 4, half + 4);
  ctx.lineTo(half + 4, half + 4);
  ctx.closePath();
  ctx.fill();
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
  $('hud-wpn-name').textContent = w.name;
  $('hud-ammo').textContent = w.id === 'knife' ? '∞' : (player.reloading > 0 ? 'RLD' : `${player.ammo[w.id]}/${player.reserve[w.id]}`);
  document.querySelectorAll('.wpn-slot').forEach(el => {
    const owned = player.ownedWeapons.has(el.dataset.w);
    el.style.opacity = owned ? '1' : '0.38';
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

  vfx.update(dt);

  if (!trialActive) {
    updateRoundAndBomb(dt);
    updatePlayer(dt);
    updateBots(dt);
  }

  // Sync remote peer visuals
  for (const ent of entities.values()) {
    if (ent.isBot) continue;
    ent.model.group.visible = ent.alive && !ent.banned;
    ent.model.group.position.copy(ent.pos);
    if (ent.spinbot) {
      ent.spinAngle += dt * 15;
      ent.model.group.rotation.y = ent.spinAngle;
    } else {
      ent.model.group.rotation.y = ent.yaw;
    }
    ent.model.head.scale.setScalar(player.activeCheats.has('bighead') ? 2.2 : 1);
  }

  renderer.render(scene, camera);
  drawEspAndCrosshair();
  drawRadar();
  updateHUD();
}

requestAnimationFrame(loop);
