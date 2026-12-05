import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');

function walkFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

test('src directory contains no secret keys or service_role credentials', () => {
  const srcDir = path.join(ROOT, 'src');
  const files = walkFiles(srcDir);
  const forbiddenPatterns = [
    /EXPO_PUBLIC_GEMINI/,
    /GEMINI_API_KEY\s*[:=]/,
    /service_role/,
    /sbp_[a-f0-9]{20,}/i,
    /AIzaSy[0-9A-Za-z_-]{20,}/,
  ];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden secret pattern ${pattern} found in ${file}`
      );
    }
  }
});

test('.gitignore excludes .env files', () => {
  const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  assert.match(gitignore, /^\.env$/m);
});

test('SQL migration enables Row Level Security on profiles and analyses', () => {
  const sql = fs.readFileSync(
    path.join(ROOT, 'supabase', 'migrations', '001_initial_schema.sql'),
    'utf8'
  );
  assert.match(sql, /alter table public\.profiles enable row level security/i);
  assert.match(sql, /alter table public\.analyses enable row level security/i);
});
