import { ExecutionResult, SupportedLanguage } from '@/types/analysis';

export type TerminalStatus =
  | 'idle'
  | 'connecting'
  | 'compiling'
  | 'running'
  | 'waiting_input'
  | 'completed'
  | 'error'
  | 'stopped';

export type TerminalEntryKind =
  | 'stdout'
  | 'stderr'
  | 'stdin'
  | 'compile_error'
  | 'system';

export interface TerminalEntry {
  id: string;
  kind: TerminalEntryKind;
  text: string;
}

export interface TerminalExitInfo {
  exitCode: number | null;
  executionTimeMs: number | null;
  timedOut: boolean;
  stopped: boolean;
  signal?: string | null;
}

export interface InteractiveExecutionCallbacks {
  onStatus: (status: TerminalStatus) => void;
  onEntry: (kind: TerminalEntryKind, text: string) => void;
  onExit: (info: TerminalExitInfo, finalResult: ExecutionResult) => void;
  onError: (message: string) => void;
}

export interface InteractiveExecutionSession {
  sendInput: (line: string) => boolean;
  stop: () => void;
  dispose: () => void;
}

export function getTerminalWsUrl(): string | null {
  const configured = process.env.EXPO_PUBLIC_TERMINAL_WS_URL?.trim();
  if (configured) return configured;

  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return `ws://${host}:8787`;
    }
    return null;
  }

  return 'ws://localhost:8787';
}

let entrySeq = 0;

export function appendTerminalEntry(
  entries: TerminalEntry[],
  kind: TerminalEntryKind,
  text: string
): TerminalEntry[] {
  if (!text) return entries;
  const last = entries[entries.length - 1];
  if (last && last.kind === kind && (kind === 'stdout' || kind === 'stderr')) {
    const updated = entries.slice(0, -1);
    updated.push({ ...last, text: `${last.text}${text}` });
    return updated;
  }
  entrySeq += 1;
  return [...entries, { id: `term-${entrySeq}`, kind, text }];
}

export function startInteractiveExecution(
  language: SupportedLanguage,
  sourceCode: string,
  callbacks: InteractiveExecutionCallbacks
): InteractiveExecutionSession {
  const wsUrl = getTerminalWsUrl();
  if (!wsUrl) {
    const msg =
      'Interactive WebSocket server URL is not configured (EXPO_PUBLIC_TERMINAL_WS_URL).';
    callbacks.onError(msg);
    callbacks.onStatus('error');
    callbacks.onExit(
      { exitCode: null, executionTimeMs: null, timedOut: false, stopped: false },
      {
        stdout: '',
        stderr: msg,
        compileOutput: '',
        exitCode: null,
        executionTimeMs: null,
        timedOut: false,
        provider: 'interactive-ws',
      }
    );
    return {
      sendInput: () => false,
      stop: () => {},
      dispose: () => {},
    };
  }
  let ws: WebSocket | null = null;
  let closed = false;
  let exited = false;
  let stoppedByUser = false;

  let stdoutAcc = '';
  let stderrAcc = '';
  let compileErrorAcc = '';

  callbacks.onStatus('connecting');

  try {
    ws = new WebSocket(wsUrl);
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : `Failed to open WebSocket connection to ${wsUrl}`;
    callbacks.onError(msg);
    callbacks.onStatus('error');
    return {
      sendInput: () => false,
      stop: () => {},
      dispose: () => {},
    };
  }

  const connectTimer = setTimeout(() => {
    if (ws && ws.readyState === WebSocket.CONNECTING && !closed) {
      closed = true;
      try {
        ws.close();
      } catch {
        // ignore
      }
      const msg = `Connection timed out to interactive terminal server (${wsUrl}). Start the server with "npm run terminal-server".`;
      callbacks.onError(msg);
      callbacks.onStatus('error');
      if (!exited) {
        exited = true;
        callbacks.onExit(
          { exitCode: null, executionTimeMs: null, timedOut: false, stopped: false },
          {
            stdout: stdoutAcc,
            stderr: msg,
            compileOutput: compileErrorAcc,
            exitCode: null,
            executionTimeMs: null,
            timedOut: false,
            provider: 'interactive-ws',
          }
        );
      }
    }
  }, 4500);

  ws.onopen = () => {
    clearTimeout(connectTimer);
    if (closed || !ws) return;
    ws.send(
      JSON.stringify({
        type: 'run',
        language,
        sourceCode,
      })
    );
  };

  ws.onmessage = (event) => {
    if (closed) return;
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(String(event.data));
    } catch {
      return;
    }

    switch (msg.type) {
      case 'status': {
        const state = msg.state;
        if (state === 'compiling' || state === 'running') {
          callbacks.onStatus(state);
        }
        break;
      }
      case 'stdout': {
        const text = typeof msg.data === 'string' ? msg.data : '';
        stdoutAcc += text;
        callbacks.onEntry('stdout', text);
        break;
      }
      case 'stderr': {
        const text = typeof msg.data === 'string' ? msg.data : '';
        stderrAcc += text;
        callbacks.onEntry('stderr', text);
        break;
      }
      case 'compile_error': {
        const text = typeof msg.data === 'string' ? msg.data : '';
        compileErrorAcc += text;
        callbacks.onEntry('compile_error', text);
        break;
      }
      case 'error': {
        const message =
          typeof msg.message === 'string' ? msg.message : 'Execution error';
        stderrAcc += (stderrAcc ? '\n' : '') + message;
        callbacks.onError(message);
        break;
      }
      case 'exit': {
        exited = true;
        const exitCode =
          typeof msg.exitCode === 'number' ? msg.exitCode : null;
        const executionTimeMs =
          typeof msg.executionTimeMs === 'number' ? msg.executionTimeMs : null;
        const timedOut = Boolean(msg.timedOut);
        const stopped = Boolean(msg.stopped) || stoppedByUser;
        const signal = typeof msg.signal === 'string' ? msg.signal : null;

        const hasError =
          Boolean(compileErrorAcc) ||
          Boolean(stderrAcc) ||
          timedOut ||
          (exitCode !== null && exitCode !== 0);

        if (stopped) {
          callbacks.onStatus('stopped');
        } else if (hasError) {
          callbacks.onStatus('error');
        } else {
          callbacks.onStatus('completed');
        }

        callbacks.onExit(
          { exitCode, executionTimeMs, timedOut, stopped, signal },
          {
            stdout: stdoutAcc,
            stderr: stderrAcc,
            compileOutput: compileErrorAcc,
            exitCode,
            executionTimeMs,
            timedOut,
            provider: 'interactive-ws',
          }
        );

        closed = true;
        try {
          ws?.close();
        } catch {
          // ignore
        }
        break;
      }
      default:
        break;
    }
  };

  ws.onerror = () => {
    clearTimeout(connectTimer);
    if (closed || exited) return;
    const msg = `Could not connect to interactive terminal server (${wsUrl}). Start it with "npm run terminal-server".`;
    callbacks.onError(msg);
  };

  ws.onclose = () => {
    clearTimeout(connectTimer);
    if (closed || exited) return;
    closed = true;
    exited = true;
    if (!stoppedByUser) {
      const msg = `Terminal connection closed unexpectedly (${wsUrl}).`;
      callbacks.onError(msg);
      callbacks.onStatus('error');
      callbacks.onExit(
        { exitCode: null, executionTimeMs: null, timedOut: false, stopped: false },
        {
          stdout: stdoutAcc,
          stderr: stderrAcc || msg,
          compileOutput: compileErrorAcc,
          exitCode: null,
          executionTimeMs: null,
          timedOut: false,
          provider: 'interactive-ws',
        }
      );
    }
  };

  return {
    sendInput: (line: string) => {
      if (!ws || ws.readyState !== WebSocket.OPEN || closed || exited) {
        return false;
      }
      ws.send(JSON.stringify({ type: 'stdin', data: line }));
      return true;
    },
    stop: () => {
      stoppedByUser = true;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'stop' }));
      } else {
        closed = true;
        if (!exited) {
          exited = true;
          callbacks.onStatus('stopped');
          callbacks.onExit(
            { exitCode: null, executionTimeMs: null, timedOut: false, stopped: true },
            {
              stdout: stdoutAcc,
              stderr: stderrAcc,
              compileOutput: compileErrorAcc,
              exitCode: null,
              executionTimeMs: null,
              timedOut: false,
              provider: 'interactive-ws',
            }
          );
        }
        try {
          ws?.close();
        } catch {
          // ignore
        }
      }
    },
    dispose: () => {
      clearTimeout(connectTimer);
      closed = true;
      try {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'stop' }));
          ws.close();
        }
      } catch {
        // ignore
      }
    },
  };
}
