// Supabase Edge Function: execute-code
// Executes C, C++, Python, and Java in a sandboxed remote runner (never AI-fabricated).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type SupportedLanguage = 'c' | 'cpp' | 'python' | 'java';

interface ExecuteRequest {
  language: SupportedLanguage;
  sourceCode: string;
  stdin?: string;
}

interface ExecutionResult {
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  executionTimeMs: number | null;
  timedOut: boolean;
  provider: string;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

const MAX_CODE_BYTES = 50_000;
const MAX_STDIN_BYTES = 10_000;
const MAX_OUTPUT_CHARS = 16_000;
const RUNNER_TIMEOUT_MS = 14_000;

const PAIZA_LANGUAGES: Record<SupportedLanguage, string> = {
  c: 'c',
  cpp: 'cpp',
  python: 'python3',
  java: 'java',
};

function truncate(text: string | undefined | null): string {
  if (!text) return '';
  if (text.length <= MAX_OUTPUT_CHARS) return text;
  return `${text.slice(0, MAX_OUTPUT_CHARS)}\n... [output truncated]`;
}

function normalizeJavaForPaiza(source: string): string {
  // Paiza runs Main.java, so `public class <OtherName>` fails unless `public` is removed.
  return source.replace(
    /\bpublic\s+class\s+(?!Main\b)([A-Za-z_]\w*)/g,
    'class $1'
  );
}

async function runWithPaiza(
  language: SupportedLanguage,
  sourceCode: string,
  stdin: string
): Promise<ExecutionResult> {
  const code =
    language === 'java' ? normalizeJavaForPaiza(sourceCode) : sourceCode;
  const normalizedStdin =
    stdin.length > 0 && !stdin.endsWith('\n') ? `${stdin}\n` : stdin;
  const startedAt = Date.now();

  const createRes = await fetch('https://api.paiza.io/runners/create.json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source_code: code,
      language: PAIZA_LANGUAGES[language],
      input: normalizedStdin,
      api_key: 'guest',
      longpoll: true,
      longpoll_timeout: 10,
    }),
  });

  if (!createRes.ok) {
    throw new Error(`Runner HTTP ${createRes.status}`);
  }

  const created = (await createRes.json()) as { id?: string; error?: string };
  if (!created.id) {
    throw new Error(created.error || 'Runner did not return a job ID');
  }

  let details: {
    status?: string;
    build_stdout?: string | null;
    build_stderr?: string | null;
    build_exit_code?: string | null;
    stdout?: string | null;
    stderr?: string | null;
    exit_code?: string | null;
    time?: string | null;
    result?: string | null;
  } = {};

  while (Date.now() - startedAt < RUNNER_TIMEOUT_MS) {
    const detRes = await fetch(
      `https://api.paiza.io/runners/get_details.json?id=${encodeURIComponent(
        created.id
      )}&api_key=guest`
    );
    if (!detRes.ok) {
      throw new Error(`Runner details HTTP ${detRes.status}`);
    }
    details = await detRes.json();
    if (details.status === 'completed') break;
    await new Promise((r) => setTimeout(r, 400));
  }

  const elapsed = Date.now() - startedAt;
  if (details.status !== 'completed') {
    return {
      stdout: '',
      stderr: 'Execution timed out.',
      compileOutput: '',
      exitCode: null,
      executionTimeMs: elapsed,
      timedOut: true,
      provider: 'paiza',
    };
  }

  const timeSec = details.time ? Number.parseFloat(details.time) : NaN;
  const executionTimeMs = !Number.isNaN(timeSec)
    ? Math.round(timeSec * 1000)
    : elapsed;
  const exitCode =
    details.exit_code !== null && details.exit_code !== undefined
      ? Number.parseInt(String(details.exit_code), 10)
      : details.build_exit_code
        ? Number.parseInt(String(details.build_exit_code), 10)
        : null;

  return {
    stdout: truncate(details.stdout),
    stderr: truncate(details.stderr),
    compileOutput: truncate(details.build_stderr || details.build_stdout),
    exitCode: Number.isNaN(exitCode as number) ? null : exitCode,
    executionTimeMs,
    timedOut: details.result === 'timeout',
    provider: 'paiza',
  };
}

async function runWithPiston(
  pistonBaseUrl: string,
  language: SupportedLanguage,
  sourceCode: string,
  stdin: string
): Promise<ExecutionResult> {
  const langMap: Record<SupportedLanguage, { language: string; version: string }> = {
    c: { language: 'c', version: '*' },
    cpp: { language: 'cpp', version: '*' },
    python: { language: 'python', version: '*' },
    java: { language: 'java', version: '*' },
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RUNNER_TIMEOUT_MS);
  const startedAt = Date.now();

  try {
    const res = await fetch(`${pistonBaseUrl.replace(/\/$/, '')}/api/v2/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        language: langMap[language].language,
        version: langMap[language].version,
        files: [{ content: sourceCode }],
        stdin,
        run_timeout: 5000,
      }),
    });

    const elapsed = Date.now() - startedAt;
    if (!res.ok) {
      throw new Error(`Piston HTTP ${res.status}`);
    }

    const data = await res.json();
    const compile = data.compile ?? {};
    const run = data.run ?? {};

    return {
      stdout: truncate(run.stdout),
      stderr: truncate(run.stderr),
      compileOutput: truncate(compile.stderr || compile.output),
      exitCode: typeof run.code === 'number' ? run.code : null,
      executionTimeMs: elapsed,
      timedOut: run.signal === 'SIGKILL',
      provider: 'piston',
    };
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing Authorization header' }),
        {
          status: 401,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    const body = (await req.json()) as ExecuteRequest;
    const { language, sourceCode, stdin = '' } = body;

    if (!['c', 'cpp', 'python', 'java'].includes(language)) {
      return new Response(JSON.stringify({ error: 'Unsupported language' }), {
        status: 400,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    if (!sourceCode || sourceCode.length > MAX_CODE_BYTES) {
      return new Response(
        JSON.stringify({ error: 'Source code is empty or exceeds 50 KB limit.' }),
        {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    if (stdin.length > MAX_STDIN_BYTES) {
      return new Response(
        JSON.stringify({ error: 'Input (stdin) exceeds 10 KB limit.' }),
        {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const pistonUrl = Deno.env.get('PISTON_API_URL');
    const result = pistonUrl
      ? await runWithPiston(pistonUrl, language, sourceCode, stdin)
      : await runWithPaiza(language, sourceCode, stdin);

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Execution failed';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }
});
