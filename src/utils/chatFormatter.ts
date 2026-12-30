export interface MessageSegment {
  kind: 'text' | 'code';
  language?: string;
  content: string;
}

export interface InlineSpan {
  kind: 'text' | 'bold' | 'italic' | 'code';
  text: string;
}

export type MarkdownBlock =
  | { kind: 'heading'; level: 1 | 2 | 3; spans: InlineSpan[] }
  | { kind: 'bullet'; spans: InlineSpan[] }
  | { kind: 'numbered'; index: string; spans: InlineSpan[] }
  | { kind: 'blockquote'; spans: InlineSpan[] }
  | { kind: 'paragraph'; spans: InlineSpan[] };

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
  a: 'ₐ',
  e: 'ₑ',
  h: 'ₕ',
  i: 'ᵢ',
  j: 'ⱼ',
  k: 'ₖ',
  l: 'ₗ',
  m: 'ₘ',
  n: 'ₙ',
  o: 'ₒ',
  p: 'ₚ',
  r: 'ᵣ',
  s: 'ₛ',
  t: 'ₜ',
  u: 'ᵤ',
  v: 'ᵥ',
  x: 'ₓ',
};

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
};

function toMappedScript(value: string, map: Record<string, string>, fallbackPrefix: string): string {
  const chars = Array.from(value);
  if (chars.every((c) => c in map)) {
    return chars.map((c) => map[c]).join('');
  }
  return `${fallbackPrefix}${value}`;
}

function formatMatrixContent(body: string, leftBracket: string, rightBracket: string): string {
  const rows = body
    .split(/\\\\/)
    .map((row) =>
      row
        .split('&')
        .map((cell) => cell.trim())
        .filter((cell) => cell.length > 0)
    )
    .filter((row) => row.length > 0);

  if (rows.length === 0) return '';

  const colCount = Math.max(...rows.map((r) => r.length));
  const colWidths = Array.from({ length: colCount }, (_, colIdx) =>
    Math.max(...rows.map((r) => (r[colIdx] ?? '').length))
  );

  return rows
    .map((row) => {
      const padded = row
        .map((cell, idx) => cell.padStart(colWidths[idx], ' '))
        .join('  ');
      return `${leftBracket} ${padded} ${rightBracket}`;
    })
    .join('\n');
}

function replaceLatexCommands(expr: string): string {
  let out = expr;

  // Convert matrix environments before stripping braces/backslashes
  out = out.replace(
    /\\begin\{(bmatrix|pmatrix|vmatrix|matrix)\}([\s\S]*?)\\end\{\1\}/g,
    (_, env: string, body: string) => {
      const [left, right] =
        env === 'pmatrix'
          ? ['(', ')']
          : env === 'vmatrix'
            ? ['|', '|']
            : ['[', ']'];
      return `\n${formatMatrixContent(body, left, right)}`;
    }
  );

  // Fractions: \frac{a}{b} -> (a) / (b) or a / b for simple tokens
  for (let i = 0; i < 3; i += 1) {
    out = out.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, num: string, den: string) => {
      const cleanNum = /^[a-zA-Z0-9]+$/.test(num.trim()) ? num.trim() : `(${num.trim()})`;
      const cleanDen = /^[a-zA-Z0-9]+$/.test(den.trim()) ? den.trim() : `(${den.trim()})`;
      return `${cleanNum} / ${cleanDen}`;
    });
  }

  // Square roots: \sqrt{x} -> √(x)
  out = out.replace(/\\sqrt\{([^{}]+)\}/g, (_, inner: string) => `√(${inner.trim()})`);

  // Common LaTeX operators & Greek letters
  const replacements: [RegExp, string][] = [
    [/\\times\b/g, '×'],
    [/\\div\b/g, '÷'],
    [/\\cdot\b/g, '·'],
    [/\\pm\b/g, '±'],
    [/\\mp\b/g, '∓'],
    [/\\leq\b|\\le\b/g, '≤'],
    [/\\geq\b|\\ge\b/g, '≥'],
    [/\\neq\b|\\ne\b/g, '≠'],
    [/\\approx\b/g, '≈'],
    [/\\equiv\b/g, '≡'],
    [/\\rightarrow\b|\\to\b/g, '→'],
    [/\\leftarrow\b/g, '←'],
    [/\\Rightarrow\b/g, '⇒'],
    [/\\infty\b/g, '∞'],
    [/\\pi\b/g, 'π'],
    [/\\theta\b/g, 'θ'],
    [/\\alpha\b/g, 'α'],
    [/\\beta\b/g, 'β'],
    [/\\gamma\b/g, 'γ'],
    [/\\delta\b/g, 'δ'],
    [/\\Delta\b/g, 'Δ'],
    [/\\lambda\b/g, 'λ'],
    [/\\sigma\b/g, 'σ'],
    [/\\Sigma\b/g, '∑'],
    [/\\sum\b/g, '∑'],
    [/\\prod\b/g, '∏'],
    [/\\int\b/g, '∫'],
    [/\\in\b/g, '∈'],
    [/\\notin\b/g, '∉'],
    [/\\subset\b/g, '⊂'],
    [/\\subseteq\b/g, '⊆'],
    [/\\cup\b/g, '∪'],
    [/\\cap\b/g, '∩'],
    [/\\forall\b/g, '∀'],
    [/\\exists\b/g, '∃'],
    [/\\text\{([^{}]*)\}/g, '$1'],
    [/\\mathbf\{([^{}]*)\}/g, '$1'],
    [/\\mathrm\{([^{}]*)\}/g, '$1'],
    [/\\left\s*/g, ''],
    [/\\right\s*/g, ''],
  ];

  for (const [pattern, replacement] of replacements) {
    out = out.replace(pattern, replacement);
  }

  // Subscripts & superscripts: _{00} -> ₀₀, ^{2} -> ²
  out = out.replace(/_\{([^{}]+)\}/g, (_, sub: string) =>
    toMappedScript(sub.trim(), SUBSCRIPT_MAP, '_')
  );
  out = out.replace(/_([a-zA-Z0-9])/g, (_, sub: string) =>
    toMappedScript(sub, SUBSCRIPT_MAP, '_')
  );
  out = out.replace(/\^\{([^{}]+)\}/g, (_, sup: string) =>
    toMappedScript(sup.trim(), SUPERSCRIPT_MAP, '^')
  );
  out = out.replace(/\^([a-zA-Z0-9])/g, (_, sup: string) =>
    toMappedScript(sup, SUPERSCRIPT_MAP, '^')
  );

  // Clean up redundant spaces around newlines
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Converts raw LaTeX math blocks and inline math expressions into clean,
 * human-readable Unicode text while preserving currency like $100.
 */
export function humanizeLatex(raw: string): string {
  let text = raw;

  // Display math blocks: $$ ... $$ or \[ ... \]
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_, inner: string) => replaceLatexCommands(inner));
  text = text.replace(/\\\[([\s\S]*?)\\\]/g, (_, inner: string) => replaceLatexCommands(inner));

  // Inline math: \( ... \)
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_, inner: string) => replaceLatexCommands(inner));

  // Inline math: $ ... $ (avoid matching currency like "$100 and $200")
  text = text.replace(/(?<!\\)\$(?!\s)([^$\n]+?)(?<!\s)\$/g, (full, inner: string) => {
    if (/^\d[\d,.]*$/.test(inner.trim())) {
      return full;
    }
    return replaceLatexCommands(inner);
  });

  // Also clean any stray LaTeX commands outside $...$ delimiters
  if (/\\(begin\{|times|frac|sqrt|cdot|leq|geq|neq|approx|rightarrow)/.test(text)) {
    text = replaceLatexCommands(text);
  }

  return text;
}

/**
 * Splits a chat message into fenced code blocks and prose text segments.
 */
export function parseMessageSegments(raw: string): MessageSegment[] {
  const regex = /```([a-zA-Z0-9+#_-]*)\n([\s\S]*?)```/g;
  const segments: MessageSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      const textPart = raw.slice(lastIndex, match.index).trim();
      if (textPart) segments.push({ kind: 'text', content: textPart });
    }
    segments.push({
      kind: 'code',
      language: (match[1] || 'text').toLowerCase(),
      content: match[2].trimEnd(),
    });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < raw.length) {
    const tail = raw.slice(lastIndex).trim();
    if (tail) segments.push({ kind: 'text', content: tail });
  }

  return segments.length > 0 ? segments : [{ kind: 'text', content: raw }];
}

/**
 * Parses inline markdown (`**bold**`, `*italic*`, `` `code` ``) into styled spans.
 */
export function parseInlineSpans(text: string): InlineSpan[] {
  const spans: InlineSpan[] = [];
  const tokenRegex = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      spans.push({ kind: 'text', text: text.slice(lastIndex, match.index) });
    }

    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      spans.push({ kind: 'code', text: token.slice(1, -1) });
    } else if (token.startsWith('**') && token.endsWith('**')) {
      spans.push({ kind: 'bold', text: token.slice(2, -2) });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      spans.push({ kind: 'italic', text: token.slice(1, -1) });
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    spans.push({ kind: 'text', text: text.slice(lastIndex) });
  }

  return spans.length > 0 ? spans : [{ kind: 'text', text }];
}

/**
 * Parses humanized markdown prose into structured blocks for native rendering.
 */
export function parseMarkdownBlocks(rawText: string): MarkdownBlock[] {
  const cleaned = humanizeLatex(rawText);
  const lines = cleaned.split(/\r?\n/);
  const blocks: MarkdownBlock[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const joined = paragraphLines.join('\n').trim();
    if (joined) {
      blocks.push({ kind: 'paragraph', spans: parseInlineSpans(joined) });
    }
    paragraphLines = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed) {
      flushParagraph();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      const level = headingMatch[1].length as 1 | 2 | 3;
      blocks.push({ kind: 'heading', level, spans: parseInlineSpans(headingMatch[2]) });
      continue;
    }

    const bulletMatch = line.match(/^\s*[-*•]\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      blocks.push({ kind: 'bullet', spans: parseInlineSpans(bulletMatch[1]) });
      continue;
    }

    const numberedMatch = line.match(/^\s*(\d+\.)\s+(.+)$/);
    if (numberedMatch) {
      flushParagraph();
      blocks.push({
        kind: 'numbered',
        index: numberedMatch[1],
        spans: parseInlineSpans(numberedMatch[2]),
      });
      continue;
    }

    const quoteMatch = line.match(/^\s*>\s?(.*)$/);
    if (quoteMatch) {
      flushParagraph();
      blocks.push({ kind: 'blockquote', spans: parseInlineSpans(quoteMatch[1]) });
      continue;
    }

    paragraphLines.push(line);
  }

  flushParagraph();
  return blocks;
}
