# AI Escape Room Builder

A full-stack educational escape room app powered by Google Gemini AI, Supabase, and Next.js.

## Tech Stack (all free tier)

- **Next.js 14** (App Router)
- **Tailwind CSS**
- **Google Gemini API** (`gemini-2.0-flash`) — free tier available
- **Supabase** — rooms, sessions, realtime leaderboard
- **Vercel** — hosting

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Set up environment variables

Copy `.env.example` to `.env.local` and fill in your keys:

```
GEMINI_API_KEY=your_gemini_api_key_here
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

- **Gemini API key**: https://aistudio.google.com/app/apikey (free, no card)
- **Supabase**: https://supabase.com → new project (free tier)

### 3. Run Supabase SQL

Open the Supabase SQL editor and run `supabase/schema.sql`.

### 4. Start dev server

```bash
npm run dev
```

Open http://localhost:3000

## App Flow

1. **Teacher** → `/teacher` → fill form → AI generates puzzles → launch room → live dashboard
2. **Student** → `/student/join` → enter room code + name → play escape room
3. **Dashboard** → `/teacher/dashboard/[roomId]` → realtime student progress

## Deploy to Vercel

1. Push to GitHub
2. Import repo at https://vercel.com
3. Add the 3 environment variables in Vercel dashboard
4. Deploy

## Project Structure

```
src/
  app/
    page.tsx                        → Landing page
    teacher/
      page.tsx                      → Teacher setup form
      dashboard/[roomId]/page.tsx   → Live teacher dashboard
    student/
      join/page.tsx                 → Student join
      play/[roomId]/page.tsx        → Game screen
    api/
      generate/route.ts             → Gemini AI generation
      room/route.ts                 → Save/fetch rooms
      progress/route.ts             → Session progress + join
  lib/
    supabase.ts                     → Supabase client
    types.ts                        → Shared types
    room-code.ts                    → Room code generator
```
