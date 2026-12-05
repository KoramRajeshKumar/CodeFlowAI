import { invokeEdgeFunction } from '@/services/edgeFunctionHelper';
import {
  CodeExplanation,
  DryRunTable,
  ExecutionResult,
  FlowchartData,
  LogicalErrorItem,
  SupportedLanguage,
} from '@/types/analysis';

export interface AiAnalysisResponse {
  title: string;
  algorithm: string[];
  flowchart: FlowchartData | null;
  dryRun: DryRunTable | null;
  explanation: CodeExplanation | null;
  logicalErrors: LogicalErrorItem[];
  codeHash?: string;
  cached?: boolean;
}

export async function analyzeCode(
  language: SupportedLanguage,
  sourceCode: string,
  stdin: string,
  execution: ExecutionResult | null
): Promise<AiAnalysisResponse> {
  return invokeEdgeFunction<AiAnalysisResponse>('analyze-code', {
    language,
    sourceCode,
    stdin,
    execution,
  });
}
