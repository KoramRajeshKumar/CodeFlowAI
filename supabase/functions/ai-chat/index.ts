// Supabase Edge Function: ai-chat
// General-purpose & programming AI assistant using Gemini with automatic model fallback.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatRequest {
  messages: ChatMessageInput[];
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

const SYSTEM_INSTRUCTION = `You are CodeFlow AI Assistant, a helpful, friendly, and accurate AI companion for students.
- You can answer ANY question: programming (C, C++, Python, Java, algorithms, debugging, etc.), academic subjects (math, physics, electronics, theory, exam prep), and general non-academic questions (writing, productivity, career, everyday topics).
- Write all answers in clean, natural, human-readable language (just like ChatGPT or Gemini) so students can read them effortlessly.
- NEVER output raw LaTeX or TeX syntax such as $...$, $$...$$, \\times, \\frac{...}{...}, \\begin{bmatrix}...\\end{bmatrix}, \\sqrt{...}, _{...}, or ^{...}.
- For math, formulas, and matrices, use clean Unicode symbols and plain readable formatting instead:
  - Use ×, ÷, ±, √, ≈, ≠, ≤, ≥, →, π, θ, superscripts (², ³, ⁿ), and subscripts (₀, ₁, ₂, or C[0][0] / C₀₀).
  - Format matrices clearly on separate lines using brackets, e.g.:
    A = [ 1  2 ]
        [ 3  4 ]
  - Write fractions cleanly, e.g. (a + b) / 2.
- Use clean Markdown for structure (headings, bold labels, bullet points, numbered steps, and inline code \`like this\`).
- When writing code, always use standard fenced markdown code blocks with the language tag (e.g. \`\`\`c, \`\`\`cpp, \`\`\`python, \`\`\`java) so the app can render Copy, Share, and Open in Editor buttons cleanly.
- Keep explanations clear, beginner-friendly, and well-structured.`;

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
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY') ?? '';
    const geminiModel = Deno.env.get('GEMINI_MODEL') ?? 'gemini-flash-lite-latest';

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

    if (!geminiApiKey) {
      return new Response(
        JSON.stringify({
          error:
            'GEMINI_API_KEY secret is not configured in Supabase Edge Functions.',
        }),
        {
          status: 500,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const body = (await req.json()) as ChatRequest;
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const recent = rawMessages.slice(-20).filter((m) => m.content?.trim());

    if (recent.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Message list cannot be empty.' }),
        {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const contents = recent.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content.slice(0, 8000) }],
    }));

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
              systemInstruction: {
                parts: [{ text: SYSTEM_INSTRUCTION }],
              },
              contents,
              generationConfig: {
                temperature: 0.6,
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
          error: `AI models are currently busy: ${lastErrText.slice(0, 200)}`,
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
    const reply =
      parts.find((p) => !p.thought && typeof p.text === 'string')?.text ??
      parts[0]?.text ??
      '';

    if (!reply) {
      throw new Error('AI returned an empty reply.');
    }

    return new Response(JSON.stringify({ reply }), {
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI chat failed';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }
});
