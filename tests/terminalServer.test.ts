import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import test from 'node:test';
import {
  createTerminalServer,
  decodeWsFrames,
  encodeWsFrame,
} from '../server/terminal-server.mjs';

function createMaskedClientFrame(text: string, opcode = 0x1): Buffer {
  const payload = Buffer.from(text, 'utf8');
  const mask = crypto.randomBytes(4);
  const masked = Buffer.allocUnsafe(payload.length);
  for (let i = 0; i < payload.length; i += 1) {
    masked[i] = payload[i] ^ mask[i % 4];
  }

  let header: Buffer;
  if (payload.length < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | opcode;
    header[1] = 0x80 | payload.length;
  } else {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | opcode;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(payload.length, 2);
  }
  return Buffer.concat([header, mask, masked]);
}

function connectRawWs(port: number): Promise<{
  sendJson: (obj: unknown) => void;
  nextMessage: () => Promise<Record<string, unknown>>;
  close: () => void;
}> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    const key = crypto.randomBytes(16).toString('base64');
    let upgraded = false;
    let rx = Buffer.alloc(0);
    const queue: Record<string, unknown>[] = [];
    const waiters: ((msg: Record<string, unknown>) => void)[] = [];

    socket.on('connect', () => {
      socket.write(
        [
          'GET / HTTP/1.1',
          `Host: 127.0.0.1:${port}`,
          'Upgrade: websocket',
          'Connection: Upgrade',
          `Sec-WebSocket-Key: ${key}`,
          'Sec-WebSocket-Version: 13',
          '\r\n',
        ].join('\r\n')
      );
    });

    socket.on('data', (chunk) => {
      rx = Buffer.concat([rx, chunk]);
      if (!upgraded) {
        const idx = rx.indexOf('\r\n\r\n');
        if (idx === -1) return;
        upgraded = true;
        rx = rx.subarray(idx + 4);
        resolve({
          sendJson: (obj: unknown) => {
            socket.write(createMaskedClientFrame(JSON.stringify(obj)));
          },
          nextMessage: () => {
            if (queue.length > 0) {
              return Promise.resolve(queue.shift()!);
            }
            return new Promise((res) => waiters.push(res));
          },
          close: () => socket.destroy(),
        });
      }

      if (rx.length > 0) {
        const { frames, remaining } = decodeWsFrames(rx);
        rx = remaining;
        for (const frame of frames) {
          if (frame.opcode === 0x1) {
            const parsed = JSON.parse(frame.payload.toString('utf8')) as Record<
              string,
              unknown
            >;
            const waiter = waiters.shift();
            if (waiter) waiter(parsed);
            else queue.push(parsed);
          }
        }
      }
    });

    socket.on('error', reject);
  });
}

test('encodeWsFrame and decodeWsFrames roundtrip short and medium payloads', () => {
  const shortMsg = 'Hello Terminal!';
  const shortFrame = encodeWsFrame(shortMsg);
  const decodedShort = decodeWsFrames(shortFrame);
  assert.equal(decodedShort.frames.length, 1);
  assert.equal(decodedShort.frames[0].payload.toString('utf8'), shortMsg);
  assert.equal(decodedShort.remaining.length, 0);

  const medMsg = 'x'.repeat(512);
  const medFrame = encodeWsFrame(medMsg);
  const decodedMed = decodeWsFrames(medFrame);
  assert.equal(decodedMed.frames.length, 1);
  assert.equal(decodedMed.frames[0].payload.toString('utf8'), medMsg);
});

test('decodeWsFrames unmasks client frames accurately', () => {
  const text = JSON.stringify({ type: 'stdin', data: '10 20' });
  const masked = createMaskedClientFrame(text);
  const { frames } = decodeWsFrames(masked);
  assert.equal(frames.length, 1);
  assert.equal(frames[0].payload.toString('utf8'), text);
});

test('terminal server handles HTTP root, ping/pong, and validation errors', async () => {
  const server = createTerminalServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as net.AddressInfo;

  try {
    const status = await new Promise<number>((resolve, reject) => {
      http
        .get(`http://127.0.0.1:${addr.port}/`, (res) => {
          res.resume();
          resolve(res.statusCode ?? 0);
        })
        .on('error', reject);
    });
    assert.equal(status, 200);

    const client = await connectRawWs(addr.port);
    client.sendJson({ type: 'ping' });
    const pong = await client.nextMessage();
    assert.equal(pong.type, 'pong');

    client.sendJson({ type: 'run', language: 'c', sourceCode: '   ' });
    const err = await client.nextMessage();
    assert.equal(err.type, 'error');
    assert.match(String(err.message), /empty/i);

    client.close();
  } finally {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
