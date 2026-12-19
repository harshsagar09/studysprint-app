# StudySprint — Smart Study Planner

I built this project with the help of AI tools (ChatGPT, Claude, and Gemini) to help students track their daily study sessions, see how their time is spread across subjects, spot weak areas early, and stay consistent with weekly study goals.

**Core idea:** Track -> Analyse -> Act

## Features

- **Dashboard**
  - Weekly hours total (last 7 days) and daily breakdown chart
  - Interactive **Weekly Goal Journey** staircase with editable weekly goal target
  - Subject-wise study time bars
  - Weakest subject detection (lowest average confidence) with quick 25-minute sprint launch
  - Daily study streak tracker and recent session summary
  - One-click weekly study report generator
- **Focus Timer**
  - Live countdown focus and break timer
  - Custom durations and presets
  - Completed sprints can be reviewed and saved directly to the study log
- **Study Log**
  - Add and edit sessions with subject, topic, duration, date, mood, and confidence rating (1–5)
  - Form validation with clear feedback messages
  - Daily goal ring, recent sessions list, and dynamic **Smart Alerts**
- **Study History**
  - Newest-first session table with edit and delete actions
  - Search by subject or topic, filter by subject, session type, and date range
  - KPI summary cards, milestones, weekly breakdown, and **CSV export**
- **Floating Study Assistant**
  - Accessible from a circular button in the bottom-right corner on every screen
  - Provides quick study tips and planning support based on logged sessions
- **Responsive Design**
  - Works smoothly across mobile phones, tablets, and laptops

## Data & Privacy

- No login or sign-up required
- Study sessions, weekly goal, and student profile are saved locally in your browser using `localStorage`
- Includes sample fictional demo data on first load so you can explore everything right away

## Tech Stack

- React
- TypeScript
- Vite
- Tailwind CSS
- Lucide Icons
- Browser `localStorage`

## Project Structure

```text
├── public/
│   └── assets/          # Static assets and mascot image
├── src/
│   ├── components/      # Dashboard, Timer, Study Log, History, TopBar, dialogs, and assistant
│   ├── types/           # TypeScript interfaces
│   ├── utils/           # Storage helpers, study stats calculations, and unit tests
│   ├── App.tsx          # Main application state and navigation
│   └── index.css        # Styling and responsive breakpoints
├── index.html           # Entry HTML
└── package.json         # Dependencies and scripts
```

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   ```
4. Run unit tests for study calculation logic:
   ```bash
   npx tsx --test src/utils/studyStats.test.ts
   ```

## Calculations Used

- **Weekly study time:** Sum of session minutes for today and the previous 6 calendar days
- **Goal progress:** `(weekly minutes ÷ weekly target minutes) × 100` (visual bar capped at 100%, extra hours still shown)
- **Remaining time:** `max(weekly target − weekly study time, 0)`
- **Weakest subject:** Subject with the lowest average confidence rating across logged sessions
- **Daily streak:** Consecutive days with at least one logged session
- **Smart alerts:** Recalculated automatically from saved sessions and weekly goals whenever data changes
