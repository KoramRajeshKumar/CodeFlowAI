import assert from 'node:assert/strict';
import test from 'node:test';
import {
  humanizeLatex,
  parseMarkdownBlocks,
  parseMessageSegments,
} from '../src/utils/chatFormatter.ts';

test('humanizeLatex converts raw LaTeX matrices and math into readable Unicode', () => {
  const raw = [
    '**Matrix A ($2 \\times 2$):**',
    '$$A = \\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}$$',
    '* **$C_{00}$** (Row 0 of A $\\times$ Column 0 of B):',
    '  $$(1 \\times 5) + (2 \\times 7) = 5 + 14 = 19$$',
  ].join('\n');

  const readable = humanizeLatex(raw);

  assert.equal(readable.includes('$'), false);
  assert.equal(readable.includes('\\begin{bmatrix}'), false);
  assert.equal(readable.includes('\\times'), false);
  assert.ok(readable.includes('2 × 2'));
  assert.ok(readable.includes('[ 1  2 ]'));
  assert.ok(readable.includes('[ 3  4 ]'));
  assert.ok(readable.includes('C₀₀'));
  assert.ok(readable.includes('(1 × 5) + (2 × 7) = 5 + 14 = 19'));
});

test('humanizeLatex preserves currency amounts like $100 and $25.50', () => {
  const raw = 'The course costs $100 and the book is $25.50.';
  assert.equal(humanizeLatex(raw), raw);
});

test('parseMarkdownBlocks parses headings, bullets, numbered steps, and inline formatting', () => {
  const raw = [
    '## Matrix Multiplication',
    'Here is `C[0][0]` **result**:',
    '* First item with *italic* text',
    '1. Step one',
    '> Note: dimensions must match.',
  ].join('\n');

  const blocks = parseMarkdownBlocks(raw);
  assert.equal(blocks.length, 5);
  assert.equal(blocks[0].kind, 'heading');
  assert.equal(blocks[1].kind, 'paragraph');
  assert.deepEqual(
    blocks[1].spans.map((s) => [s.kind, s.text]),
    [
      ['text', 'Here is '],
      ['code', 'C[0][0]'],
      ['text', ' '],
      ['bold', 'result'],
      ['text', ':'],
    ]
  );
  assert.equal(blocks[2].kind, 'bullet');
  assert.equal(blocks[3].kind, 'numbered');
  assert.equal(blocks[4].kind, 'blockquote');
});

test('parseMessageSegments keeps fenced code blocks separate from prose', () => {
  const raw = 'Try this:\n```python\nprint("hi")\n```\nDone!';
  const segments = parseMessageSegments(raw);
  assert.equal(segments.length, 3);
  assert.equal(segments[0].kind, 'text');
  assert.equal(segments[1].kind, 'code');
  assert.equal(segments[1].language, 'python');
  assert.equal(segments[2].kind, 'text');
});
