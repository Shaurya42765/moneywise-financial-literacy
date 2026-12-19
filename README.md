# MoneyWise — Pocket Money & Savings Tracker

A responsive, browser-based personal finance tracker built for students (**IAIB 2026**). Record pocket money received and daily expenses, track spending across categories and payment modes, plan dated savings goals, and act on live smart alerts — **with no login and no database required**.

> All personal finance data is saved locally in the visitor's browser using `localStorage` and ships with fictional sample data so anyone can explore the app immediately.

---

## Six Mandatory Features (IAIB 2026)

| ID | Feature | How it works in MoneyWise |
| --- | --- | --- |
| **F1** | **Add an entry** | Log date, Money received / spent, payment mode (UPI / Cash / Card), category, positive amount (₹), and optional note. Includes quick-fill student presets and strict validation rejecting blank fields, negative/zero/non-numeric amounts, invalid calendar dates, and future dates. |
| **F2** | **Saved history** | Shows all records newest first and persists automatically in `localStorage` across refreshes and browser restarts. |
| **F3** | **Edit and delete** | Edit any record in the same validated form, duplicate entries for today, or delete with inline confirmation and an instant **Undo** toast. Dashboard totals, charts, goal progress, and alerts recalculate immediately. |
| **F4** | **Filter or search** | Live search across notes, categories, and amounts; filter by category, Money in/out, payment mode (UPI/Cash/Card), and date ranges including **This week** (last 7 days, including today and the 6 days before it), **This month**, **All time**, and **Custom**. Also supports sorting (Newest, Oldest, Highest ₹, Lowest ₹) and CSV export. |
| **F5** | **Goal and dashboard** | Displays total money received, total spent, current balance, savings rate, wallet balances (UPI / Cash / Card), safe-to-spend daily limit, interactive Category Donut/Bar charts, Last 7 Days cashflow chart, and savings goal progress bar. |
| **F6** | **Smart alerts** | Dynamic, data-driven messages that recalculate live: daily savings needed for a dated goal (e.g., *"Save ₹19 a day to reach Studio Headphones in 43 days."*), top spending category share (e.g., *"Food & snacks are 45% of your spending."*), inactivity / week-over-week comparison, recurring due alerts, category budget alerts, and pending friend IOUs. |

---

## Additional Realistic Features

- **Multi-Goal Savings Vaults** — Track multiple goals at once and switch the primary dashboard focus.
- **Interactive What-If Savings Simulator** — Adjust snack cuts, extra daily savings, and one-time bonuses to compare your current vs simulated goal timeline chart.
- **Category Envelope Budgets** — Set monthly overall and per-category spending limits with progress bars and over-limit alerts.
- **Recurring Pocket Money & Subscriptions** — Schedule weekly/monthly income and expenses, pause/resume rules, and log due items in one tap.
- **12-Week Spending Heatmap Calendar** — Click any day to view exact records, peak spending day, or add a new entry for that date.
- **Split Bill Calculator & Friend IOUs** — Split canteen or outing bills with tax/tip, auto-log your share, create IOUs for friends, and settle them with optional auto-logging into History.
- **Monthly Income vs Spending Trend** — Compare cashflow and net savings across months.
- **Weekday vs Weekend Insights & Practical Next Steps** — Spot habit spikes and see concrete math-backed saving suggestions.
- **No-Spend Streak & Milestones** — Track consecutive ₹0-spend days and unlocked saving milestones.
- **Appearance, Backup & Print** — Light/Dark mode toggle, full JSON backup export & validated restore, printable report layout, and keyboard shortcut (`N` to add entry).
- **Built-in 3:00 Live AI Tour & MP4 Video Export** — Follows the exact competition rubric (**0:00–0:20** intro, **0:20–0:50** financial literacy problem, **0:50–2:00** F1–F6 live clicks, **2:00–2:40** how it was built, **2:40–3:00** future improvements) with animated AI cursor, English/Hindi captions, sound (AI voiceover when configured + ambient music + click chimes), and universal H.264/AAC `.mp4` conversion via `ffmpeg`.

---

## Folder Structure

```text
MoneyWise/
├── index.html                  # App entry & metadata
├── package.json                # Dependencies & scripts
├── server.ts                   # Optional Express server (TTS voiceover, MP4 converter, downloads)
├── tsconfig.json               # TypeScript configuration
├── vite.config.ts              # Vite + Tailwind v4 configuration
├── README.md                   # This documentation file
├── .env.example                # Template for optional server-side environment variables
└── src/
    ├── App.tsx                 # Main layout, navigation, state & modals
    ├── index.css               # Tailwind CSS v4 styles & dark mode tokens
    ├── main.tsx                # React mount point
    ├── types/finance.ts        # Shared TypeScript data models & presets
    ├── utils/
    │   ├── analytics.ts        # Totals, charts, streaks, budgets & smart alerts
    │   ├── dates.ts            # Timezone-safe UTC date math & INR formatting
    │   ├── sampleData.ts       # Fictional student sample workspace
    │   ├── storage.ts          # localStorage persistence, CSV & JSON backup
    │   └── videoExporter.ts    # Canvas + Web Audio MP4 demo video generator
    └── components/
        ├── DashboardView.tsx   # Main KPI, wallet split, alerts & charts view
        ├── HistoryView.tsx     # Filterable, searchable & editable ledger
        ├── PlanView.tsx        # Multi-goals, What-If simulator, budgets & recurring
        ├── CalendarView.tsx    # 12-week heatmap, friend IOUs & split bill calculator
        ├── InsightsView.tsx    # Trends, streaks, milestones, backup & file downloads
        ├── EntryModal.tsx      # Validated Add/Edit transaction modal
        ├── SpendingCharts.tsx  # Recharts data visualizations
        ├── GuidedTourOverlay.tsx # 3:00 live AI cursor guided tour
        └── WalkthroughModal.tsx  # 3:00 presentation player & script exporter
```

---

## Running Locally

```bash
npm install
npm run dev
```

To build the static production site:

```bash
npm run build
```

The production output in `dist/` deploys directly to **Vercel**, **Netlify**, or **GitHub Pages** with **zero environment variables required** for core tracking.

---

## Deploying to a Public Live URL

- **Vercel / Netlify**: Connect your public GitHub repository with build command `npm run build` and output directory `dist`. No login or API keys required.
- **GitHub Pages**: Build `dist/` via GitHub Actions using `actions/upload-pages-artifact` and `actions/deploy-pages`.

---

## Privacy & Secrets Disclosure

- No user accounts, login, backend database, or personal data collection.
- All finance records are stored locally in the visitor's browser (`localStorage`).
- Only fictional sample data is included (modeled on a student saving ₹2,000 for headphones).
- No passwords, API keys, or private secrets are included in this repository (`.gitignore` excludes `.env*`).

---

## Tools, Libraries & AI Disclosure

- **AI App Builder**: Google AI Studio Build (used to scaffold, design, and iterate on the web application)
- **Framework & Language**: React 19, TypeScript, Vite
- **Styling & Icons**: Tailwind CSS v4, Lucide React
- **Charts & Fonts**: Recharts, Google Fonts (`Plus Jakarta Sans`, `DM Sans`, `IBM Plex Mono`)
- **Optional Server Utilities**: Express, `@google/genai` (`gemini-3.8-flash-lite-tts` for optional demo voiceover), `ffmpeg` (H.264/AAC MP4 conversion)
- **Browser APIs**: `localStorage`, Canvas API, Web Audio API, `MediaRecorder`, Clipboard API, `FileReader`/`Blob`, Web Speech API (`speechSynthesis`)
