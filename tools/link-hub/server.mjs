// ResQNet 本机中继（无依赖 WebSocket 服务）
// 用途：没有 LoRa 硬件时，让现场端 PWA/APK、网页管理端、电脑端走同一个 WebSocket 互通。
// 用法：
//   node tools/link-hub/server.mjs                 # 监听 0.0.0.0:8088
//   PORT=8090 node tools/link-hub/server.mjs
// 现场端设置里填：ws://<电脑IP>:8088/field
// 管理端设置里填：ws://<电脑IP>:8088/console
import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT || 8088);
const HOST = process.env.HOST || '0.0.0.0';

/** @type {Set<{socket: import('node:net').Socket, role: 'field'|'console'|'unknown', nodeId?: string, name?: string}>} */
const clients = new Set();
const lastPositions = new Map();

function encodeFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x81, len]);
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

function send(client, obj) {
  if (!client || client.socket.destroyed) return;
  client.socket.write(encodeFrame(JSON.stringify(obj)));
}

function decodeFrames(buffer) {
  const frames = [];
  let offset = 0;
  while (offset + 2 <= buffer.length) {
    const b1 = buffer[offset];
    const b2 = buffer[offset + 1];
    const opcode = b1 & 0x0f;
    const masked = (b2 & 0x80) !== 0;
    let len = b2 & 0x7f;
    let pos = offset + 2;
    if (len === 126) {
      if (pos + 2 > buffer.length) break;
      len = buffer.readUInt16BE(pos);
      pos += 2;
    } else if (len === 127) {
      if (pos + 8 > buffer.length) break;
      len = Number(buffer.readBigUInt64BE(pos));
      pos += 8;
    }
    const maskKey = masked ? buffer.subarray(pos, pos + 4) : null;
    if (masked) pos += 4;
    if (pos + len > buffer.length) break;
    const payload = Buffer.from(buffer.subarray(pos, pos + len));
    if (maskKey) {
      for (let i = 0; i < payload.length; i += 1) payload[i] ^= maskKey[i % 4];
    }
    offset = pos + len;
    if (opcode === 0x8) frames.push({ type: 'close' });
    else if (opcode === 0x9) frames.push({ type: 'ping', data: payload });
    else if (opcode === 0x1) frames.push({ type: 'text', data: payload.toString('utf8') });
  }
  return { frames, rest: buffer.subarray(offset) };
}

function roleFromUrl(url) {
  if (url.startsWith('/field')) return 'field';
  if (url.startsWith('/console')) return 'console';
  return 'unknown';
}

function broadcastTo(role, obj, except) {
  for (const client of clients) {
    if (client.role === role && client !== except) send(client, obj);
  }
}

function fieldNodeId(msg) {
  const raw = String(msg.nodeId || msg.name || 'field');
  return raw.startsWith('field-') ? raw : `field-${raw}`;
}

function handleFieldMessage(client, msg) {
  const type = String(msg.type || '');
  if (type === 'hello') {
    client.nodeId = fieldNodeId(msg);
    client.name = String(msg.name || client.nodeId);
    send(client, { type: 'hello', role: 'hub' });
    console.log(`[hub] field online: ${client.name}`);
    return;
  }
  const nodeId = client.nodeId || fieldNodeId(msg);
  client.nodeId = nodeId;
  if (msg.name) client.name = String(msg.name);

  if (type === 'position' || type === 'sos') {
    const payload = {
      type,
      nodeId,
      name: client.name,
      role: 'phone',
      lat: Number(msg.lat || 0),
      lon: Number(msg.lon || 0),
      battery: Number.isFinite(Number(msg.battery)) ? Number(msg.battery) : 0.8,
      ts: Number(msg.ts) || Date.now(),
      ...(type === 'sos' ? { note: String(msg.note || '一键求救'), level: Number(msg.level) || 3 } : {}),
    };
    lastPositions.set(nodeId, payload);
    broadcastTo('console', payload);
    broadcastTo('field', { ...payload, type: 'peer' }, client);
    console.log(`[hub] ${type} <- ${client.name} ${payload.lat.toFixed(5)},${payload.lon.toFixed(5)}`);
    return;
  }
  if (type === 'text') {
    const payload = {
      type: 'text',
      nodeId,
      name: client.name,
      text: String(msg.text || ''),
      ts: Number(msg.ts) || Date.now(),
    };
    broadcastTo('console', payload);
    broadcastTo('field', { type: 'peerText', nodeId, name: client.name, text: payload.text, ts: payload.ts }, client);
    console.log(`[hub] text <- ${client.name}: ${payload.text}`);
    return;
  }
  if (type === 'ack') {
    broadcastTo('console', { type: 'ack', messageId: msg.messageId, ok: true });
    return;
  }
  if (type === 'rtc-offer' || type === 'rtc-answer' || type === 'rtc-hello' || type === 'rtc-close') {
    const room = String(msg.room || '').trim();
    if (!room) return;
    broadcastTo('field', {
      type,
      room,
      code: msg.code,
      from: nodeId,
      fromName: client.name,
      ts: Date.now(),
    }, client);
    console.log(`[hub] ${type} room=${room} from ${client.name}`);
  }
}

function handleConsoleMessage(client, msg) {
  const type = String(msg.type || '');
  if (type === 'auth') {
    console.log(`[hub] console auth: ${msg.channel || '(default)'}`);
    return;
  }
  if (type === 'command') {
    const to = String(msg.to || '*');
    const payload = { type: 'command', id: msg.id, to, text: String(msg.text || ''), ts: Number(msg.ts) || Date.now() };
    let matched = 0;
    for (const field of clients) {
      if (field.role !== 'field') continue;
      if (to === '*' || field.nodeId === to || field.name === to) {
        send(field, payload);
        matched += 1;
      }
    }
    send(client, { type: 'ack', messageId: msg.id, ok: matched > 0 });
    console.log(`[hub] command -> ${to} (${matched} field) ${payload.text}`);
  }
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
  res.end(
    'ResQNet link hub\n' +
      `field:   ws://<host>:${PORT}/field\n` +
      `console: ws://<host>:${PORT}/console\n`
  );
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );

  const client = { socket, role: roleFromUrl(String(req.url || '/')) };
  clients.add(client);
  console.log(`[hub] ${client.role} connected from ${req.socket.remoteAddress}`);
  send(client, { type: 'hello', gateway: 'link-hub', role: client.role });

  if (client.role === 'console') {
    for (const pos of lastPositions.values()) send(client, pos);
  }

  let pending = Buffer.alloc(0);
  socket.on('data', (chunk) => {
    pending = Buffer.concat([pending, chunk]);
    const { frames, rest } = decodeFrames(pending);
    pending = rest;
    for (const frame of frames) {
      if (frame.type === 'close') {
        socket.end();
        continue;
      }
      if (frame.type === 'ping') {
        socket.write(Buffer.from([0x8a, 0x00]));
        continue;
      }
      if (frame.type !== 'text') continue;
      let msg;
      try {
        msg = JSON.parse(frame.data);
      } catch {
        continue;
      }
      if (client.role === 'field') handleFieldMessage(client, msg);
      else if (client.role === 'console') handleConsoleMessage(client, msg);
    }
  });

  socket.on('close', () => {
    clients.delete(client);
    console.log(`[hub] ${client.role} disconnected`);
  });
  socket.on('error', () => clients.delete(client));
});

server.listen(PORT, HOST, () => {
  console.log(`ResQNet link hub on ws://${HOST}:${PORT}/`);
  console.log(`  field   ws://<本机IP>:${PORT}/field`);
  console.log(`  console ws://<本机IP>:${PORT}/console`);
});
