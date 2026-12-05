import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase';

/**
 * Invokes a Supabase Edge Function and extracts the real server error message
 * instead of the generic "Edge Function returned a non-2xx status code".
 */
export async function invokeEdgeFunction<T>(
  functionName: string,
  body: Record<string, unknown>
): Promise<T> {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check your .env file.');
  }

  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    throw new Error('Please sign in first (Account tab) to use this feature.');
  }

  const { data, error } = await supabase.functions.invoke<T>(functionName, {
    body,
  });

  if (error) {
    if (error instanceof FunctionsHttpError && error.context) {
      const status = error.context.status;
      try {
        const text = await error.context.text();
        try {
          const parsed = JSON.parse(text) as { error?: string; message?: string };
          const serverMsg = parsed.error || parsed.message;
          if (serverMsg) {
            throw new Error(`[${functionName} ${status}] ${serverMsg}`);
          }
        } catch {
          if (text) {
            throw new Error(`[${functionName} ${status}] ${text.slice(0, 180)}`);
          }
        }
      } catch (innerErr) {
        if (innerErr instanceof Error && innerErr.message.startsWith(`[${functionName}`)) {
          throw innerErr;
        }
      }

      if (status === 404) {
        throw new Error(
          `Edge Function "${functionName}" is not deployed in Supabase yet.`
        );
      }
    }

    throw new Error(error.message || `Failed to call ${functionName}.`);
  }

  if (!data) {
    throw new Error(`Empty response from ${functionName}.`);
  }

  return data;
}
