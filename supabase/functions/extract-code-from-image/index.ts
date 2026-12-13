// Supabase Edge Function: extract-code-from-image
// Uses Gemini Vision to extract C, C++, Python, or Java code from a photo or screenshot.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type SupportedLanguage = 'c' | 'cpp' | 'python' | 'java';

interface ExtractRequest {
  imageBase64: string;
  mimeType?: string;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

const MAX_BASE64_LENGTH = 5_500_000; // ~4 MB image

const EXTRACT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    language: {
      type: 'STRING',
      enum: ['c', 'cpp', 'python', 'java'],
    },
    sourceCode: { type: 'STRING' },
    confidence: {
      type: 'STRING',
      enum: ['high', 'medium', 'low'],
    },
    notes: { type: 'STRING' },
  },
  required: ['language', 'sourceCode', 'confidence', 'notes'],
};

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

    const body = (await req.json()) as ExtractRequest;
    const { imageBase64, mimeType = 'image/jpeg' } = body;

    if (!imageBase64 || imageBase64.length > MAX_BASE64_LENGTH) {
      return new Response(
        JSON.stringify({
          error: 'Image is missing or exceeds 4 MB size limit.',
        }),
        {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    const safeMime = allowedMimes.includes(mimeType) ? mimeType : 'image/jpeg';

    const prompt = `You are an accurate code OCR assistant for engineering students.
Read the program shown in this image (it may be handwritten on paper, printed in a textbook, or a screen photo/screenshot).

Rules:
1. Detect which language it is: "c", "cpp", "python", or "java". Default to "python" if ambiguous.
2. Transcribe the exact program cleanly into "sourceCode" with proper indentation and line breaks. Fix only obvious OCR character confusion (like curly quotes “” -> "" or missing newline), but do NOT invent extra logic that is not in the image.
3. If the image does NOT contain readable code, set "sourceCode" to "" and explain why in "notes".
4. Set "confidence" to "high", "medium", or "low".`;

    let geminiRes: Response | null = null;
    let lastErrText = '';

    for (const model of candidateModels) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiApiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { text: prompt },
                  {
                    inline_data: {
                      mime_type: safeMime,
                      data: imageBase64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
              responseSchema: EXTRACT_SCHEMA,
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
            error: `Gemini Vision error (${res.status}): ${lastErrText.slice(0, 200)}`,
          }),
          {
            status: 502,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          }
        );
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

    const parsed = JSON.parse(rawText) as {
      language: SupportedLanguage;
      sourceCode: string;
      confidence: 'high' | 'medium' | 'low';
      notes: string;
    };

    return new Response(JSON.stringify(parsed), {
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to extract code from image';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }
});
