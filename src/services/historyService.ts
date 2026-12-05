import {
  deletePreviewRecord,
  getPreviewRecord,
  listPreviewRecords,
  renamePreviewRecord,
  savePreviewRecord,
} from '@/services/previewStore';
import { supabase } from '@/services/supabase';
import {
  AnalysisRecord,
  CodeExplanation,
  DryRunTable,
  ExecutionResult,
  FlowchartData,
  LogicalErrorItem,
  SupportedLanguage,
} from '@/types/analysis';

interface DbAnalysisRow {
  id: string;
  user_id: string;
  title: string;
  language: SupportedLanguage;
  source_code: string;
  stdin: string;
  execution: ExecutionResult | null;
  algorithm: string[] | null;
  flowchart: FlowchartData | null;
  dry_run: DryRunTable | null;
  explanation: CodeExplanation | null;
  logical_errors: LogicalErrorItem[] | null;
  created_at: string;
  updated_at: string;
}

function mapRowToRecord(row: DbAnalysisRow): AnalysisRecord {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    language: row.language,
    sourceCode: row.source_code,
    stdin: row.stdin ?? '',
    execution: row.execution ?? null,
    algorithm: row.algorithm ?? [],
    flowchart: row.flowchart ?? null,
    dryRun: row.dry_run ?? null,
    explanation: row.explanation ?? null,
    logicalErrors: row.logical_errors ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listAnalyses(userId?: string): Promise<AnalysisRecord[]> {
  if (!supabase || !userId) {
    return listPreviewRecords();
  }

  const { data, error } = await supabase
    .from('analyses')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    throw new Error(error.message);
  }

  return ((data as DbAnalysisRow[]) ?? []).map(mapRowToRecord);
}

export async function getAnalysisById(
  id: string,
  userId?: string
): Promise<AnalysisRecord | null> {
  if (!supabase || !userId) {
    return getPreviewRecord(id) ?? null;
  }

  const { data, error } = await supabase
    .from('analyses')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  return data ? mapRowToRecord(data as DbAnalysisRow) : null;
}

export async function saveAnalysis(
  record: Omit<AnalysisRecord, 'id' | 'createdAt' | 'updatedAt'>,
  userId?: string
): Promise<AnalysisRecord> {
  if (!supabase || !userId) {
    const localRecord: AnalysisRecord = {
      ...record,
      id: `local-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    savePreviewRecord(localRecord);
    return localRecord;
  }

  const { data, error } = await supabase
    .from('analyses')
    .insert({
      user_id: userId,
      title: record.title,
      language: record.language,
      source_code: record.sourceCode,
      stdin: record.stdin,
      code_hash: record.codeHash ?? null,
      execution: record.execution,
      algorithm: record.algorithm,
      flowchart: record.flowchart,
      dry_run: record.dryRun,
      explanation: record.explanation,
      logical_errors: record.logicalErrors,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return mapRowToRecord(data as DbAnalysisRow);
}

export async function renameAnalysis(
  id: string,
  title: string,
  userId?: string
): Promise<void> {
  if (!supabase || !userId) {
    renamePreviewRecord(id, title);
    return;
  }

  const { error } = await supabase
    .from('analyses')
    .update({ title: title.trim() })
    .eq('id', id);

  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteAnalysis(id: string, userId?: string): Promise<void> {
  if (!supabase || !userId) {
    deletePreviewRecord(id);
    return;
  }

  const { error } = await supabase.from('analyses').delete().eq('id', id);
  if (error) {
    throw new Error(error.message);
  }
}
