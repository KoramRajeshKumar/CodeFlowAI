import { AnalysisRecord } from '@/types/analysis';

/**
 * Lightweight in-memory store for Phase 2 UI navigation before Supabase (Phase 4)
 * is connected.
 */
const records = new Map<string, AnalysisRecord>();

export function savePreviewRecord(record: AnalysisRecord): void {
  records.set(record.id, record);
}

export function getPreviewRecord(id: string): AnalysisRecord | undefined {
  return records.get(id);
}

export function listPreviewRecords(): AnalysisRecord[] {
  return Array.from(records.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export function renamePreviewRecord(id: string, title: string): void {
  const existing = records.get(id);
  if (existing) {
    records.set(id, {
      ...existing,
      title,
      updatedAt: new Date().toISOString(),
    });
  }
}

export function deletePreviewRecord(id: string): void {
  records.delete(id);
}
