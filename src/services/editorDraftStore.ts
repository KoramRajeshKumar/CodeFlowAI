import { SupportedLanguage } from '@/types/analysis';

interface EditorDraft {
  language: SupportedLanguage;
  sourceCode: string;
  stdin: string;
}

let pendingDraft: EditorDraft | null = null;

export function setPendingEditorDraft(draft: EditorDraft): void {
  pendingDraft = draft;
}

export function consumePendingEditorDraft(): EditorDraft | null {
  const draft = pendingDraft;
  pendingDraft = null;
  return draft;
}
