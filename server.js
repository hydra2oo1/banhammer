'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const PORT = parseInt(process.env.PORT || '3000', 10);
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.txt': 'text/plain; charset=utf-8'
};

// Minimal RFC 6455 WebSocket helpers (zero dependencies)
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function encodeWsFrame(str) {
  const payload = Buffer.from(str, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81; // FIN + text frame
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function sendJson(client, obj) {
  if (!client || client.closed || !client.socket || client.socket.destroyed) return;
  try {
    client.socket.write(encodeWsFrame(JSON.stringify(obj)));
  } catch (_) {
    client.closed = true;
  }
}

function getLocalIPs() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

// Room / Lobby state for multiplayer
const rooms = new Map();

const DEFAULT_SETTINGS = {
  mapId: 'overpass',    // 2-level custom map (Dust Overpass)
  teamSize: 4,          // 1..5 players per team (maxPlayers = teamSize * 2)
  botBackfill: true,    // fill empty slots with AI bots
  botCheaters: 3,       // 0..4 secret cheating bots
  roundsToWin: 7,       // 0 = endless, or 3/5/7/10/13
  roundTime: 90,        // seconds: 45..180
  freezeTime: 4,        // seconds: 0..15
  bombTimer: 40,        // seconds: 25..60
  startingMoney: 3500,  // 800..16000
  hacksEnabled: true,   // allow cheat browser
  hackusationsEnabled: true // allow admin trials
};

function sanitizeSettings(raw = {}, prev = DEFAULT_SETTINGS) {
  const num = (v, min, max, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  };
  const teamSize = num(raw.teamSize, 1, 5, prev.teamSize);
  const mapId = 'overpass';
  return {
    mapId,
    teamSize,
    botBackfill: raw.botBackfill !== undefined ? !!raw.botBackfill : prev.botBackfill,
    botCheaters: num(raw.botCheaters, 0, 4, prev.botCheaters),
    roundsToWin: num(raw.roundsToWin, 0, 20, prev.roundsToWin),
    roundTime: num(raw.roundTime, 30, 300, prev.roundTime),
    freezeTime: num(raw.freezeTime, 0, 20, prev.freezeTime),
    bombTimer: num(raw.bombTimer, 20, 90, prev.bombTimer),
    startingMoney: num(raw.startingMoney, 0, 16000, prev.startingMoney),
    hacksEnabled: raw.hacksEnabled !== undefined ? !!raw.hacksEnabled : prev.hacksEnabled,
    hackusationsEnabled: raw.hackusationsEnabled !== undefined ? !!raw.hackusationsEnabled : prev.hackusationsEnabled
  };
}

function getRoom(roomId) {
  const clean = (roomId || 'OVERPASS_04').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16) || 'OVERPASS_04';
  if (!rooms.has(clean)) {
    rooms.set(clean, {
      id: clean,
      clients: new Map(), // clientId -> { id, name, team, socket, state, stats, cheats, banned }
      hostId: null,
      trial: null,
      started: false,
      settings: { ...DEFAULT_SETTINGS },
      createdAt: Date.now()
    });
  }
  return rooms.get(clean);
}

function broadcastRoom(room, obj, excludeId = null) {
  for (const [cid, c] of room.clients) {
    if (cid === excludeId) continue;
    sendJson(c, obj);
  }
}

function getRoomRoster(room) {
  const list = [];
  for (const c of room.clients.values()) {
    list.push({
      id: c.id,
      name: c.name,
      team: c.team,
      isHost: c.id === room.hostId,
      banned: !!c.banned,
      kills: c.stats.kills,
      deaths: c.stats.deaths,
      headshots: c.stats.headshots,
      state: c.state
    });
  }
  return list;
}

function handleMessage(client, msg) {
  const room = client.room;
  if (!room || !msg || typeof msg.type !== 'string') return;

  switch (msg.type) {
    case 'join': {
      const maxPlayers = room.settings.teamSize * 2;
      if (room.clients.size > maxPlayers && client.id !== room.hostId) {
        sendJson(client, {
          type: 'error',
          code: 'LOBBY_FULL',
          text: `Lobby ${room.id} is full (${maxPlayers}/${maxPlayers} players).`
        });
        room.clients.delete(client.id);
        client.closed = true;
        setTimeout(() => client.socket?.end(), 120);
        return;
      }

      client.name = String(msg.name || 'Player').trim().slice(0, 20) || 'Player';
      client.team = msg.team === 'T' ? 'T' : 'CT';
      if (!room.hostId || !room.clients.has(room.hostId)) {
        room.hostId = client.id;
      }
      if (client.id === room.hostId && msg.settings && typeof msg.settings === 'object') {
        room.settings = sanitizeSettings(msg.settings, room.settings);
      }

      sendJson(client, {
        type: 'welcome',
        id: client.id,
        roomId: room.id,
        isHost: client.id === room.hostId,
        hostId: room.hostId,
        started: room.started,
        settings: room.settings,
        roster: getRoomRoster(room),
        trial: room.trial ? serializeTrial(room.trial) : null
      });
      broadcastRoom(room, {
        type: 'peer_join',
        player: {
          id: client.id,
          name: client.name,
          team: client.team,
          isHost: client.id === room.hostId,
          banned: false,
          kills: 0,
          deaths: 0,
          headshots: 0,
          state: client.state
        }
      }, client.id);
      break;
    }

    case 'update_settings': {
      if (client.id !== room.hostId) break;
      room.settings = sanitizeSettings(msg.settings, room.settings);
      broadcastRoom(room, {
        type: 'lobby_settings',
        settings: room.settings
      });
      break;
    }

    case 'switch_team': {
      const nextTeam = msg.team === 'T' ? 'T' : 'CT';
      client.team = nextTeam;
      broadcastRoom(room, {
        type: 'peer_team',
        id: client.id,
        team: nextTeam,
        roster: getRoomRoster(room)
      });
      break;
    }

    case 'start_match': {
      if (client.id !== room.hostId) break;
      if (msg.settings && typeof msg.settings === 'object') {
        room.settings = sanitizeSettings(msg.settings, room.settings);
      }
      room.started = true;
      for (const c of room.clients.values()) {
        c.banned = false;
        c.cheatHistory.clear();
        c.activeCheats = [];
        c.stats = { kills: 0, deaths: 0, headshots: 0, susScore: 0, snaps: 0, prefires: 0, spinTicks: 0 };
      }
      broadcastRoom(room, {
        type: 'match_start',
        settings: room.settings,
        roster: getRoomRoster(room)
      });
      break;
    }

    case 'return_to_lobby': {
      if (client.id !== room.hostId) break;
      room.started = false;
      room.trial = null;
      broadcastRoom(room, {
        type: 'lobby_return',
        settings: room.settings,
        roster: getRoomRoster(room)
      });
      break;
    }

    case 'state': {
      // Relay player transform, weapon, cheat flags (for visual effects like spinbot)
      client.state = msg.state || client.state;
      if (msg.stats) {
        client.stats = {
          kills: msg.stats.kills | 0,
          deaths: msg.stats.deaths | 0,
          headshots: msg.stats.headshots | 0,
          susScore: Number(msg.stats.susScore) || 0,
          snaps: msg.stats.snaps | 0,
          prefires: msg.stats.prefires | 0,
          spinTicks: msg.stats.spinTicks | 0
        };
      }
      if (Array.isArray(msg.activeCheats)) {
        client.activeCheats = msg.activeCheats.slice(0, 20).map(String);
        for (const ch of client.activeCheats) {
          client.cheatHistory.add(ch);
        }
      }
      if (msg.ping !== undefined) {
        client.ping = Math.max(0, Math.min(9999, Math.round(Number(msg.ping) || 0)));
      }
      broadcastRoom(room, {
        type: 'peer_state',
        id: client.id,
        state: client.state,
        stats: client.stats,
        ping: client.ping ?? 0,
        spinbot: client.activeCheats.includes('spinbot'),
        fakeLag: client.activeCheats.includes('fakelag')
      }, client.id);
      break;
    }

    case 'shoot': {
      broadcastRoom(room, {
        type: 'peer_shoot',
        id: client.id,
        origin: msg.origin,
        dir: msg.dir,
        weapon: msg.weapon,
        hitPos: msg.hitPos,
        hitPlayerId: msg.hitPlayerId || null,
        damage: msg.damage || 0,
        headshot: !!msg.headshot
      }, client.id);
      break;
    }

    case 'kill': {
      broadcastRoom(room, {
        type: 'kill_event',
        killerId: msg.killerId,
        killerName: msg.killerName,
        victimId: msg.victimId,
        victimName: msg.victimName,
        weapon: msg.weapon,
        headshot: !!msg.headshot,
        sus: !!msg.sus
      });
      break;
    }

    case 'chat': {
      const text = String(msg.text || '').trim().slice(0, 140);
      if (!text) break;
      broadcastRoom(room, {
        type: 'chat',
        senderId: client.id,
        senderName: client.name,
        team: client.team,
        text,
        ts: Date.now()
      });
      break;
    }

    case 'accuse': {
      if (!room.settings.hackusationsEnabled) {
        sendJson(client, { type: 'notice', text: 'Hackusations are disabled in this lobby.' });
        break;
      }
      if (room.trial) {
        sendJson(client, { type: 'notice', text: 'An Admin Trial is already in progress!' });
        break;
      }
      const targetId = String(msg.targetId || '');
      const targetClient = room.clients.get(targetId);
      const accusedName = targetClient ? targetClient.name : String(msg.targetName || 'Unknown');
      const reason = String(msg.reason || 'Suspicious Behavior').slice(0, 48);
      const evidence = msg.evidence || (targetClient ? {
        kills: targetClient.stats.kills,
        deaths: targetClient.stats.deaths,
        headshots: targetClient.stats.headshots,
        snaps: targetClient.stats.snaps,
        prefires: targetClient.stats.prefires,
        spinTicks: targetClient.stats.spinTicks,
        susScore: targetClient.stats.susScore
      } : {});
      const usedCheats = targetClient
        ? Array.from(targetClient.cheatHistory)
        : (Array.isArray(msg.usedCheats) ? msg.usedCheats : []);

      room.trial = {
        id: 'trial_' + Date.now(),
        accuserId: client.id,
        accuserName: client.name,
        targetId,
        targetName: accusedName,
        targetIsHuman: !!targetClient,
        reason,
        evidence,
        usedCheats,
        votes: new Map([[client.id, 'BAN']]),
        endsAt: Date.now() + 18000,
        resolved: false
      };

      broadcastRoom(room, {
        type: 'trial_start',
        trial: serializeTrial(room.trial)
      });

      // Auto-resolve after timer
      setTimeout(() => resolveTrial(room), 18500);
      break;
    }

    case 'vote': {
      if (!room.trial || room.trial.resolved) break;
      const choice = msg.choice === 'BAN' ? 'BAN' : 'INNOCENT';
      room.trial.votes.set(client.id, choice);
      broadcastRoom(room, {
        type: 'trial_update',
        trial: serializeTrial(room.trial)
      });
      // Early resolve if all active humans voted
      const activeHumans = Array.from(room.clients.values()).filter(c => !c.banned).length;
      if (room.trial.votes.size >= Math.max(1, activeHumans) && activeHumans > 1) {
        resolveTrial(room);
      }
      break;
    }

    case 'bot_votes': {
      // Host reports AI bot votes in shared multiplayer lobby
      if (!room.trial || room.trial.resolved || client.id !== room.hostId) break;
      if (Array.isArray(msg.votes)) {
        for (const v of msg.votes) {
          room.trial.votes.set(String(v.id), v.choice === 'BAN' ? 'BAN' : 'INNOCENT');
        }
        broadcastRoom(room, {
          type: 'trial_update',
          trial: serializeTrial(room.trial)
        });
      }
      break;
    }

    case 'round_event': {
      broadcastRoom(room, {
        type: 'round_event',
        event: msg.event,
        data: msg.data
      }, client.id);
      break;
    }

    case 'ping': {
      sendJson(client, { type: 'pong', ts: msg.ts });
      break;
    }
  }
}

function serializeTrial(t) {
  let banVotes = 0;
  let innocentVotes = 0;
  for (const v of t.votes.values()) {
    if (v === 'BAN') banVotes++;
    else innocentVotes++;
  }
  return {
    id: t.id,
    accuserId: t.accuserId,
    accuserName: t.accuserName,
    targetId: t.targetId,
    targetName: t.targetName,
    targetIsHuman: t.targetIsHuman,
    reason: t.reason,
    evidence: t.evidence,
    banVotes,
    innocentVotes,
    endsAt: t.endsAt,
    resolved: t.resolved
  };
}

function resolveTrial(room) {
  const t = room.trial;
  if (!t || t.resolved) return;
  t.resolved = true;

  let banVotes = 0;
  let innocentVotes = 0;
  for (const v of t.votes.values()) {
    if (v === 'BAN') banVotes++;
    else innocentVotes++;
  }

  const banned = banVotes > innocentVotes;
  const guilty = t.usedCheats.length > 0;
  // New rules: nobody gets permanently kicked!
  // - Guilty cheater: cheats cleared & hack-suspended for 2 rounds (handled on clients).
  // - False ban (innocent): false accuser pays $1000 fine to the accused (handled on clients).
  const targetClient = room.clients.get(t.targetId);
  if (banned && guilty && targetClient) {
    targetClient.activeCheats = [];
    targetClient.cheatHistory.clear();
  }

  broadcastRoom(room, {
    type: 'trial_result',
    trialId: t.id,
    targetId: t.targetId,
    targetName: t.targetName,
    accuserId: t.accuserId,
    accuserName: t.accuserName,
    banned,
    guilty,
    usedCheats: t.usedCheats,
    banVotes,
    innocentVotes
  });

  room.trial = null;
}

// Create HTTP server
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/info') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      port: PORT,
      lanIPs: getLocalIPs(),
      rooms: Array.from(rooms.values()).map(r => {
        const host = r.clients.get(r.hostId);
        return {
          id: r.id,
          mapId: r.settings.mapId,
          players: r.clients.size,
          maxPlayers: r.settings.teamSize * 2,
          teamSize: r.settings.teamSize,
          started: r.started,
          hostName: host ? host.name : 'Host',
          hacksEnabled: r.settings.hacksEnabled,
          roundsToWin: r.settings.roundsToWin
        };
      })
    }));
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(urlPath);
  } catch (_) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad Request');
    return;
  }
  const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^[/\\]+/, '');
  const filePath = path.resolve(PUBLIC_DIR, relPath);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

// Upgrade HTTP -> WebSocket
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }

  const acceptKey = crypto
    .createHash('sha1')
    .update(key + WS_GUID)
    .digest('base64');

  socket.write([
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${acceptKey}`,
    '',
    ''
  ].join('\r\n'));

  const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  const roomId = reqUrl.searchParams.get('room') || 'OVERPASS_04';
  const room = getRoom(roomId);
  const clientId = 'p_' + crypto.randomBytes(4).toString('hex');

  const client = {
    id: clientId,
    name: 'Player',
    team: 'CT',
    room,
    socket,
    closed: false,
    banned: false,
    state: null,
    activeCheats: [],
    cheatHistory: new Set(),
    stats: { kills: 0, deaths: 0, headshots: 0, susScore: 0, snaps: 0, prefires: 0, spinTicks: 0 }
  };

  room.clients.set(clientId, client);

  let buffer = Buffer.alloc(0);

  socket.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 2) {
      const byte0 = buffer[0];
      const byte1 = buffer[1];
      const opcode = byte0 & 0x0f;
      const masked = (byte1 & 0x80) !== 0;
      let payloadLen = byte1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buffer.length < 4) return;
        payloadLen = buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buffer.length < 10) return;
        payloadLen = Number(buffer.readBigUInt64BE(2));
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      if (buffer.length < offset + maskLen + payloadLen) return;

      let payload = buffer.subarray(offset + maskLen, offset + maskLen + payloadLen);
      if (masked) {
        const mask = buffer.subarray(offset, offset + 4);
        const unmasked = Buffer.alloc(payloadLen);
        for (let i = 0; i < payloadLen; i++) {
          unmasked[i] = payload[i] ^ mask[i % 4];
        }
        payload = unmasked;
      }

      buffer = buffer.subarray(offset + maskLen + payloadLen);

      if (opcode === 0x08) {
        // Close
        socket.end();
        return;
      }
      if (opcode === 0x09) {
        // Ping -> Pong
        const pong = Buffer.concat([Buffer.from([0x8a, payload.length]), payload]);
        socket.write(pong);
        continue;
      }
      if (opcode === 0x01) {
        try {
          const msg = JSON.parse(payload.toString('utf8'));
          handleMessage(client, msg);
        } catch (_) {
          // ignore malformed JSON
        }
      }
    }
  });

  const cleanup = () => {
    if (client.closed) return;
    client.closed = true;
    room.clients.delete(clientId);
    if (room.hostId === clientId) {
      const next = room.clients.keys().next();
      room.hostId = next.done ? null : next.value;
    }
    broadcastRoom(room, {
      type: 'peer_leave',
      id: clientId,
      newHostId: room.hostId,
      roster: getRoomRoster(room)
    });
    if (room.clients.size === 0) {
      rooms.delete(room.id);
    }
  };

  socket.on('close', cleanup);
  socket.on('error', cleanup);
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalIPs();
  console.log('\n=== BANHAMMER \'04 DEDICATED SERVER ===');
  console.log(`Local:   http://localhost:${PORT}`);
  for (const ip of ips) {
    console.log(`LAN:     http://${ip}:${PORT}`);
  }
  console.log('VAC Status: DISABLED (Have fun!)\n');
});
