import { AnalysisRecord, SupportedLanguage } from '@/types/analysis';

/**
 * Generates realistic sample analysis data for Phase 2 UI testing.
 * Real code execution (Phase 5) and Gemini AI analysis (Phases 6-7)
 * will replace this in upcoming phases.
 */
export function createMockAnalysis(
  id: string,
  language: SupportedLanguage,
  sourceCode: string,
  stdin: string
): AnalysisRecord {
  const now = new Date().toISOString();

  return {
    id,
    userId: 'preview-student',
    title: `Sum of 1..5 (${language.toUpperCase()})`,
    language,
    sourceCode,
    stdin,
    execution: {
      stdout: 'Sum = 15\n',
      stderr: '',
      compileOutput: '',
      exitCode: 0,
      executionTimeMs: 42,
      timedOut: false,
      provider: 'phase2-preview',
    },
    algorithm: [
      'Start.',
      'Initialize n = 5 and sum = 0.',
      'Set loop counter i = 1.',
      'Repeat while i <= n: add i to sum, then increment i by 1.',
      'Print "Sum = " followed by the value of sum.',
      'Stop.',
    ],
    flowchart: {
      nodes: [
        { id: 'n1', type: 'start', label: 'Start' },
        { id: 'n2', type: 'process', label: 'n = 5, sum = 0, i = 1' },
        { id: 'n3', type: 'decision', label: 'i <= n ?' },
        { id: 'n4', type: 'process', label: 'sum = sum + i\ni = i + 1' },
        { id: 'n5', type: 'output', label: 'Print sum' },
        { id: 'n6', type: 'end', label: 'Stop' },
      ],
      edges: [
        { from: 'n1', to: 'n2' },
        { from: 'n2', to: 'n3' },
        { from: 'n3', to: 'n4', label: 'Yes' },
        { from: 'n4', to: 'n3' },
        { from: 'n3', to: 'n5', label: 'No' },
        { from: 'n5', to: 'n6' },
      ],
    },
    dryRun: {
      columns: ['Step', 'Line', 'i', 'sum', 'i <= n', 'Output', 'Note'],
      rows: [
        {
          step: 1,
          line: 4,
          variables: { i: '-', sum: '0' },
          conditionResult: '-',
          note: 'Initialize n = 5 and sum = 0',
        },
        {
          step: 2,
          line: 5,
          variables: { i: '1', sum: '1' },
          conditionResult: 'True',
          note: '1 <= 5 is true, add 1 to sum',
        },
        {
          step: 3,
          line: 5,
          variables: { i: '2', sum: '3' },
          conditionResult: 'True',
          note: '2 <= 5 is true, add 2 to sum',
        },
        {
          step: 4,
          line: 5,
          variables: { i: '3', sum: '6' },
          conditionResult: 'True',
          note: '3 <= 5 is true, add 3 to sum',
        },
        {
          step: 5,
          line: 5,
          variables: { i: '4', sum: '10' },
          conditionResult: 'True',
          note: '4 <= 5 is true, add 4 to sum',
        },
        {
          step: 6,
          line: 5,
          variables: { i: '5', sum: '15' },
          conditionResult: 'True',
          note: '5 <= 5 is true, add 5 to sum',
        },
        {
          step: 7,
          line: 5,
          variables: { i: '6', sum: '15' },
          conditionResult: 'False',
          output: 'Sum = 15',
          note: '6 <= 5 is false, loop ends and prints sum',
        },
      ],
    },
    explanation: {
      summary:
        'This program calculates the sum of the first 5 natural numbers (1 + 2 + 3 + 4 + 5) using a loop and prints the final result (15).',
      importantVariables: [
        { name: 'n', role: 'Upper limit of the numbers to add (5).' },
        { name: 'sum', role: 'Accumulator storing the running total.' },
        { name: 'i', role: 'Loop counter starting at 1 and ending at 5.' },
      ],
      operatorsUsed: [
        { operator: '=', meaning: 'Assignment operator (stores a value).' },
        { operator: '<=', meaning: 'Less than or equal to comparison.' },
        { operator: '+=', meaning: 'Adds right value to variable and stores it.' },
      ],
      loopsAndConditions: [
        'Loop runs 5 times with i taking values 1, 2, 3, 4, 5.',
        'When i becomes 6, the condition i <= n becomes false and the loop exits.',
      ],
      lineByLine: sourceCode
        .split('\n')
        .filter((line) => line.trim().length > 0)
        .slice(0, 8)
        .map((line, index) => ({
          line: index + 1,
          code: line,
          explanation: `Executes statement on line ${index + 1}.`,
        })),
    },
    logicalErrors: [
      {
        severity: 'info',
        description: 'No logical errors detected in this program.',
        suggestion: 'Try changing n or reading n from stdin to test edge cases like n = 0.',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}
