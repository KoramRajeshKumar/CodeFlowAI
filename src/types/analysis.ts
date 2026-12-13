/**
 * Core domain types for CodeFlow AI.
 * Shared across the mobile UI, local layout engine, and Supabase backend contracts.
 */

export type SupportedLanguage = 'c' | 'cpp' | 'python' | 'java';

export type FlowchartNodeType =
  | 'start'
  | 'end'
  | 'input'
  | 'output'
  | 'process'
  | 'decision';

export interface FlowchartNode {
  id: string;
  type: FlowchartNodeType;
  label: string;
}

export interface FlowchartEdge {
  from: string;
  to: string;
  /** Branch label for decision nodes (e.g. "Yes", "No") or omitted for normal flow. */
  label?: 'Yes' | 'No' | string;
}

export interface FlowchartData {
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
}

export interface DryRunStep {
  step: number;
  line: number;
  /** Variable name -> stringified value at this step. */
  variables: Record<string, string>;
  conditionResult?: string;
  output?: string;
  note: string;
}

export interface DryRunTable {
  columns: string[];
  rows: DryRunStep[];
}

export interface LineExplanation {
  line: number;
  code: string;
  explanation: string;
}

export interface LogicalErrorItem {
  line?: number;
  severity: 'info' | 'warning' | 'error';
  description: string;
  suggestion: string;
  whyOccurred?: string;
  correctedCode?: string;
  conceptExplanation?: string;
}

export interface CodeExplanation {
  summary: string;
  importantVariables: { name: string; role: string }[];
  operatorsUsed: { operator: string; meaning: string }[];
  loopsAndConditions: string[];
  lineByLine: LineExplanation[];
}

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  executionTimeMs: number | null;
  timedOut: boolean;
  provider: string;
}

export interface AnalysisRecord {
  id: string;
  userId: string;
  title: string;
  language: SupportedLanguage;
  sourceCode: string;
  stdin: string;
  execution: ExecutionResult | null;
  algorithm: string[];
  flowchart: FlowchartData | null;
  dryRun: DryRunTable | null;
  explanation: CodeExplanation | null;
  logicalErrors: LogicalErrorItem[];
  codeHash?: string;
  createdAt: string;
  updatedAt: string;
}
