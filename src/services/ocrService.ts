import { invokeEdgeFunction } from '@/services/edgeFunctionHelper';
import { SupportedLanguage } from '@/types/analysis';

export interface OcrExtractResult {
  language: SupportedLanguage;
  sourceCode: string;
  confidence: 'high' | 'medium' | 'low';
  notes: string;
}

export async function extractCodeFromImage(
  imageBase64: string,
  mimeType = 'image/jpeg'
): Promise<OcrExtractResult> {
  return invokeEdgeFunction<OcrExtractResult>('extract-code-from-image', {
    imageBase64,
    mimeType,
  });
}
