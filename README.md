# CodeFlow AI

AI-powered programming companion for engineering students built with **React Native (Expo)**, **TypeScript**, **Supabase**, **Gemini API**, and **Expo EAS**.

## Features

- **Multi-language Editor:** C, C++, Python, and Java with line numbers and a mobile symbol quick-insert bar.
- **Camera & Gallery Code Scan:** Capture or upload a photo of a program to extract code automatically.
- **Real Code Execution:** Sandboxed execution with `stdin` support in a unified VS Code-style terminal.
- **AI Learning Outputs:** Numbered step-by-step algorithm, interactive SVG flowchart (zoom + PNG/PDF export), dry-run iteration tables, line-by-line explanation, and logical error analysis.
- **Cloud Student Accounts & History:** Email/password authentication with Row Level Security (RLS) so each student's history is private and synced across devices.

## Local Setup

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Supabase Project URL and Publishable/Anon Key:
   ```bash
   cp .env.example .env
   ```
3. Apply `supabase/migrations/001_initial_schema.sql` in your Supabase SQL Editor.
4. Deploy the Supabase Edge Functions (`execute-code`, `analyze-code`, `extract-code-from-image`) and set `GEMINI_API_KEY` in Supabase Secrets.
5. Start the Expo dev server:
   ```bash
   npx expo start
   ```
