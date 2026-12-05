import { invokeEdgeFunction } from '@/services/edgeFunctionHelper';
import { ExecutionResult, SupportedLanguage } from '@/types/analysis';

export async function executeCode(
  language: SupportedLanguage,
  sourceCode: string,
  stdin: string
): Promise<ExecutionResult> {
  return invokeEdgeFunction<ExecutionResult>('execute-code', {
    language,
    sourceCode,
    stdin,
  });
}
