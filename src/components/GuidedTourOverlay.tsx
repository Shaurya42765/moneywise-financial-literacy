import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  MousePointer2,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AppTab } from '../types/finance';
import { FinancialSummary } from '../utils/analytics';
import { formatCurrency } from '../utils/dates';
import {
  exportWalkthroughVideo,
  triggerDownload,
  VideoTourTab,
  WalkthroughScene,
} from '../utils/videoExporter';

interface TourStep {
  id: string;
  startSec: number;
  endSec: number;
  tab: AppTab;
  selector: string; // CSS selector for spotlight + cursor click
  clickTarget?: boolean;
  openEntryModal?: boolean;
  title: string;
  enText: string;
  hiText: string;
}

interface GuidedTourOverlayProps {
  isOpen: boolean;
  summary: FinancialSummary;
  onClose: () => void;
  onSwitchTab: (tab: AppTab) => void;
  onSetModalOpen: (open: boolean) => void;
}

function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function GuidedTourOverlay({
  isOpen,
  summary,
  onClose,
  onSwitchTab,
  onSetModalOpen,
}: GuidedTourOverlayProps) {
  const totalSec = 180; // Exact 3:00 guided walkthrough
  const [elapsed, setElapsed] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [voiceOn, setVoiceOn] = useState(true);

  const [cursorPos, setCursorPos] = useState({ x: 320, y: 180 });
  const [spotlightRect, setSpotlightRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);
  const [clickPulse, setClickPulse] = useState(0);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState('Preparing audio & video…');
  const [exportDurationChoice, setExportDurationChoice] = useState<45 | 180>(180);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportReady, setExportReady] = useState<{
    url: string;
    filename: string;
    audioLabel: string;
  } | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const lastStepIdRef = useRef<string | null>(null);

  const goal = summary.primaryGoalProgress;
  const topCat = summary.categoryBreakdown[0];

  const steps: TourStep[] = useMemo(
    () => [
      {
        id: 'intro',
        startSec: 0,
        endSec: 20,
        tab: 'dashboard',
        selector: '[data-tour="kpi-strip"]',
        title: '0:00–0:20 · Introduce yourself & project',
        enText: `Hello everyone! Welcome to my project demonstration of MoneyWise — a pocket money and savings tracker built for students. On the dashboard you immediately see total money received, total spent, current balance of ${formatCurrency(summary.balance)}, and your savings rate.`,
        hiText: `Namaste sabhi ko! Yeh hai mera project MoneyWise — students ke liye pocket money aur savings tracker. Dashboard par aapko total received, total spent, current balance ${formatCurrency(summary.balance)} aur savings rate turant dikhta hai.`,
      },
      {
        id: 'wallets',
        startSec: 20,
        endSec: 50,
        tab: 'dashboard',
        selector: '[data-tour="wallet-strip"]',
        title: '0:20–0:50 · Explain the financial literacy problem',
        enText: `Most students spend pocket money in small amounts across UPI, cash, and daily snacks — so it disappears without a clear picture, making it hard to save for important goals. MoneyWise solves this financial literacy gap with zero login, working smoothly on both phone and laptop while keeping all data privately inside the browser.`,
        hiText: `Aksar students ki pocket money UPI, cash aur roz ke snacks mein chhote-chhote kharchon se gayab ho jaati hai, aur important cheezon ke liye save karna mushkil ho jaata hai. MoneyWise bina kisi login ke phone aur laptop dono par saaf picture dikhata hai.`,
      },
      {
        id: 'add-entry',
        startSec: 50,
        endSec: 62,
        tab: 'dashboard',
        selector: '[data-tour="add-entry-btn"]',
        clickTarget: true,
        openEntryModal: true,
        title: '0:50–1:02 · F1 Add & validate an entry',
        enText: `First of the six features: Add Entry. It includes quick-fill presets, Money In or Out toggles, UPI, Cash, or Card mode, and strict validation that rejects blank fields, negative amounts, or future dates.`,
        hiText: `Chhe features mein pehla hai Add Entry. Ismein quick-fill presets, Money In/Out toggle, UPI, Cash ya Card mode aur strict validation hai jo galat amount ya future date reject karta hai.`,
      },
      {
        id: 'history',
        startSec: 62,
        endSec: 74,
        tab: 'history',
        selector: '[data-tour="history-ledger"]',
        clickTarget: true,
        title: '1:02–1:14 · F2 Saved history (persists offline)',
        enText: `Second: Saved History. Every record appears newest first and stays safely stored in your browser even after refreshing or reopening the page — no account or server needed.`,
        hiText: `Doosra feature hai Saved History. Saare records newest first order mein dikhte hain aur browser refresh ya reopen karne ke baad bhi safe rehte hain.`,
      },
      {
        id: 'edit-delete',
        startSec: 74,
        endSec: 84,
        tab: 'history',
        selector: '[data-tour="history-ledger"]',
        title: '1:14–1:24 · F3 Edit, duplicate & delete with Undo',
        enText: `Third: Edit and Delete. From any row you can edit details, repeat a transaction for today, or delete it with an instant Undo button while totals and charts update immediately.`,
        hiText: `Teesra feature hai Edit aur Delete. Har entry ko edit, duplicate ya Undo ke saath delete kar sakte hain aur saare totals aur charts turant update hote hain.`,
      },
      {
        id: 'filters',
        startSec: 84,
        endSec: 96,
        tab: 'history',
        selector: '[data-tour="history-filters"]',
        title: '1:24–1:36 · F4 Filter & search records',
        enText: `Fourth: Filter and Search. Quickly search notes, filter by category, payment mode, or This Week — strictly covering today plus the 6 days before it — and export any view to CSV.`,
        hiText: `Chautha feature hai Filter aur Search. Notes search karein, category, payment mode ya This Week — aaj aur pichhle 6 din — se filter karein aur CSV export karein.`,
      },
      {
        id: 'plan',
        startSec: 96,
        endSec: 108,
        tab: 'plan',
        selector: '[data-tour="plan-tabs"]',
        clickTarget: true,
        title: '1:36–1:48 · F5 Goal, progress bar & dashboard',
        enText: `Fifth: Goal and Dashboard. Set dated savings goals, track live progress bars and charts, plus extra tools like a What-If simulator, category budgets, and recurring rules.`,
        hiText: `Paanchva feature hai Goal aur Dashboard. Dated savings goals set karein, progress bar aur charts dekhein, saath hi What-If simulator aur category budgets use karein.`,
      },
      {
        id: 'alerts-goal',
        startSec: 108,
        endSec: 120,
        tab: 'dashboard',
        selector: '[data-tour="smart-alerts"]',
        clickTarget: true,
        title: '1:48–2:00 · F6 Smart date & spending alerts',
        enText: `Sixth: Smart Alerts. ${goal ? `MoneyWise tells you to save ${formatCurrency(goal.dailyNeeded)} a day for ${goal.goal.title}.` : 'It calculates daily savings needed for your dated goal.'} ${topCat ? `And it flags that ${topCat.category} are ${topCat.percentage}% of your spending.` : ''}`,
        hiText: `Chhatha feature hai Smart Alerts. ${goal ? `Yeh batata hai ki ${goal.goal.title} ke liye roz ${formatCurrency(goal.dailyNeeded)} save karein.` : ''} ${topCat ? `Saath hi ${topCat.category} ka spending share (${topCat.percentage}%) dikhata hai.` : ''}`,
      },
      {
        id: 'insights',
        startSec: 120,
        endSec: 160,
        tab: 'insights',
        selector: '[data-tour="insights-alerts"]',
        clickTarget: true,
        title: '2:00–2:40 · Explain how you built it',
        enText: `Now here is how I built MoneyWise. The frontend uses React 19, TypeScript, Tailwind CSS, and Recharts for responsive laptop and phone charts, with all student records persisted privately in browser localStorage — plus bonus features like a 12-week heatmap, split bill IOUs, dark mode, print reports, and JSON backup. One tricky bug I solved was timezone drift in date math by parsing local dates at UTC midnight so This Week filtering and goal countdowns never slip by a day.`,
        hiText: `Ab dekhte hain maine MoneyWise kaise banaya. Yeh React 19, TypeScript, Tailwind CSS aur Recharts se bana hai aur data browser localStorage mein safe rehta hai — saath hi 12-week heatmap, split bill IOUs, dark mode aur JSON backup bhi hain. Date math ke timezone shift bug ko maine UTC midnight parsing se solve kiya taaki countdown kabhi galat na ho.`,
      },
      {
        id: 'wrapup',
        startSec: 160,
        endSec: 180,
        tab: 'dashboard',
        selector: '[data-tour="kpi-strip"]',
        title: '2:40–3:00 · Future improvements',
        enText: `For future improvements, I plan to add optional encrypted cross-device sync, receipt photo scanning to auto-fill entries, a full Hindi language interface toggle, and monthly summary PDF sharing with parents. Thank you for watching my MoneyWise demonstration!`,
        hiText: `Future improvements mein main optional cross-device sync, receipt photo scanning, full Hindi UI toggle aur parents ke liye monthly PDF summary sharing add karna chahunga. MoneyWise dekhne ke liye bahut-bahut thank you!`,
      },
    ],
    [summary.balance, goal, topCat]
  );

  const activeStepIdx = useMemo(() => {
    const i = steps.findIndex((s) => elapsed >= s.startSec && elapsed < s.endSec);
    return i >= 0 ? i : steps.length - 1;
  }, [steps, elapsed]);
  const activeStep = steps[activeStepIdx];

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const cancelExport = useCallback(() => {
    exportAbortRef.current?.abort();
    exportAbortRef.current = null;
    setIsExporting(false);
  }, []);

  // Clean up on close
  useEffect(() => {
    if (!isOpen) {
      setElapsed(0);
      setIsPlaying(true);
      lastStepIdRef.current = null;
      stopSpeech();
      cancelExport();
      setSpotlightRect(null);
      setExportReady(null);
      setExportError(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSetModalOpen(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopSpeech();
    };
  }, [isOpen, onClose, onSetModalOpen, stopSpeech, cancelExport]);

  // Playback timer
  useEffect(() => {
    if (!isOpen || !isPlaying) return;
    const id = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 0.25 >= totalSec) {
          setIsPlaying(false);
          return totalSec;
        }
        return prev + 0.25;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [isOpen, isPlaying]);

  // Step transition: switch real tab, scroll target into view, move AI cursor, trigger click ripple, open/close modal, speak
  useEffect(() => {
    if (!isOpen) return;
    if (lastStepIdRef.current === activeStep.id) return;
    lastStepIdRef.current = activeStep.id;

    // 1. Toggle entry modal cleanly
    if (activeStep.openEntryModal) {
      onSwitchTab(activeStep.tab);
      // Aim at Add entry button first, ripple click, then open modal
      window.setTimeout(() => {
        const btn = document.querySelector(activeStep.selector) as HTMLElement | null;
        if (btn) {
          const r = btn.getBoundingClientRect();
          setCursorPos({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
          setSpotlightRect({
            top: r.top - 6,
            left: r.left - 6,
            width: r.width + 12,
            height: r.height + 12,
          });
          setClickPulse((c) => c + 1);
        }
      }, 220);
      window.setTimeout(() => {
        onSetModalOpen(true);
      }, 950);
    } else {
      onSetModalOpen(false);
      onSwitchTab(activeStep.tab);
      window.setTimeout(() => {
        const target = document.querySelector(activeStep.selector) as HTMLElement | null;
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          window.setTimeout(() => {
            const r = target.getBoundingClientRect();
            setSpotlightRect({
              top: Math.max(8, r.top - 8),
              left: Math.max(8, r.left - 8),
              width: Math.min(window.innerWidth - 16, r.width + 16),
              height: Math.min(window.innerHeight - 16, r.height + 16),
            });
            setCursorPos({
              x: Math.min(window.innerWidth - 40, r.left + Math.min(r.width * 0.45, 220)),
              y: Math.min(window.innerHeight - 140, r.top + Math.min(r.height * 0.35, 90)),
            });
            if (activeStep.clickTarget) {
              setClickPulse((c) => c + 1);
            }
          }, 320);
        } else {
          setSpotlightRect(null);
          setCursorPos({ x: window.innerWidth / 2, y: window.innerHeight / 3 });
        }
      }, 150);
    }

    // 2. Speak narration via browser Web Speech API
    if (voiceOn && isPlaying && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(
        language === 'en' ? activeStep.enText : activeStep.hiText
      );
      utter.lang = language === 'en' ? 'en-IN' : 'hi-IN';
      utter.rate = 1.03;
      window.speechSynthesis.speak(utter);
    }
  }, [isOpen, activeStep, onSwitchTab, onSetModalOpen, voiceOn, isPlaying, language]);

  const handleDownloadTourVideo = async () => {
    setExportError(null);
    setExportReady(null);
    stopSpeech();
    setIsPlaying(false);
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setIsExporting(true);
    setExportProgress(0);
    setExportStatus('Preparing voiceover audio…');

    const exportScenes: WalkthroughScene[] = steps.map((s) => ({
      id: s.id,
      startSec: s.startSec,
      endSec: s.endSec,
      chapter: `${fmtClock(s.startSec)}–${fmtClock(s.endSec)}`,
      title: s.title.split('·')[1]?.trim() ?? s.title,
      subtitle: 'MoneyWise 3-minute demonstration',
      enScript: s.enText,
      hiScript: s.hiText,
      tab: (s.openEntryModal ? 'add' : s.tab) as VideoTourTab,
    }));

    try {
      const result = await exportWalkthroughVideo({
        scenes: exportScenes,
        summary,
        language,
        durationSec: exportDurationChoice,
        onProgress: (fraction) => setExportProgress(fraction),
        onStatus: (msg) => setExportStatus(msg),
        signal: controller.signal,
      });
      const url = triggerDownload(result.blob, result.filename);
      setExportReady({ url, filename: result.filename, audioLabel: result.audioLabel });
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

  if (!isOpen) return null;

  const jumpStep = (idx: number) => {
    const clamped = Math.max(0, Math.min(steps.length - 1, idx));
    stopSpeech();
    lastStepIdRef.current = null;
    setElapsed(steps[clamped].startSec);
  };

  return (
    <>
      {/* Subtle Spotlight Ring (non-blocking pointer-events-none) */}
      {spotlightRect && !activeStep.openEntryModal && (
        <div
          aria-hidden="true"
          className="fixed z-40 pointer-events-none rounded-xl border-2 border-[#0F766E] dark:border-teal-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.16)] transition-all duration-500 ease-out"
          style={{
            top: spotlightRect.top,
            left: spotlightRect.left,
            width: spotlightRect.width,
            height: spotlightRect.height,
          }}
        />
      )}

      {/* Animated Virtual AI Cursor */}
      <div
        aria-hidden="true"
        className="fixed z-50 pointer-events-none transition-all duration-700 ease-out"
        style={{
          transform: `translate(${cursorPos.x}px, ${cursorPos.y}px)`,
        }}
      >
        <div className="relative">
          <div className="flex items-center gap-1.5">
            <MousePointer2
              className="w-6 h-6 text-[#0F766E] dark:text-teal-300 fill-white dark:fill-[#0F172A] drop-shadow-md -rotate-6"
              strokeWidth={2.2}
            />
            <span className="px-2 py-0.5 rounded bg-[#0F172A] text-white text-[10px] font-mono font-medium shadow-sm whitespace-nowrap">
              AI Guide
            </span>
          </div>
          {clickPulse > 0 && (
            <span
              key={clickPulse}
              className="absolute -top-2 -left-2 w-10 h-10 rounded-full border-2 border-[#2DD4BF] animate-ping opacity-75"
            />
          )}
        </div>
      </div>

      {/* Sleek Bottom Narration & Control Dock */}
      <div
        role="region"
        aria-label="Live guided tour controls"
        className="fixed bottom-16 md:bottom-4 inset-x-3 sm:inset-x-6 z-50 max-w-4xl mx-auto bg-[#0F172A]/95 backdrop-blur-md text-white border border-slate-700 rounded-2xl shadow-xl p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] font-mono text-teal-300">
              <span>{activeStep.title}</span>
              <span aria-hidden="true">·</span>
              <span>
                Step {activeStepIdx + 1}/{steps.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {fmtClock(elapsed)} / {fmtClock(totalSec)}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-100 leading-snug mt-1">
              {language === 'en' ? activeStep.enText : activeStep.hiText}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onSetModalOpen(false);
              cancelExport();
              stopSpeech();
              onClose();
            }}
            aria-label="Exit guided tour"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrubber */}
        <input
          type="range"
          min={0}
          max={totalSec}
          step={1}
          value={Math.floor(elapsed)}
          onChange={(e) => {
            stopSpeech();
            lastStepIdRef.current = null;
            setElapsed(Number(e.target.value));
          }}
          aria-label="Tour timeline"
          className="mw-slider"
        />

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => jumpStep(activeStepIdx - 1)}
              aria-label="Previous step"
              className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-slate-700 hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (elapsed >= totalSec) {
                  setElapsed(0);
                  lastStepIdRef.current = null;
                }
                if (isPlaying) {
                  stopSpeech();
                  setIsPlaying(false);
                } else {
                  lastStepIdRef.current = null;
                  setIsPlaying(true);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0F766E] rounded-md hover:bg-[#0D6B5F] cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause' : elapsed >= totalSec ? 'Replay' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => jumpStep(activeStepIdx + 1)}
              aria-label="Next step"
              className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-slate-700 hover:bg-slate-800 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setVoiceOn((v) => !v);
                stopSpeech();
              }}
              aria-label={voiceOn ? 'Mute voice' : 'Unmute voice'}
              className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-slate-700 hover:bg-slate-800 cursor-pointer"
            >
              {voiceOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-800 rounded-md text-[11px] ml-1">
              <button
                type="button"
                onClick={() => {
                  setLanguage('en');
                  lastStepIdRef.current = null;
                }}
                className={`px-2 py-0.5 rounded cursor-pointer ${language === 'en' ? 'bg-slate-950 text-white' : 'text-slate-400'}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => {
                  setLanguage('hi');
                  lastStepIdRef.current = null;
                }}
                className={`px-2 py-0.5 rounded cursor-pointer ${language === 'hi' ? 'bg-slate-950 text-white' : 'text-slate-400'}`}
              >
                HI
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Video export length"
              disabled={isExporting}
              value={exportDurationChoice}
              onChange={(e) => setExportDurationChoice(Number(e.target.value) as 45 | 180)}
              className="px-2 py-1.5 text-xs font-medium rounded-md border border-slate-700 bg-slate-900 text-slate-100"
            >
              <option value={180}>Full 3:00 video</option>
              <option value={45}>Quick 0:45 video</option>
            </select>
            {isExporting ? (
              <button
                type="button"
                onClick={cancelExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#BE123C] rounded-md hover:bg-[#9F1239] cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-white" />
                Cancel ({Math.round(exportProgress * 100)}%)
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDownloadTourVideo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-[#0F172A] rounded-md hover:bg-slate-100 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#0F766E]" />
                Download video
              </button>
            )}
          </div>
        </div>

        {isExporting && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono text-teal-300">
              <span>{exportStatus}</span>
              <span>{Math.round(exportProgress * 100)}%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2DD4BF] transition-all duration-150"
                style={{ width: `${Math.round(exportProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {exportError && (
          <p className="text-[11px] text-rose-300">{exportError}</p>
        )}

        {exportReady && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-300">
            <span>Ready: {exportReady.filename} ({exportReady.audioLabel})</span>
            <a
              href={exportReady.url}
              download={exportReady.filename}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30 font-medium"
            >
              <Download className="w-3 h-3" />
              Save video file
            </a>
          </div>
        )}
      </div>
    </>
  );
}
