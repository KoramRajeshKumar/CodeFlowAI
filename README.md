# CodeFlow AI

AI-powered programming companion for engineering students built with **React Native (Expo)**, **TypeScript**, **Supabase**, **Gemini API**, and **Expo EAS**.

## Features

- **Multi-language Editor:** C, C++, Python, and Java with line numbers and a mobile symbol quick-insert bar.
- **Camera & Gallery Code Scan:** Capture or upload a photo of a program to extract code automatically.
- **Real Code Execution:** Sandboxed execution with `stdin` support in a unified VS Code-style terminal.
- **AI Learning Outputs:** Numbered step-by-step algorithm, interactive SVG flowchart (zoom + PNG/PDF export), dry-run iteration tables, line-by-line explanation, and logical error analysis.
- **Cloud Student Accounts & History:** Email/password authentication with Row Level Security (RLS) so each student's history is private and synced across devices.

- ## 🌐 Try CodeFlow AI Online

You can now use CodeFlow AI directly from your browser without downloading the Android application.

**[🚀 Open CodeFlow AI Website](https://codeflowai-beta.vercel.app/)**

Available on desktop and mobile browsers.

## 📱 Download CodeFlowAI

Want to use CodeFlowAI on your Android device?

**[⬇️ Download CodeFlowAI for Android](https://expo.dev/accounts/rajesh.kumar_koram/projects/codeflow-ai/builds/5003cdc7-34cd-420e-bcac-4e784b739160)**

### Installation Instructions
1. Download the APK file.
2. Open the downloaded file.
3. Allow installation from this source if prompted.
4. Install and launch CodeFlowAI.
5. Register using your email address.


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

