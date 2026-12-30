import { spawn, execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_CODE_BYTES = 50_000;
const MAX_STDIN_BYTES = 16_000;
const MAX_OUTPUT_CHARS = 64_000;
const COMPILE_TIMEOUT_MS = 12_000;
const RUN_TIMEOUT_MS = 60_000;

const UNBUF_HEADER = `#include <stdio.h>
static void __attribute__((constructor)) _codeflow_unbuffer_io(void) {
  setvbuf(stdout, NULL, _IONBF, 0);
  setvbuf(stderr, NULL, _IONBF, 0);
}
`;

export function encodeWsFrame(payload, opcode = 0x1) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload), 'utf8');
  const len = data.length;
  let header;

  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  return Buffer.concat([header, data]);
}

export function decodeWsFrames(buffer) {
  const frames = [];
  let offset = 0;

  while (offset + 2 <= buffer.length) {
    const firstByte = buffer[offset];
    const secondByte = buffer[offset + 1];
    const fin = (firstByte & 0x80) !== 0;
    const opcode = firstByte & 0x0f;
    const masked = (secondByte & 0x80) !== 0;
    let payloadLen = secondByte & 0x7f;
    let cursor = offset + 2;

    if (payloadLen === 126) {
      if (cursor + 2 > buffer.length) break;
      payloadLen = buffer.readUInt16BE(cursor);
      cursor += 2;
    } else if (payloadLen === 127) {
      if (cursor + 8 > buffer.length) break;
      const bigLen = buffer.readBigUInt64BE(cursor);
      if (bigLen > BigInt(10 * 1024 * 1024)) {
        throw new Error('WebSocket frame too large');
      }
      payloadLen = Number(bigLen);
      cursor += 8;
    }

    const maskBytes = masked ? 4 : 0;
    if (cursor + maskBytes + payloadLen > buffer.length) break;

    let payload = buffer.subarray(cursor + maskBytes, cursor + maskBytes + payloadLen);
    if (masked) {
      const mask = buffer.subarray(cursor, cursor + 4);
      const unmasked = Buffer.allocUnsafe(payloadLen);
      for (let i = 0; i < payloadLen; i += 1) {
        unmasked[i] = payload[i] ^ mask[i % 4];
      }
      payload = unmasked;
    }

    frames.push({ fin, opcode, payload });
    offset = cursor + maskBytes + payloadLen;
  }

  return { frames, remaining: buffer.subarray(offset) };
}

function killProcessTree(child) {
  if (!child || child.killed || child.exitCode !== null) return;
  try {
    if (process.platform === 'win32' && child.pid) {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
    } else {
      child.kill('SIGKILL');
    }
  } catch {
    try {
      child.kill();
    } catch {
      // ignore
    }
  }
}

function cleanupDir(dirPath) {
  if (!dirPath) return;
  try {
    fs.rmSync(dirPath, { recursive: true, force: true });
  } catch {
    // ignore cleanup errors
  }
}

function execCommand(cmd, args, cwd, timeoutMs) {
  return new Promise((resolve) => {
    try {
      const child = execFile(
        cmd,
        args,
        { cwd, timeout: timeoutMs, maxBuffer: 1024 * 1024, windowsHide: true },
        (error, stdout, stderr) => {
          if (error) {
            resolve({
              ok: false,
              timedOut: Boolean(error.killed),
              output: (stderr || stdout || error.message || 'Command failed').trim(),
            });
            return;
          }
          resolve({
            ok: true,
            timedOut: false,
            output: (stderr || stdout || '').trim(),
          });
        }
      );
      child.on('error', (err) => {
        resolve({
          ok: false,
          timedOut: false,
          output: err.message,
        });
      });
    } catch (err) {
      resolve({
        ok: false,
        timedOut: false,
        output: err instanceof Error ? err.message : 'Command failed to spawn',
      });
    }
  });
}

function detectJavaClassName(sourceCode) {
  const match = sourceCode.match(/\bpublic\s+class\s+([A-Za-z_]\w*)/);
  return match?.[1] || 'Main';
}

function commandExists(cmd, args = ['--version']) {
  return new Promise((resolve) => {
    try {
      const child = execFile(
        cmd,
        args,
        { timeout: 2000, windowsHide: true },
        (err) => {
          resolve(!err || err.code !== 'ENOENT');
        }
      );
      child.on('error', () => resolve(false));
    } catch {
      resolve(false);
    }
  });
}

async function resolvePythonCmd() {
  if (await commandExists('python', ['--version'])) return 'python';
  if (await commandExists('python3', ['--version'])) return 'python3';
  return 'python';
}

export function createTerminalServer(options = {}) {
  const runTimeoutMs = options.runTimeoutMs ?? RUN_TIMEOUT_MS;
  const compileTimeoutMs = options.compileTimeoutMs ?? COMPILE_TIMEOUT_MS;
  const maxOutputChars = options.maxOutputChars ?? MAX_OUTPUT_CHARS;

  const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.url === '/health') {
      const [c, cpp, py, java] = await Promise.all([
        commandExists('gcc'),
        commandExists('g++'),
        commandExists('python').then((ok) => ok || commandExists('python3')),
        commandExists('javac', ['-version']),
      ]);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          languages: { c, cpp, python: py, java },
        })
      );
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('CodeFlowAI Interactive Terminal WebSocket Server');
  });

  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    if (!key || Array.isArray(key)) {
      socket.destroy();
      return;
    }

    const accept = crypto
      .createHash('sha1')
      .update(`${key}${WS_GUID}`)
      .digest('base64');

    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '\r\n',
      ].join('\r\n')
    );

    const sendJson = (obj) => {
      if (socket.destroyed || !socket.writable) return;
      try {
        socket.write(encodeWsFrame(JSON.stringify(obj), 0x1));
      } catch {
        // ignore write errors on closing socket
      }
    };

    const session = {
      child: null,
      workDir: null,
      timeoutTimer: null,
      isRunning: false,
      stopped: false,
      outputChars: 0,
      startedAt: 0,
    };

    const cleanupSession = () => {
      if (session.timeoutTimer) {
        clearTimeout(session.timeoutTimer);
        session.timeoutTimer = null;
      }
      if (session.child) {
        killProcessTree(session.child);
        session.child = null;
      }
      if (session.workDir) {
        cleanupDir(session.workDir);
        session.workDir = null;
      }
      session.isRunning = false;
      session.outputChars = 0;
    };

    const startExecution = async ({ language, sourceCode }) => {
      if (session.isRunning) {
        sendJson({
          type: 'error',
          message: 'A program is already running. Stop it before starting a new run.',
        });
        return;
      }

      if (!['c', 'cpp', 'python', 'java'].includes(language)) {
        sendJson({ type: 'error', message: `Unsupported language: ${language}` });
        return;
      }

      if (typeof sourceCode !== 'string' || !sourceCode.trim()) {
        sendJson({ type: 'error', message: 'Source code is empty.' });
        return;
      }

      if (Buffer.byteLength(sourceCode, 'utf8') > MAX_CODE_BYTES) {
        sendJson({
          type: 'error',
          message: 'Source code exceeds 50 KB limit.',
        });
        return;
      }

      session.isRunning = true;
      session.stopped = false;
      session.outputChars = 0;
      session.startedAt = Date.now();
      const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codeflow-term-'));
      session.workDir = workDir;

      try {
        let runCmd = '';
        let runArgs = [];
        const env = { ...process.env, PYTHONUNBUFFERED: '1' };

        if (language === 'c' || language === 'cpp') {
          const isCpp = language === 'cpp';
          const compiler = isCpp ? 'g++' : 'gcc';
          const srcFile = path.join(workDir, isCpp ? 'main.cpp' : 'main.c');
          const headerFile = path.join(workDir, '_cf_io.h');
          const outFile = path.join(
            workDir,
            process.platform === 'win32' ? 'program.exe' : 'program'
          );

          fs.writeFileSync(headerFile, UNBUF_HEADER, 'utf8');
          fs.writeFileSync(srcFile, sourceCode, 'utf8');

          sendJson({ type: 'status', state: 'compiling' });
          const compileRes = await execCommand(
            compiler,
            ['-include', headerFile, srcFile, '-o', outFile],
            workDir,
            compileTimeoutMs
          );

          if (session.stopped) {
            cleanupSession();
            return;
          }

          if (!compileRes.ok) {
            sendJson({
              type: 'compile_error',
              data: compileRes.timedOut
                ? 'Compilation timed out.'
                : compileRes.output || 'Compilation failed.',
            });
            sendJson({
              type: 'exit',
              exitCode: 1,
              executionTimeMs: Date.now() - session.startedAt,
              timedOut: compileRes.timedOut,
            });
            cleanupSession();
            return;
          }

          runCmd = outFile;
          runArgs = [];
        } else if (language === 'python') {
          const srcFile = path.join(workDir, 'main.py');
          fs.writeFileSync(srcFile, sourceCode, 'utf8');
          runCmd = await resolvePythonCmd();
          runArgs = ['-u', srcFile];
        } else if (language === 'java') {
          const className = detectJavaClassName(sourceCode);
          const srcFile = path.join(workDir, `${className}.java`);
          fs.writeFileSync(srcFile, sourceCode, 'utf8');

          sendJson({ type: 'status', state: 'compiling' });
          const compileRes = await execCommand(
            'javac',
            [srcFile],
            workDir,
            compileTimeoutMs
          );

          if (session.stopped) {
            cleanupSession();
            return;
          }

          if (!compileRes.ok) {
            sendJson({
              type: 'compile_error',
              data: compileRes.timedOut
                ? 'Compilation timed out.'
                : compileRes.output || 'Compilation failed.',
            });
            sendJson({
              type: 'exit',
              exitCode: 1,
              executionTimeMs: Date.now() - session.startedAt,
              timedOut: compileRes.timedOut,
            });
            cleanupSession();
            return;
          }

          runCmd = 'java';
          runArgs = ['-cp', workDir, className];
        }

        if (session.stopped) {
          cleanupSession();
          return;
        }

        sendJson({ type: 'status', state: 'running' });
        const execStart = Date.now();
        const child = spawn(runCmd, runArgs, {
          cwd: workDir,
          env,
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true,
        });
        session.child = child;

        let timedOut = false;
        let outputLimitExceeded = false;

        session.timeoutTimer = setTimeout(() => {
          timedOut = true;
          sendJson({
            type: 'stderr',
            data: `\nExecution timed out after ${Math.round(runTimeoutMs / 1000)}s.\n`,
          });
          killProcessTree(child);
        }, runTimeoutMs);

        const handleChunk = (streamType, chunk) => {
          if (outputLimitExceeded || session.stopped) return;
          const text = chunk.toString('utf8');
          session.outputChars += text.length;
          if (session.outputChars > maxOutputChars) {
            outputLimitExceeded = true;
            sendJson({
              type: 'stderr',
              data: '\nOutput limit exceeded (64 KB). Process terminated (possible infinite loop).\n',
            });
            killProcessTree(child);
            return;
          }
          sendJson({ type: streamType, data: text });
        };

        child.stdout?.on('data', (chunk) => handleChunk('stdout', chunk));
        child.stderr?.on('data', (chunk) => handleChunk('stderr', chunk));

        child.on('error', (err) => {
          sendJson({
            type: 'error',
            message: `Failed to start process: ${err.message}`,
          });
          sendJson({
            type: 'exit',
            exitCode: 1,
            executionTimeMs: Date.now() - execStart,
            timedOut: false,
          });
          cleanupSession();
        });

        child.on('close', (code, signal) => {
          const elapsed = Date.now() - execStart;
          if (!session.stopped) {
            sendJson({
              type: 'exit',
              exitCode: outputLimitExceeded ? 1 : code,
              executionTimeMs: elapsed,
              timedOut,
              signal: signal ?? null,
            });
          }
          cleanupSession();
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Execution failed';
        sendJson({ type: 'error', message: msg });
        sendJson({
          type: 'exit',
          exitCode: 1,
          executionTimeMs: Date.now() - session.startedAt,
          timedOut: false,
        });
        cleanupSession();
      }
    };

    let rxBuffer = Buffer.alloc(0);
    let fragmentedChunks = [];

    socket.on('data', (chunk) => {
      rxBuffer = Buffer.concat([rxBuffer, chunk]);
      let decoded;
      try {
        decoded = decodeWsFrames(rxBuffer);
      } catch {
        socket.destroy();
        return;
      }
      rxBuffer = decoded.remaining;

      for (const frame of decoded.frames) {
        if (frame.opcode === 0x8) {
          // Close
          try {
            socket.write(encodeWsFrame(Buffer.alloc(0), 0x8));
          } catch {
            // ignore
          }
          cleanupSession();
          socket.end();
          return;
        }
        if (frame.opcode === 0x9) {
          // Ping -> Pong
          try {
            socket.write(encodeWsFrame(frame.payload, 0xA));
          } catch {
            // ignore
          }
          continue;
        }
        if (frame.opcode === 0xA) {
          continue;
        }
        if (frame.opcode === 0x1 || frame.opcode === 0x0) {
          fragmentedChunks.push(frame.payload);
          if (!frame.fin) continue;
          const fullText = Buffer.concat(fragmentedChunks).toString('utf8');
          fragmentedChunks = [];

          let msg;
          try {
            msg = JSON.parse(fullText);
          } catch {
            sendJson({ type: 'error', message: 'Invalid JSON message' });
            continue;
          }

          if (msg.type === 'ping') {
            sendJson({ type: 'pong' });
          } else if (msg.type === 'run') {
            void startExecution({
              language: msg.language,
              sourceCode: msg.sourceCode,
            });
          } else if (msg.type === 'stdin') {
            const text = typeof msg.data === 'string' ? msg.data : '';
            if (Buffer.byteLength(text, 'utf8') > MAX_STDIN_BYTES) {
              sendJson({ type: 'error', message: 'Input line exceeds 16 KB limit.' });
              continue;
            }
            if (session.child?.stdin && !session.child.stdin.destroyed) {
              const payload = text.endsWith('\n') ? text : `${text}\n`;
              session.child.stdin.write(payload);
            }
          } else if (msg.type === 'stop') {
            session.stopped = true;
            if (session.isRunning) {
              sendJson({
                type: 'stderr',
                data: '\n[Execution stopped by user]\n',
              });
              sendJson({
                type: 'exit',
                exitCode: null,
                executionTimeMs: Date.now() - session.startedAt,
                timedOut: false,
                stopped: true,
              });
            }
            cleanupSession();
          }
        }
      }
    });

    socket.on('close', () => {
      session.stopped = true;
      cleanupSession();
    });

    socket.on('error', () => {
      session.stopped = true;
      cleanupSession();
    });
  });

  return server;
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const port = Number.parseInt(
    process.env.PORT || process.env.TERMINAL_SERVER_PORT || '8787',
    10
  );
  const host =
    process.env.TERMINAL_SERVER_HOST ||
    (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
  const server = createTerminalServer();
  server.listen(port, host, () => {
    console.log(
      `[CodeFlowAI] Interactive Terminal Server listening on ws://${host}:${port}`
    );
  });
}
