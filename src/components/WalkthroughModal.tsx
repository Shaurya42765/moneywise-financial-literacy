import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Film,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FinancialSummary } from '../utils/analytics';
import { formatCurrency } from '../utils/dates';
import { exportWalkthroughVideo, triggerDownload } from '../utils/videoExporter';

interface WalkthroughModalProps {
  isOpen: boolean;
  summary: FinancialSummary;
  onClose: () => void;
}

interface Scene {
  id: string;
  startSec: number;
  endSec: number;
  chapter: string;
  title: string;
  subtitle: string;
  enScript: string;
  hiScript: string;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function WalkthroughModal({
  isOpen,
  summary,
  onClose,
}: WalkthroughModalProps) {
  const totalDuration = 180; // Exact 3:00 competition demonstration format
  const [elapsed, setElapsed] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [copied, setCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState('Preparing voiceover audio…');
  const [exportDurationChoice, setExportDurationChoice] = useState<45 | 180>(180);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<{
    url: string;
    filename: string;
    audioLabel: string;
  } | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const lastSpokenSceneId = useRef<string | null>(null);

  const primaryGoal = summary.primaryGoalProgress;
  const topCat = summary.categoryBreakdown[0];

  const scenes: Scene[] = useMemo(
    () => [
      {
        id: 'intro',
        startSec: 0,
        endSec: 20,
        chapter: '0:00–0:20 · Intro',
        title: 'Introduce yourself & MoneyWise',
        subtitle: 'Student pocket money & savings tracker',
        enScript: `Hello everyone! Welcome to my project demonstration of MoneyWise — a pocket money and savings tracker designed for students. Right on the dashboard you see total money received, total spent, current balance of ${formatCurrency(summary.balance)}, and your savings rate.`,
        hiScript: `Namaste sabhi ko! Yeh hai mera project MoneyWise — students ke liye pocket money aur savings tracker. Dashboard par aapko total received, total spent, current balance ${formatCurrency(summary.balance)} aur savings rate turant dikh jaata hai.`,
      },
      {
        id: 'audience',
        startSec: 20,
        endSec: 50,
        chapter: '0:20–0:50 · Problem',
        title: 'Explain the financial literacy problem',
        subtitle: 'Why pocket money disappears without tracking',
        enScript: `Many students spend small amounts daily on snacks, travel, and UPI payments without a clear picture of where their money goes, making it hard to save for important goals. MoneyWise builds everyday financial literacy with zero login, working smoothly on both phone and laptop while storing all data privately in the browser.`,
        hiScript: `Bahut se students ki pocket money snacks, travel aur chhote UPI payments mein jaldi khatam ho jaati hai, aur important goals ke liye save karna mushkil ho jaata hai. MoneyWise bina login ke phone aur laptop par clear picture deta hai.`,
      },
      {
        id: 'f1-f3',
        startSec: 50,
        endSec: 85,
        chapter: '0:50–1:25 · Features 1–3',
        title: 'Demonstrate F1, F2 & F3',
        subtitle: 'Add & validate, saved history, edit & delete',
        enScript: `Now let’s demonstrate the six core features. First, Add Entry supports quick-fill presets, UPI, Cash, or Card mode, and strict validation rejecting blank fields, negative numbers, or future dates. Second, Saved History shows records newest first and persists after browser refresh. Third, Edit and Delete let you fix, duplicate, or remove entries with an instant Undo button.`,
        hiScript: `Ab chhe core features dekhte hain. Pehla, Add Entry mein quick-fill presets, UPI/Cash/Card aur strict validation hai. Doosra, Saved History newest first order mein refresh ke baad bhi rehti hai. Teesra, Edit aur Delete se har record ko turant fix ya Undo ke saath delete kar sakte hain.`,
      },
      {
        id: 'f4-f6',
        startSec: 85,
        endSec: 120,
        chapter: '1:25–2:00 · Features 4–6',
        title: 'Demonstrate F4, F5 & F6',
        subtitle: 'Filter/search, goals & dashboard, smart alerts',
        enScript: `Fourth, Filter and Search let you find entries by note, category, payment mode, or This Week — today plus the 6 days before it. Fifth, Goals and Dashboard display dated targets, progress bars, and interactive charts. Sixth, Smart Alerts recalculate live: ${primaryGoal ? `save ${formatCurrency(primaryGoal.dailyNeeded)} a day for ${primaryGoal.goal.title}` : 'daily goal targets'}, and ${topCat ? `${topCat.category} are ${topCat.percentage}% of your spending` : 'category spending warnings'}.`,
        hiScript: `Chautha, Filter aur Search se note, category, mode ya This Week — aaj aur pichhle 6 din — filter karein. Paanchva, Goals aur Dashboard par progress bar aur live charts milte hain. Chhatha, Smart Alerts roz kitna save karna hai aur sabse zyada kharch kis category mein hai, dono calculate karte hain.`,
      },
      {
        id: 'build',
        startSec: 120,
        endSec: 160,
        chapter: '2:00–2:40 · Built With',
        title: 'Explain how you built it',
        subtitle: 'Tech stack, bonus tools & one bug solved',
        enScript: `I built MoneyWise using React 19, TypeScript, Tailwind CSS, and Recharts, keeping all student records locally in browser localStorage with zero login required. I also added realistic extras including a What-If simulator, category budgets, a 12-week heatmap, split bill IOUs, dark mode, and JSON backup. One challenge I solved was timezone drift in date math by parsing dates at UTC midnight so This Week and goal countdowns never slip by a day.`,
        hiScript: `MoneyWise ko React 19, TypeScript, Tailwind CSS aur Recharts se banaya hai, bina login ke localStorage par. Extra features mein What-If simulator, category budgets, 12-week heatmap, split bill IOUs, dark mode aur JSON backup hain. Date math ke timezone shift bug ko UTC midnight parsing se solve kiya gaya.`,
      },
      {
        id: 'next',
        startSec: 160,
        endSec: 180,
        chapter: '2:40–3:00 · Future',
        title: 'Future improvements',
        subtitle: 'What I would build next',
        enScript: `For future improvements, I would add optional encrypted cross-device sync, receipt photo scanning to auto-fill entries, a full Hindi language interface toggle, and monthly summary PDF sharing with parents. Thank you for watching my MoneyWise demonstration!`,
        hiScript: `Future improvements mein main optional cross-device sync, receipt photo scanning, full Hindi UI toggle aur parents ke liye monthly PDF summary sharing add karna chahunga. Video dekhne ke liye bahut-bahut thank you!`,
      },
    ],
    [summary.balance, primaryGoal, topCat]
  );

  const activeSceneIndex = useMemo(() => {
    const idx = scenes.findIndex((s) => elapsed >= s.startSec && elapsed < s.endSec);
    return idx >= 0 ? idx : scenes.length - 1;
  }, [scenes, elapsed]);

  const activeScene = scenes[activeSceneIndex];

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setIsPlaying(false);
      stopSpeech();
      exportAbortRef.current?.abort();
      setIsExporting(false);
      lastSpokenSceneId.current = null;
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopSpeech();
      exportAbortRef.current?.abort();
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !isPlaying) return;
    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 0.25 >= totalDuration) {
          setIsPlaying(false);
          return totalDuration;
        }
        return prev + 0.25;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [isOpen, isPlaying]);

  useEffect(() => {
    if (!isOpen || !isPlaying || !voiceEnabled) {
      if (!voiceEnabled) stopSpeech();
      return;
    }
    if (lastSpokenSceneId.current === activeScene.id) return;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const text = language === 'en' ? activeScene.enScript : activeScene.hiScript;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = language === 'en' ? 'en-IN' : 'hi-IN';
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
      lastSpokenSceneId.current = activeScene.id;
    }
  }, [isOpen, isPlaying, voiceEnabled, activeScene, language]);

  if (!isOpen) return null;

  const fullScriptText = scenes
    .map(
      (s) =>
        `[${formatClock(s.startSec)} – ${formatClock(s.endSec)}] ${s.title}\n${language === 'en' ? s.enScript : s.hiScript}\n`
    )
    .join('\n');

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(fullScriptText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadScript = () => {
    const blob = new Blob([fullScriptText], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `moneywise-video-script-${language}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportVideo = async () => {
    setExportError(null);
    setExportSuccess(null);
    stopSpeech();
    setIsPlaying(false);
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setIsExporting(true);
    setExportProgress(0);
    setExportStatus('Preparing voiceover audio…');
    try {
      const result = await exportWalkthroughVideo({
        scenes,
        summary,
        language,
        durationSec: exportDurationChoice,
        onProgress: (fraction) => setExportProgress(fraction),
        onStatus: (msg) => setExportStatus(msg),
        signal: controller.signal,
      });
      const url = triggerDownload(result.blob, result.filename);
      setExportSuccess({ url, filename: result.filename, audioLabel: result.audioLabel });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Export failed.';
      if (message !== 'CANCELLED') {
        setExportError(message);
      }
    } finally {
      setIsExporting(false);
      exportAbortRef.current = null;
    }
  };

  const jumpToScene = (idx: number) => {
    const clamped = Math.max(0, Math.min(scenes.length - 1, idx));
    stopSpeech();
    lastSpokenSceneId.current = null;
    setElapsed(scenes[clamped].startSec);
  };

  const togglePlay = () => {
    if (elapsed >= totalDuration) {
      setElapsed(0);
      lastSpokenSceneId.current = null;
    }
    if (isPlaying) {
      stopSpeech();
      setIsPlaying(false);
    } else {
      lastSpokenSceneId.current = null;
      setIsPlaying(true);
    }
  };

  const renderSceneVisual = () => {
    switch (activeScene.id) {
      case 'intro':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto mt-6">
            {[
              { label: 'Pocket money in', value: formatCurrency(summary.totalReceived), color: 'text-emerald-300' },
              { label: 'Tracked expenses', value: formatCurrency(summary.totalSpent), color: 'text-rose-300' },
              { label: 'Ready to save', value: formatCurrency(summary.balance), color: 'text-teal-300' },
            ].map((stat) => (
              <div key={stat.label} className="bg-white/10 border border-white/15 rounded-xl p-4 text-left">
                <div className="text-xs text-slate-300">{stat.label}</div>
                <div className={`mt-1 text-2xl font-mono font-semibold tabular-nums ${stat.color}`}>
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        );
      case 'audience':
        return (
          <div className="flex flex-wrap justify-center gap-3 mt-6 max-w-2xl mx-auto">
            {['Zero login needed', 'Laptop & mobile ready', 'Saved in browser', 'Privacy first'].map(
              (item) => (
                <div key={item} className="px-4 py-2.5 bg-white/10 border border-white/15 rounded-lg text-sm font-medium text-white">
                  {item}
                </div>
              )
            )}
          </div>
        );
      case 'f1-f3':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 max-w-3xl mx-auto text-left">
            <div className="bg-white/10 border border-white/15 rounded-xl p-4">
              <div className="text-xs font-mono text-teal-300">F1 · Add & Validate</div>
              <p className="text-xs text-slate-200 mt-1.5">
                Quick-fill presets, UPI/Cash/Card mode, rejects blank, negative, or future dates.
              </p>
            </div>
            <div className="bg-white/10 border border-white/15 rounded-xl p-4">
              <div className="text-xs font-mono text-teal-300">F2 · Saved History</div>
              <p className="text-xs text-slate-200 mt-1.5">
                Newest first ledger with {summary.sortedTransactions.length} live records saved in localStorage.
              </p>
            </div>
            <div className="bg-white/10 border border-white/15 rounded-xl p-4">
              <div className="text-xs font-mono text-teal-300">F3 · Edit & Undo</div>
              <p className="text-xs text-slate-200 mt-1.5">
                Inline edit, duplicate for today, and reversible delete with instant recalculation.
              </p>
            </div>
          </div>
        );
      case 'f4-f6':
        return (
          <div className="max-w-xl mx-auto mt-6 bg-white/10 border border-white/15 rounded-xl p-5 text-left space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>{primaryGoal?.goal.title ?? 'Savings Goal'}</span>
              <span className="font-mono text-teal-300">{primaryGoal?.percentage ?? 0}%</span>
            </div>
            <div className="h-3 w-full bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-400 rounded-full transition-all duration-500"
                style={{ width: `${primaryGoal?.percentage ?? 0}%` }}
              />
            </div>
            <div className="text-xs text-slate-200 font-mono">
              {primaryGoal
                ? `Save ${formatCurrency(primaryGoal.dailyNeeded)}/day · ${primaryGoal.daysRemaining} days left`
                : 'Set a goal to see live daily target'}
            </div>
          </div>
        );
      case 'extras':
        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 max-w-3xl mx-auto text-left">
            {[
              'Multi-goal vaults',
              'What-If simulator',
              'Category budgets',
              'Recurring rules',
              '12-week heatmap',
              'Split bill & IOUs',
              'UPI / Cash / Card',
              'Backup & Dark mode',
            ].map((feat) => (
              <div key={feat} className="bg-white/10 border border-white/15 rounded-lg px-3 py-2.5 text-xs font-medium text-white">
                {feat}
              </div>
            ))}
          </div>
        );
      case 'build':
        return (
          <div className="flex flex-wrap justify-center gap-3 mt-6 max-w-2xl mx-auto">
            {['React 19', 'TypeScript', 'Tailwind CSS v4', 'Recharts', 'localStorage'].map((t) => (
              <div key={t} className="px-4 py-2 bg-white/10 border border-white/15 rounded-lg text-sm font-mono text-teal-200">
                {t}
              </div>
            ))}
          </div>
        );
      default:
        return (
          <div className="mt-6 text-sm text-teal-200 font-medium">
            MoneyWise — Track pocket money, understand habits, reach every goal.
          </div>
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="walkthrough-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in w-full max-w-4xl bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-2xl overflow-hidden max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#E4E7EC] dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2
              id="walkthrough-title"
              className="text-base font-semibold text-[#0F172A] dark:text-slate-100"
            >
              MoneyWise 3:00 walkthrough player
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Interactive presentation with live data, captions & downloadable script (ready to screen-record).
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md text-xs">
              <button
                type="button"
                onClick={() => {
                  setLanguage('en');
                  lastSpokenSceneId.current = null;
                }}
                className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                  language === 'en'
                    ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 shadow-xs'
                    : 'text-[#64748B]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => {
                  setLanguage('hi');
                  lastSpokenSceneId.current = null;
                }}
                className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                  language === 'hi'
                    ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 shadow-xs'
                    : 'text-[#64748B]'
                }`}
              >
                HI
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close walkthrough player"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-5 space-y-5">
          {/* 16:9 Stage */}
          <div className="rounded-xl bg-gradient-to-br from-[#0F172A] via-[#0F2933] to-[#115E59] text-white p-6 sm:p-10 min-h-[280px] flex flex-col justify-between text-center">
            <div className="text-xs font-mono text-teal-300 tracking-wide">
              {activeScene.chapter}
            </div>
            <div className="my-auto py-4">
              <h3 className="text-2xl sm:text-3xl font-bold font-display tracking-tight balance-headline">
                {activeScene.title}
              </h3>
              <p className="text-sm text-slate-300 mt-2">{activeScene.subtitle}</p>
              {renderSceneVisual()}
            </div>
            <div className="bg-black/35 border border-white/10 rounded-lg px-4 py-3 text-xs sm:text-sm text-slate-100 leading-relaxed max-w-3xl mx-auto">
              {language === 'en' ? activeScene.enScript : activeScene.hiScript}
            </div>
          </div>

          {/* Transport Controls */}
          <div className="space-y-3">
            <input
              type="range"
              min={0}
              max={totalDuration}
              step={1}
              value={Math.floor(elapsed)}
              onChange={(e) => {
                stopSpeech();
                lastSpokenSceneId.current = null;
                setElapsed(Number(e.target.value));
              }}
              aria-label="Timeline scrubber"
              className="mw-slider"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => jumpToScene(activeSceneIndex - 1)}
                  aria-label="Previous chapter"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D6B5F] cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {isPlaying ? 'Pause' : elapsed >= totalDuration ? 'Replay' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => jumpToScene(activeSceneIndex + 1)}
                  aria-label="Next chapter"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    lastSpokenSceneId.current = null;
                    setElapsed(0);
                    setIsPlaying(false);
                  }}
                  aria-label="Restart"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-[#475569] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <span className="ml-1 text-xs font-mono tabular-nums text-[#475569] dark:text-slate-400">
                  {formatClock(elapsed)} / {formatClock(totalDuration)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setVoiceEnabled((v) => !v);
                    stopSpeech();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-100 border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  {voiceEnabled ? 'Voice on' : 'Muted'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-100 border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy script'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadScript}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-100 border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Script (.txt)
                </button>
              </div>
            </div>
          </div>

          {/* Direct Video File Export (Canvas + MediaRecorder) */}
          <div className="rounded-xl border border-[#E4E7EC] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                  <Film className="w-4 h-4 text-[#0F766E] dark:text-teal-400" aria-hidden="true" />
                  <span>Download HD MP4 video (1280×720)</span>
                </div>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                  Renders the animated MoneyWise website tour with AI cursor, synced {language === 'en' ? 'English' : 'Hindi'} captions, AI voiceover narration, soft background music, and click sounds.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label="Video duration"
                  disabled={isExporting}
                  value={exportDurationChoice}
                  onChange={(e) => setExportDurationChoice(Number(e.target.value) as 45 | 180)}
                  className="px-2.5 py-2 text-xs font-medium rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                >
                  <option value={180}>Full 3:00 walkthrough</option>
                  <option value={45}>Quick 0:45 preview</option>
                </select>

                {isExporting ? (
                  <button
                    type="button"
                    onClick={() => exportAbortRef.current?.abort()}
                    className="px-3.5 py-2 text-xs font-medium text-white bg-[#BE123C] rounded-lg hover:bg-[#9F1239] whitespace-nowrap cursor-pointer"
                  >
                    Cancel export
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleExportVideo}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D6B5F] whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Record & download
                  </button>
                )}
              </div>
            </div>

            {isExporting && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#475569] dark:text-slate-300">
                  <span>{exportStatus}</span>
                  <span>{Math.round(exportProgress * 100)}%</span>
                </div>
                <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0F766E] dark:bg-teal-400 transition-all duration-150"
                    style={{ width: `${Math.round(exportProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {exportError && (
              <p className="text-xs text-[#BE123C] dark:text-rose-400">{exportError}</p>
            )}
            {exportSuccess && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#15803D] dark:text-emerald-400">
                <span>
                  Ready: {exportSuccess.filename} ({exportSuccess.audioLabel}) — ready for Google Drive!
                </span>
                <a
                  href={exportSuccess.url}
                  download={exportSuccess.filename}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#15803D]/30 bg-emerald-50 dark:bg-emerald-950/40 text-[#15803D] dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Save video file
                </a>
              </div>
            )}
          </div>

          {/* Chapters strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {scenes.map((scene, idx) => (
              <button
                key={scene.id}
                type="button"
                onClick={() => jumpToScene(idx)}
                className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  idx === activeSceneIndex
                    ? 'border-[#0F766E] dark:border-teal-400 bg-[#F0FDFA] dark:bg-teal-950/40'
                    : 'border-[#E4E7EC] dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="text-[10px] font-mono tabular-nums text-[#0F766E] dark:text-teal-400">
                  {formatClock(scene.startSec)}
                </div>
                <div className="text-[11px] font-medium text-[#0F172A] dark:text-slate-100 truncate mt-0.5">
                  {scene.chapter.split('·')[1]?.trim() ?? scene.chapter}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
