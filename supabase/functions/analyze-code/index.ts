// Supabase Edge Function: analyze-code
// Calls Gemini API with strict Structured JSON Output, SHA-256 caching, and per-student rate limiting.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type SupportedLanguage = 'c' | 'cpp' | 'python' | 'java';

interface ExecutionResult {
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  executionTimeMs: number | null;
  timedOut: boolean;
  provider: string;
}

interface AnalyzeRequest {
  language: SupportedLanguage;
  sourceCode: string;
  stdin?: string;
  execution?: ExecutionResult | null;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

const MAX_CODE_BYTES = 50_000;
const DAILY_LIMIT_PER_STUDENT = 25;

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    algorithm: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    flowchart: {
      type: 'OBJECT',
      properties: {
        nodes: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              id: { type: 'STRING' },
              type: {
                type: 'STRING',
                enum: ['start', 'end', 'input', 'output', 'process', 'decision'],
              },
              label: { type: 'STRING' },
            },
            required: ['id', 'type', 'label'],
          },
        },
        edges: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              from: { type: 'STRING' },
              to: { type: 'STRING' },
              label: { type: 'STRING' },
            },
            required: ['from', 'to'],
          },
        },
      },
      required: ['nodes', 'edges'],
    },
    dryRun: {
      type: 'OBJECT',
      properties: {
        variableNames: {
          type: 'ARRAY',
          items: { type: 'STRING' },
        },
        rows: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              step: { type: 'INTEGER' },
              line: { type: 'INTEGER' },
              variables: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    name: { type: 'STRING' },
                    value: { type: 'STRING' },
                  },
                  required: ['name', 'value'],
                },
              },
              conditionResult: { type: 'STRING' },
              output: { type: 'STRING' },
              note: { type: 'STRING' },
            },
            required: ['step', 'line', 'variables', 'note'],
          },
        },
      },
      required: ['variableNames', 'rows'],
    },
    explanation: {
      type: 'OBJECT',
      properties: {
        summary: { type: 'STRING' },
        importantVariables: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              name: { type: 'STRING' },
              role: { type: 'STRING' },
            },
            required: ['name', 'role'],
          },
        },
        operatorsUsed: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              operator: { type: 'STRING' },
              meaning: { type: 'STRING' },
            },
            required: ['operator', 'meaning'],
          },
        },
        loopsAndConditions: {
          type: 'ARRAY',
          items: { type: 'STRING' },
        },
        lineByLine: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              line: { type: 'INTEGER' },
              code: { type: 'STRING' },
              explanation: { type: 'STRING' },
            },
            required: ['line', 'code', 'explanation'],
          },
        },
      },
      required: [
        'summary',
        'importantVariables',
        'operatorsUsed',
        'loopsAndConditions',
        'lineByLine',
      ],
    },
    logicalErrors: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          line: { type: 'INTEGER' },
          severity: { type: 'STRING', enum: ['info', 'warning', 'error'] },
          description: { type: 'STRING' },
          whyOccurred: { type: 'STRING' },
          suggestion: { type: 'STRING' },
          correctedCode: { type: 'STRING' },
          conceptExplanation: { type: 'STRING' },
        },
        required: ['severity', 'description', 'suggestion'],
      },
    },
  },
  required: [
    'title',
    'algorithm',
    'flowchart',
    'dryRun',
    'explanation',
    'logicalErrors',
  ],
};

function buildPrompt(
  language: SupportedLanguage,
  sourceCode: string,
  stdin: string,
  execution: ExecutionResult | null | undefined
): string {
  const numberedCode = sourceCode
    .split('\n')
    .map((line, i) => `${i + 1}: ${line}`)
    .join('\n');

  const execSummary = execution
    ? `Actual Execution Result:
- Exit Code: ${execution.exitCode ?? 'unknown'}
- Timed Out: ${execution.timedOut}
- Compile Output: ${execution.compileOutput || '(none)'}
- Stdout: ${execution.stdout || '(none)'}
- Stderr: ${execution.stderr || '(none)'}`
    : 'Actual Execution Result: Not available.';

  return `You are CodeFlow AI, a patient programming tutor for engineering students.
Analyze the following ${language.toUpperCase()} program in beginner-friendly English.

Source Code (with line numbers):
\`\`\`${language}
${numberedCode}
\`\`\`

Program Input (stdin):
${stdin || '(empty)'}

${execSummary}

Instructions:
1. "title": A concise 3-6 word title describing what the program does.
2. "algorithm": Clear, numbered-ready steps in simple English. First item MUST be "Start." and last item MUST be "Stop.". Include loops and conditions clearly.
3. "flowchart": Logical graph with nodes ("start", "end", "input", "output", "process", "decision") and edges. Decision nodes MUST have outgoing edges labeled "Yes" and "No". Support loops and nested loops by pointing edges back to the loop condition node. Keep node labels short (under 36 chars).
4. "dryRun": Trace variable values step-by-step (up to 25 steps max). Use "variableNames" for column headers and "variables" array of {name, value} per row. If there is a compile error so the code cannot run, provide an empty rows array and explain in logicalErrors.
5. "explanation": Explain overall logic, important variables, operators used, loops/conditions, and line-by-line explanation for non-empty lines.
6. "logicalErrors": Identify any syntax, runtime, or logical bugs (e.g., missing semicolon, off-by-one, uninitialized variables, infinite loop risk, integer division). For every warning/error, ALWAYS include:
   - "line": relevant line number
   - "description": clear error identification
   - "whyOccurred": why this error happens
   - "suggestion": how to fix it
   - "correctedCode": a clean corrected version of the code (or the fixed snippet)
   - "conceptExplanation": beginner-friendly explanation of the underlying programming concept involved.
   If there are no errors, return one "info" item confirming the logic looks sound.`;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY') ?? '';
    const geminiModel = Deno.env.get('GEMINI_MODEL') ?? 'gemini-flash-lite-latest';
    const candidateModels = Array.from(
      new Set([
        geminiModel,
        'gemini-flash-lite-latest',
        'gemini-3.5-flash-lite',
        'gemini-3.1-flash-lite',
        'gemini-3.7-flash',
        'gemini-3.8-flash',
      ])
    );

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

    const userId = userData.user.id;
    const body = (await req.json()) as AnalyzeRequest;
    const { language, sourceCode, stdin = '', execution = null } = body;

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

    // 1. Check cache for identical submission by this student
    const codeHash = await sha256Hex(
      `${language}::${sourceCode.trim()}::${stdin}`
    );

    const { data: cached } = await supabase
      .from('analyses')
      .select('title, algorithm, flowchart, dry_run, explanation, logical_errors')
      .eq('user_id', userId)
      .eq('code_hash', codeHash)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (cached && cached.explanation) {
      return new Response(
        JSON.stringify({
          title: cached.title,
          algorithm: cached.algorithm ?? [],
          flowchart: cached.flowchart ?? null,
          dryRun: cached.dry_run ?? null,
          explanation: cached.explanation,
          logicalErrors: cached.logical_errors ?? [],
          codeHash,
          cached: true,
        }),
        {
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    // 2. Enforce daily per-student quota to protect free-tier Gemini limits
    const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await supabase
      .from('analyses')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', sinceIso);

    if ((count ?? 0) >= DAILY_LIMIT_PER_STUDENT) {
      return new Response(
        JSON.stringify({
          error: `Daily limit of ${DAILY_LIMIT_PER_STUDENT} AI analyses reached. Try again tomorrow.`,
        }),
        {
          status: 429,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!geminiApiKey) {
      return new Response(
        JSON.stringify({
          error: 'GEMINI_API_KEY secret is not configured in Supabase Edge Functions.',
        }),
        {
          status: 500,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    // 3. Call Gemini API with Structured Output + automatic model fallback
    const prompt = buildPrompt(language, sourceCode, stdin, execution);
    let geminiRes: Response | null = null;
    let lastErrText = '';

    for (const model of candidateModels) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 22_000);
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            signal: controller.signal,
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': geminiApiKey,
            },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.2,
                responseMimeType: 'application/json',
                responseSchema: GEMINI_RESPONSE_SCHEMA,
              },
            }),
          }
        );

        if (res.ok) {
          geminiRes = res;
          break;
        }

        lastErrText = await res.text();
        if (![404, 429, 503].includes(res.status)) {
          return new Response(
            JSON.stringify({
              error: `Gemini API error (${res.status}): ${lastErrText.slice(0, 200)}`,
            }),
            {
              status: 502,
              headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
            }
          );
        }
      } catch (fetchErr) {
        lastErrText =
          fetchErr instanceof Error ? fetchErr.message : 'Request timed out';
      } finally {
        clearTimeout(timer);
      }
    }

    if (!geminiRes) {
      return new Response(
        JSON.stringify({
          error: `All Gemini models busy or unavailable: ${lastErrText.slice(0, 200)}`,
        }),
        {
          status: 503,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const geminiJson = await geminiRes.json();
    const parts = (geminiJson?.candidates?.[0]?.content?.parts ?? []) as {
      text?: string;
      thought?: boolean;
    }[];
    const rawText =
      parts.find((p) => !p.thought && typeof p.text === 'string')?.text ??
      parts[0]?.text ??
      '';

    if (!rawText) {
      throw new Error('Gemini returned an empty response.');
    }

    const parsed = JSON.parse(rawText);

    // Convert dryRun.variables array -> Record<string, string> for UI table
    const variableNames: string[] = parsed.dryRun?.variableNames ?? [];
    const dryRunRows = (parsed.dryRun?.rows ?? []).map(
      (row: {
        step: number;
        line: number;
        variables: { name: string; value: string }[];
        conditionResult?: string;
        output?: string;
        note: string;
      }) => {
        const varMap: Record<string, string> = {};
        for (const v of row.variables ?? []) {
          varMap[v.name] = v.value;
        }
        return {
          step: row.step,
          line: row.line,
          variables: varMap,
          conditionResult: row.conditionResult,
          output: row.output,
          note: row.note,
        };
      }
    );

    const payload = {
      title: parsed.title || `${language.toUpperCase()} Analysis`,
      algorithm: parsed.algorithm ?? [],
      flowchart: parsed.flowchart ?? null,
      dryRun: {
        columns: ['Step', 'Line', ...variableNames, 'Output', 'Note'],
        rows: dryRunRows,
      },
      explanation: parsed.explanation ?? null,
      logicalErrors: parsed.logicalErrors ?? [],
      codeHash,
      cached: false,
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI analysis failed';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }
});
