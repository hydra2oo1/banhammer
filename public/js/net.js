// Lightweight WebSocket client for BANHAMMER '04 multiplayer rooms
export class NetClient {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.id = null;
    this.isHost = false;
    this.handlers = new Map();
  }

  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, []);
    this.handlers.get(type).push(fn);
  }

  emit(type, data) {
    const list = this.handlers.get(type);
    if (list) list.forEach(fn => fn(data));
  }

  connect(roomId, name, team, settings = null) {
    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${location.host}/ws?room=${encodeURIComponent(roomId)}`;
      let settled = false;

      try {
        this.ws = new WebSocket(url);
      } catch (err) {
        reject(err);
        return;
      }

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('Connection timeout'));
        }
      }, 4500);

      this.ws.onopen = () => {
        this.connected = true;
        this.send({ type: 'join', name, team, settings });
      };

      this.ws.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        if (msg.type === 'error' && !settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(msg.text || 'Could not join lobby'));
          return;
        }
        if (msg.type === 'welcome' && !settled) {
          this.id = msg.id;
          this.isHost = !!msg.isHost;
          settled = true;
          clearTimeout(timer);
          resolve(msg);
        }
        this.emit(msg.type, msg);
      };

      this.ws.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error('WebSocket error'));
        }
      };

      this.ws.onclose = () => {
        this.connected = false;
        this.emit('disconnect', {});
      };
    });
  }

  send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  close() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
  }
}
