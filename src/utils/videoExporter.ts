import { FinancialSummary } from './analytics';
import { formatCurrency } from './dates';

export type VideoTourTab = 'dashboard' | 'add' | 'history' | 'plan' | 'calendar' | 'insights';

export interface WalkthroughScene {
  id: string;
  startSec: number;
  endSec: number;
  chapter: string;
  title: string;
  subtitle: string;
  enScript: string;
  hiScript: string;
  tab?: VideoTourTab;
}

export interface VideoExportOptions {
  scenes: WalkthroughScene[];
  summary: FinancialSummary;
  language: 'en' | 'hi';
  /** Total video duration in seconds (180 = 3:00 full walkthrough, 45 = quick preview) */
  durationSec: number;
  onProgress: (fraction: number, currentSec: number) => void;
  onStatus?: (message: string) => void;
  signal: AbortSignal;
}

export interface VideoExportResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  hasVoiceover: boolean;
  audioLabel: string;
}

function pickSupportedMimeType(): { mimeType: string; ext: 'mp4' | 'webm' } {
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
    { mimeType: 'video/mp4', ext: 'mp4' },
  ];
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', ext: 'webm' };
  }
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: 'video/webm', ext: 'webm' };
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

interface VoiceoverFetchResult {
  buffer: AudioBuffer | null;
  rateLimited: boolean;
}

async function fetchFullVoiceover(
  text: string,
  language: 'en' | 'hi',
  audioCtx: AudioContext,
  signal: AbortSignal
): Promise<VoiceoverFetchResult> {
  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language }),
      signal,
    });
    if (res.status === 429) {
      return { buffer: null, rateLimited: true };
    }
    if (!res.ok) return { buffer: null, rateLimited: false };
    const json = (await res.json()) as { data?: string };
    if (!json.data) return { buffer: null, rateLimited: false };
    const buf = base64ToArrayBuffer(json.data);
    const decoded = await audioCtx.decodeAudioData(buf);
    return { buffer: decoded, rateLimited: false };
  } catch {
    return { buffer: null, rateLimited: false };
  }
}

function startAmbientBed(audioCtx: AudioContext, dest: MediaStreamAudioDestinationNode) {
  const master = audioCtx.createGain();
  master.gain.value = 0.04;
  master.connect(dest);

  // Subtle warm chord pad (Cmaj7 / Am7 cycling gently)
  const freqs = [261.63, 329.63, 392.0, 493.88];
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 650;
  filter.connect(master);

  const oscs = freqs.map((f, i) => {
    const osc = audioCtx.createOscillator();
    osc.type = i % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.value = f;
    osc.detune.value = (i - 1.5) * 4;
    const g = audioCtx.createGain();
    g.gain.value = i === 0 ? 0.45 : 0.25;
    osc.connect(g);
    g.connect(filter);
    osc.start();
    return osc;
  });

  // Gentle breathing LFO
  const lfo = audioCtx.createOscillator();
  const lfoGain = audioCtx.createGain();
  lfo.frequency.value = 0.16;
  lfoGain.gain.value = 0.018;
  lfo.connect(lfoGain);
  lfoGain.connect(master.gain);
  lfo.start();

  return () => {
    try {
      const now = audioCtx.currentTime;
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    } catch {
      // Ignore if AudioContext is already closed
    }
    oscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore
      }
    });
    try {
      lfo.stop();
    } catch {
      // ignore
    }
  };
}

function playClickChime(audioCtx: AudioContext, dest: MediaStreamAudioDestinationNode) {
  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.12);
  } catch {
    // ignore if audio context stopped
  }
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function resolveSceneTab(scene: WalkthroughScene): VideoTourTab {
  if (scene.tab) return scene.tab;
  switch (scene.id) {
    case 'add-entry':
      return 'add';
    case 'history':
    case 'filters':
    case 'f1-f3':
      return 'history';
    case 'plan':
    case 'f4-f6':
      return 'plan';
    case 'calendar':
      return 'calendar';
    case 'insights':
    case 'extras':
    case 'build':
      return 'insights';
    default:
      return 'dashboard';
  }
}

function drawAICursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rippleProgress: number
) {
  // Click ripple ring when active
  if (rippleProgress > 0 && rippleProgress < 1) {
    const r = 8 + rippleProgress * 36;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(45, 212, 191, ${1 - rippleProgress})`;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Pointer arrow
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = 'rgba(2, 6, 23, 0.35)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 22);
  ctx.lineTo(6, 17);
  ctx.lineTo(12, 26);
  ctx.lineTo(16, 24);
  ctx.lineTo(10, 14);
  ctx.lineTo(18, 14);
  ctx.closePath();
  ctx.fillStyle = '#0F766E';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Compact AI Guide tag
  ctx.shadowBlur = 0;
  drawRoundedRect(ctx, 18, 16, 72, 22, 6);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.fillStyle = '#5EEAD4';
  ctx.font = '600 11px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('AI Guide', 54, 31);
  ctx.restore();
}

function drawSpotlight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();
  drawRoundedRect(ctx, x - 4, y - 4, w + 8, h + 8, 12);
  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 4]);
  ctx.stroke();
  ctx.restore();
}

function drawMoneyWiseAppMockup(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  activeTab: VideoTourTab,
  scene: WalkthroughScene,
  sceneProgress: number,
  summary: FinancialSummary
): { cursorX: number; cursorY: number; ripple: number } {
  // Browser frame shell
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, bx, by, bw, bh, 16);
  ctx.fillStyle = '#F7F8FA';
  ctx.fill();
  ctx.restore();

  // Clip inside browser frame
  ctx.save();
  drawRoundedRect(ctx, bx, by, bw, bh, 16);
  ctx.clip();

  // Browser chrome strip
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(bx, by, bw, 32);
  const dotColors = ['#F87171', '#FBBF24', '#34D399'];
  dotColors.forEach((col, i) => {
    ctx.beginPath();
    ctx.arc(bx + 18 + i * 16, by + 16, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  });
  drawRoundedRect(ctx, bx + 160, by + 7, bw - 320, 18, 6);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.fillStyle = '#64748B';
  ctx.font = '500 10px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('moneywise.app · student pocket money tracker', bx + bw / 2, by + 19);

  // MoneyWise 3-zone header
  const hy = by + 32;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(bx, hy, bw, 46);
  ctx.strokeStyle = '#E4E7EC';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bx, hy + 46);
  ctx.lineTo(bx + bw, hy + 46);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('MoneyWise', bx + 24, hy + 29);

  const navItems: Array<{ id: VideoTourTab; label: string }> = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'history', label: 'History' },
    { id: 'plan', label: 'Goals & Plan' },
    { id: 'calendar', label: 'Calendar' },
    { id: 'insights', label: 'Insights' },
  ];
  const navStartX = bx + 230;
  const navPositions: Record<string, { x: number; y: number; w: number }> = {};
  ctx.font = '500 13px "DM Sans", system-ui, sans-serif';
  navItems.forEach((item, i) => {
    const nx = navStartX + i * 116;
    const isAct = activeTab === item.id || (activeTab === 'add' && item.id === 'dashboard');
    ctx.textAlign = 'left';
    ctx.fillStyle = isAct ? '#0F172A' : '#64748B';
    ctx.fillText(item.label, nx, hy + 28);
    const tw = ctx.measureText(item.label).width;
    if (isAct) {
      ctx.fillStyle = '#0F766E';
      ctx.fillRect(nx, hy + 43, tw, 3);
    }
    navPositions[item.id] = { x: nx + tw / 2, y: hy + 24, w: tw };
  });

  // Add entry button
  const btnX = bx + bw - 122;
  const btnY = hy + 10;
  drawRoundedRect(ctx, btnX, btnY, 98, 28, 7);
  ctx.fillStyle = '#0F766E';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 12px "DM Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('+ Add entry', btnX + 49, btnY + 18);

  // Content area coordinates
  const cx = bx + 28;
  const cy = hy + 62;
  const cw = bw - 56;
  const goal = summary.primaryGoalProgress;
  const topCat = summary.categoryBreakdown[0];

  // Default cursor anchor inside app
  let targetX = bx + bw * 0.52;
  let targetY = cy + 120;
  let fromX = bx + bw * 0.3;
  let fromY = hy + 24;
  let rippleStart = 0.32;

  if (activeTab === 'dashboard') {
    // KPI strip
    const kpis = [
      { label: 'Total received', val: formatCurrency(summary.totalReceived), col: '#0F172A' },
      { label: 'Total spent', val: formatCurrency(summary.totalSpent), col: '#BE123C' },
      { label: 'Current balance', val: formatCurrency(summary.balance), col: '#0F766E' },
      { label: 'Savings rate', val: `${summary.savingsRate}%`, col: '#0F172A' },
    ];
    const kw = (cw - 36) / 4;
    kpis.forEach((k, i) => {
      const kx = cx + i * (kw + 12);
      drawRoundedRect(ctx, kx, cy, kw, 68, 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E4E7EC';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748B';
      ctx.font = '500 11px "DM Sans", system-ui, sans-serif';
      ctx.fillText(k.label, kx + 14, cy + 23);

      ctx.fillStyle = k.col;
      ctx.font = '700 21px "IBM Plex Mono", monospace';
      ctx.fillText(k.val, kx + 14, cy + 52);
    });

    // Wallet split strip
    const wy = cy + 82;
    const ww = (cw - 24) / 3;
    summary.walletBreakdown.slice(0, 3).forEach((wItem, i) => {
      const wx = cx + i * (ww + 12);
      drawRoundedRect(ctx, wx, wy, ww, 52, 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E4E7EC';
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748B';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.fillText(wItem.label.toUpperCase(), wx + 14, wy + 20);
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 15px "IBM Plex Mono", monospace';
      ctx.fillText(formatCurrency(wItem.balance), wx + 14, wy + 40);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0F766E';
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.fillText(`${wItem.spendSharePct}% spent`, wx + ww - 14, wy + 40);
    });

    // Bottom row: Goal & Smart Alerts + Category Bars
    const ry = wy + 66;
    const leftW = cw * 0.52;
    drawRoundedRect(ctx, cx, ry, leftW, 134, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E4E7EC';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(goal ? `Goal: ${goal.goal.title}` : 'Primary savings goal', cx + 16, ry + 26);

    const pct = goal?.percentage ?? 0;
    const animPct = Math.min(pct, pct * easeOutCubic(Math.min(1, sceneProgress * 1.8)));
    drawRoundedRect(ctx, cx + 16, ry + 38, leftW - 32, 12, 6);
    ctx.fillStyle = '#E2E8F0';
    ctx.fill();
    if (animPct > 0) {
      drawRoundedRect(ctx, cx + 16, ry + 38, ((leftW - 32) * animPct) / 100, 12, 6);
      ctx.fillStyle = '#0F766E';
      ctx.fill();
    }

    ctx.fillStyle = '#0F766E';
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillText(
      goal
        ? `Save ${formatCurrency(goal.dailyNeeded)}/day · ${goal.daysRemaining} days remaining`
        : 'Set a target date for live pace',
      cx + 16,
      ry + 72
    );
    ctx.fillStyle = '#B45309';
    ctx.font = '500 11px "DM Sans", system-ui, sans-serif';
    ctx.fillText(
      topCat
        ? `Alert: ${topCat.category} is ${topCat.percentage}% of your spending.`
        : 'Log expenses to see category alerts.',
      cx + 16,
      ry + 98
    );
    ctx.fillStyle = '#475569';
    ctx.fillText(`Streak: ${summary.currentNoSpendStreak} no-spend days · ${summary.sortedTransactions.length} entries saved`, cx + 16, ry + 118);

    // Right chart card
    const rx = cx + leftW + 14;
    const rw = cw - leftW - 14;
    drawRoundedRect(ctx, rx, ry, rw, 134, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E4E7EC';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Spending by category', rx + 16, ry + 26);

    const barColors = ['#0F766E', '#F59E0B', '#3B82F6', '#8B5CF6'];
    summary.categoryBreakdown.slice(0, 4).forEach((cat, i) => {
      const byRow = ry + 44 + i * 21;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.font = '500 10px "DM Sans", system-ui, sans-serif';
      ctx.fillText(cat.shortLabel, rx + 16, byRow + 10);

      drawRoundedRect(ctx, rx + 102, byRow + 1, rw - 156, 10, 5);
      ctx.fillStyle = '#F1F5F9';
      ctx.fill();
      const barFill = ((rw - 156) * cat.percentage * easeOutCubic(Math.min(1, sceneProgress * 2))) / 100;
      if (barFill > 2) {
        drawRoundedRect(ctx, rx + 102, byRow + 1, barFill, 10, 5);
        ctx.fillStyle = barColors[i % barColors.length];
        ctx.fill();
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0F172A';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.fillText(`${cat.percentage}%`, rx + rw - 14, byRow + 10);
    });

    if (scene.id === 'wallets') {
      drawSpotlight(ctx, cx, wy, cw, 52);
      targetX = cx + ww * 0.5;
      targetY = wy + 26;
    } else if (scene.id === 'alerts-goal') {
      drawSpotlight(ctx, cx, ry, leftW, 134);
      targetX = cx + 180;
      targetY = ry + 84;
    } else {
      drawSpotlight(ctx, cx, cy, cw, 68);
      fromX = cx + 120;
      fromY = cy + 40;
      targetX = cx + kw * 2.5 + 24;
      targetY = cy + 38;
    }
  } else if (activeTab === 'add') {
    // Dimmed background + Entry modal
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(bx, hy + 46, bw, bh - 78);

    const mx = bx + bw / 2 - 220;
    const my = cy + 6;
    const mw = 440;
    const mh = 268;
    drawRoundedRect(ctx, mx, my, mw, mh, 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Add entry — validated form (F1)', mx + 24, my + 32);

    // Presets
    const presets = ['Canteen ₹60', 'Bus pass ₹30', 'Pocket money ₹500'];
    presets.forEach((p, i) => {
      drawRoundedRect(ctx, mx + 24 + i * 134, my + 48, 126, 26, 6);
      ctx.fillStyle = i === 0 ? '#F0FDFA' : '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = i === 0 ? '#0F766E' : '#CBD5E1';
      ctx.stroke();
      ctx.fillStyle = i === 0 ? '#0F766E' : '#475569';
      ctx.font = '500 11px "DM Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p, mx + 24 + i * 134 + 63, my + 65);
    });

    // Fields
    const fields = [
      { label: 'Type & payment mode', val: 'Money out · UPI' },
      { label: 'Category', val: 'Food & snacks' },
      { label: 'Amount (₹)', val: '₹60  (rejects negative / blank)' },
    ];
    fields.forEach((f, i) => {
      const fy = my + 90 + i * 44;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748B';
      ctx.font = '500 10px "DM Sans", system-ui, sans-serif';
      ctx.fillText(f.label, mx + 24, fy);
      drawRoundedRect(ctx, mx + 24, fy + 5, mw - 48, 28, 7);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.font = '500 12px "IBM Plex Mono", monospace';
      ctx.fillText(f.val, mx + 36, fy + 23);
    });

    // Save button
    drawRoundedRect(ctx, mx + mw - 140, my + mh - 42, 116, 30, 7);
    ctx.fillStyle = '#0F766E';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 12px "DM Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Save entry', mx + mw - 82, my + mh - 23);

    fromX = btnX + 49;
    fromY = btnY + 14;
    targetX = mx + mw - 82;
    targetY = my + mh - 27;
    rippleStart = 0.55;
    drawSpotlight(ctx, mx, my, mw, mh);
  } else if (activeTab === 'history') {
    // Filter bar
    drawRoundedRect(ctx, cx, cy, cw, 44, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E4E7EC';
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = '500 12px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Search notes…   |   Category: All   |   Mode: All   |   Range: This week (7 days)   |   Export CSV', cx + 16, cy + 27);

    // Table header
    const ty = cy + 56;
    drawRoundedRect(ctx, cx, ty, cw, 224, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E4E7EC';
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(cx + 1, ty + 1, cw - 2, 32);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillText('DATE', cx + 18, ty + 21);
    ctx.fillText('CATEGORY & NOTE', cx + 130, ty + 21);
    ctx.fillText('MODE', cx + 490, ty + 21);
    ctx.textAlign = 'right';
    ctx.fillText('AMOUNT', cx + cw - 150, ty + 21);
    ctx.fillText('ACTIONS', cx + cw - 22, ty + 21);

    summary.sortedTransactions.slice(0, 5).forEach((tx, i) => {
      const ry = ty + 34 + i * 37;
      ctx.strokeStyle = '#F1F5F9';
      ctx.beginPath();
      ctx.moveTo(cx + 12, ry + 36);
      ctx.lineTo(cx + cw - 12, ry + 36);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748B';
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.fillText(tx.date, cx + 18, ry + 22);

      ctx.fillStyle = '#0F172A';
      ctx.font = '500 12px "DM Sans", system-ui, sans-serif';
      const label = `${tx.category}${tx.note ? ` · ${tx.note}` : ''}`.slice(0, 38);
      ctx.fillText(label, cx + 130, ry + 22);

      ctx.fillStyle = '#475569';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillText((tx.paymentMethod ?? 'upi').toUpperCase(), cx + 490, ry + 22);

      ctx.textAlign = 'right';
      ctx.fillStyle = tx.type === 'in' ? '#15803D' : '#BE123C';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.fillText(`${tx.type === 'in' ? '+' : '-'}${formatCurrency(tx.amount)}`, cx + cw - 150, ry + 22);

      ctx.fillStyle = '#0F766E';
      ctx.font = '500 11px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Dup · Edit · Delete', cx + cw - 22, ry + 22);
    });

    if (scene.id === 'filters') {
      drawSpotlight(ctx, cx, cy, cw, 44);
      targetX = cx + 380;
      targetY = cy + 22;
    } else {
      drawSpotlight(ctx, cx, ty, cw, 224);
      fromX = navPositions.history.x;
      fromY = navPositions.history.y;
      targetX = cx + cw - 65;
      targetY = ty + 56;
    }
  } else if (activeTab === 'plan') {
    const tabs = ['Goals', 'What-If Simulator', 'Budgets', 'Recurring'];
    tabs.forEach((t, i) => {
      drawRoundedRect(ctx, cx + i * 160, cy, 148, 34, 8);
      ctx.fillStyle = i === 0 ? '#0F766E' : '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = i === 0 ? '#0F766E' : '#E4E7EC';
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = i === 0 ? '#FFFFFF' : '#475569';
      ctx.font = '600 12px "DM Sans", system-ui, sans-serif';
      ctx.fillText(t, cx + i * 160 + 74, cy + 21);
    });

    const gy = cy + 50;
    const gw = (cw - 24) / 3;
    summary.goalProgressList.slice(0, 3).forEach((gp, i) => {
      const gx = cx + i * (gw + 12);
      drawRoundedRect(ctx, gx, gy, gw, 126, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = gp.goal.isPrimary ? '#0F766E' : '#E4E7EC';
      ctx.lineWidth = gp.goal.isPrimary ? 2 : 1;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#0F172A';
      ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(gp.goal.title, gx + 16, gy + 30);

      ctx.fillStyle = '#0F766E';
      ctx.font = '700 20px "IBM Plex Mono", monospace';
      ctx.fillText(`${gp.percentage}%`, gx + 16, gy + 62);

      drawRoundedRect(ctx, gx + 16, gy + 74, gw - 32, 10, 5);
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();
      drawRoundedRect(ctx, gx + 16, gy + 74, ((gw - 32) * gp.percentage) / 100, 10, 5);
      ctx.fillStyle = '#0F766E';
      ctx.fill();

      ctx.fillStyle = '#64748B';
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.fillText(`${formatCurrency(gp.dailyNeeded)}/day · ${gp.daysRemaining}d left`, gx + 16, gy + 108);
    });

    // Bottom card for budgets + recurring preview
    drawRoundedRect(ctx, cx, gy + 142, cw, 82, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E4E7EC';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Monthly Envelope Budgets · Recurring Pocket Money · What-If Cut-Spending Simulator', cx + 18, gy + 174);
    ctx.fillStyle = '#64748B';
    ctx.font = '400 12px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Drag sliders to see how cutting ₹20/day in snacks reaches your savings goal weeks earlier.', cx + 18, gy + 200);

    drawSpotlight(ctx, cx, cy, cw, 34);
    fromX = navPositions.plan.x;
    fromY = navPositions.plan.y;
    targetX = cx + 234;
    targetY = cy + 17;
  } else if (activeTab === 'calendar') {
    drawRoundedRect(ctx, cx, cy, cw, 168, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E4E7EC';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('12-week spending heatmap (click any day to inspect or add)', cx + 18, cy + 26);

    const shades = ['#F1F5F9', '#CCFBF1', '#5EEAD4', '#0F766E', '#115E59'];
    const cols = 12;
    const rows = 7;
    const cellW = Math.floor((cw - 48) / cols) - 4;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const idx = c * 7 + r;
        const cell = summary.calendar84[idx];
        const shadeIdx = !cell || cell.spent === 0 ? 0 : cell.spent < 100 ? 1 : cell.spent < 250 ? 2 : cell.spent < 450 ? 3 : 4;
        const x = cx + 20 + c * (cellW + 4);
        const y = cy + 40 + r * 16;
        drawRoundedRect(ctx, x, y, cellW, 12, 3);
        ctx.fillStyle = shades[shadeIdx];
        ctx.fill();
      }
    }

    drawRoundedRect(ctx, cx, cy + 182, cw, 92, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E4E7EC';
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Split Bill Calculator & Friend IOUs', cx + 18, cy + 210);
    ctx.fillStyle = '#0F766E';
    ctx.font = '600 12px "IBM Plex Mono", monospace';
    ctx.fillText(
      `Owed to you: ${formatCurrency(summary.iouOwedToMe)}   |   You owe: ${formatCurrency(summary.iouIOwe)}`,
      cx + 18,
      cy + 240
    );
    ctx.fillStyle = '#64748B';
    ctx.font = '400 11px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Divide canteen or outing bills equally and settle friend IOUs in one click.', cx + 18, cy + 260);

    drawSpotlight(ctx, cx, cy, cw, 168);
    fromX = navPositions.calendar.x;
    fromY = navPositions.calendar.y;
    targetX = cx + 240;
    targetY = cy + 90;
  } else {
    // Insights tab
    const cards = [
      { title: 'Monthly Trend', sub: 'Income vs spending bars across months' },
      { title: 'Weekday vs Weekend', sub: 'Spot weekend overspending spikes' },
      { title: 'Smart Alerts & Coach', sub: `${summary.smartAlerts.length} live data-driven tips` },
      { title: 'Dark Mode & Backup', sub: 'JSON export/restore & printable report' },
    ];
    const hw = (cw - 14) / 2;
    cards.forEach((card, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = cx + col * (hw + 14);
      const y = cy + row * 94;
      drawRoundedRect(ctx, x, y, hw, 82, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E4E7EC';
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#0F172A';
      ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(card.title, x + 18, y + 32);
      ctx.fillStyle = '#64748B';
      ctx.font = '400 12px "DM Sans", system-ui, sans-serif';
      ctx.fillText(card.sub, x + 18, y + 58);
    });

    drawRoundedRect(ctx, cx, cy + 196, cw, 78, 12);
    ctx.fillStyle = '#F0FDFA';
    ctx.fill();
    ctx.strokeStyle = '#99F6E4';
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F766E';
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Zero Login · Local Browser Storage · Responsive Phone & Laptop UI', cx + 18, cy + 226);
    ctx.fillStyle = '#115E59';
    ctx.font = '400 12px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Built with React 19, TypeScript, Tailwind CSS v4, Recharts, and UTC-safe date calculations.', cx + 18, cy + 252);

    drawSpotlight(ctx, cx, cy, cw, 176);
    fromX = navPositions.insights.x;
    fromY = navPositions.insights.y;
    targetX = cx + hw + 90;
    targetY = cy + 40;
  }

  ctx.restore(); // end browser clip

  const moveT = easeOutCubic(Math.min(1, sceneProgress / 0.35));
  const cursorX = lerp(fromX, targetX, moveT);
  const cursorY = lerp(fromY, targetY, moveT);
  const ripple =
    sceneProgress >= rippleStart && sceneProgress <= rippleStart + 0.22
      ? (sceneProgress - rippleStart) / 0.22
      : 0;

  return { cursorX, cursorY, ripple };
}

function drawSceneFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: WalkthroughScene,
  sceneProgress: number,
  overallProgress: number,
  elapsedSec: number,
  totalSec: number,
  summary: FinancialSummary,
  language: 'en' | 'hi'
): { ripple: number } {
  // Rich MoneyWise studio backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0B1120');
  bg.addColorStop(0.55, '#0F2933');
  bg.addColorStop(1, '#115E59');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Top studio title bar
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, 0, w, 54);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('MoneyWise', 40, 34);

  ctx.fillStyle = '#5EEAD4';
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  ctx.fillText(scene.chapter.toUpperCase(), 170, 33);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(scene.title, w / 2 + 40, 33);

  const mm = Math.floor(elapsedSec / 60);
  const ss = String(Math.floor(elapsedSec % 60)).padStart(2, '0');
  const tmm = Math.floor(totalSec / 60);
  const tss = String(Math.floor(totalSec % 60)).padStart(2, '0');
  ctx.textAlign = 'right';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 14px "IBM Plex Mono", monospace';
  ctx.fillText(`${mm}:${ss} / ${tmm}:${tss}`, w - 40, 33);

  // Center live website mockup with animated AI Guide cursor
  const activeTab = resolveSceneTab(scene);
  const bx = 92;
  const by = 74;
  const bw = w - 184;
  const bh = 472;

  const { cursorX, cursorY, ripple } = drawMoneyWiseAppMockup(
    ctx,
    bx,
    by,
    bw,
    bh,
    activeTab,
    scene,
    sceneProgress,
    summary
  );

  drawAICursor(ctx, cursorX, cursorY, ripple);

  // Caption bar at bottom
  const capX = 64;
  const capW = w - 128;
  const capH = 122;
  const capY = h - capH - 26;
  drawRoundedRect(ctx, capX, capY, capW, capH, 14);
  ctx.fillStyle = 'rgba(2,6,23,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const caption = language === 'en' ? scene.enScript : scene.hiScript;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '400 19px "DM Sans", system-ui, sans-serif';
  const capLines = wrapText(ctx, caption, capW - 64).slice(0, 3);
  const startCapY = capY + (capH - (capLines.length - 1) * 28) / 2 + 6;
  capLines.forEach((line, i) => {
    ctx.fillText(line, w / 2, startCapY + i * 28);
  });

  // Bottom progress track
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, h - 7, w, 7);
  ctx.fillStyle = '#2DD4BF';
  ctx.fillRect(0, h - 7, w * Math.min(1, overallProgress), 7);

  return { ripple };
}

export async function exportWalkthroughVideo({
  scenes,
  summary,
  language,
  durationSec,
  onProgress,
  onStatus,
  signal,
}: VideoExportOptions): Promise<VideoExportResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video export is not supported in this browser. Try Chrome, Edge, or Safari.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize video canvas.');

  // Initialize Web Audio mixer so exported video ALWAYS includes an audio track
  const AudioCtxCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = AudioCtxCtor ? new AudioCtxCtor() : null;
  if (audioCtx && audioCtx.state === 'suspended') {
    await audioCtx.resume().catch(() => {});
  }
  const audioDest = audioCtx ? audioCtx.createMediaStreamDestination() : null;

  // Step 1: Generate ONE single combined AI voiceover track (stays under Free Tier 3 RPM limit)
  let fullVoiceBuffer: AudioBuffer | null = null;
  let rateLimited = false;

  if (audioCtx && audioDest) {
    onStatus?.('Generating AI voiceover track (1 request for full video)…');
    const combinedScript = scenes
      .map((scene) => (language === 'en' ? scene.enScript : scene.hiScript).trim())
      .join(' ... ');

    const result = await fetchFullVoiceover(combinedScript, language, audioCtx, signal);
    fullVoiceBuffer = result.buffer;
    rateLimited = result.rateLimited;
  }

  if (signal.aborted) {
    await audioCtx?.close().catch(() => {});
    throw new Error('CANCELLED');
  }

  // Step 2: Build timeline — align scenes proportionally to spoken word count when voiceover is ready
  const isFullMode = durationSec >= 120;
  const wordCounts = scenes.map((s) => {
    const txt = (language === 'en' ? s.enScript : s.hiScript).trim();
    return Math.max(8, txt.split(/\s+/).length);
  });
  const totalWords = wordCounts.reduce((a, b) => a + b, 0);

  const actualTotalSec =
    fullVoiceBuffer && isFullMode
      ? Math.max(durationSec * 0.65, fullVoiceBuffer.duration + 0.8)
      : durationSec;

  const baseTotal = scenes[scenes.length - 1]?.endSec ?? 180;
  const timeline: Array<{
    scene: WalkthroughScene;
    startSec: number;
    endSec: number;
  }> = [];

  let cursorSec = 0;
  scenes.forEach((scene, idx) => {
    const weight = fullVoiceBuffer && isFullMode
      ? wordCounts[idx] / totalWords
      : Math.max(1, scene.endSec - scene.startSec) / baseTotal;
    const slotDur = actualTotalSec * weight;
    timeline.push({
      scene,
      startSec: cursorSec,
      endSec: cursorSec + slotDur,
    });
    cursorSec += slotDur;
  });

  const hasVoiceover = Boolean(fullVoiceBuffer);
  const audioLabel = hasVoiceover
    ? 'AI voiceover + background music + click sounds'
    : rateLimited
      ? 'Background music + click sounds (voiceover rate-limited — retry in ~30s)'
      : 'Background music + click sounds';

  onStatus?.(
    hasVoiceover
      ? 'Recording 1280×720 HD video with AI voiceover & music…'
      : rateLimited
        ? 'Voiceover limit hit — recording with music & click sounds…'
        : 'Recording 1280×720 HD video with music & click sounds…'
  );

  const { mimeType, ext } = pickSupportedMimeType();
  const canvasStream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
  if (audioDest) {
    combinedTracks.push(...audioDest.stream.getAudioTracks());
  }
  const stream = new MediaStream(combinedTracks);

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 2_500_000,
    audioBitsPerSecond: 128_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  let stopAmbient: (() => void) | null = null;
  let activeVoiceSource: AudioBufferSourceNode | null = null;
  if (audioCtx && audioDest) {
    stopAmbient = startAmbientBed(audioCtx, audioDest);
  }

  const cleanupAudio = () => {
    stopAmbient?.();
    stopAmbient = null;
    if (activeVoiceSource) {
      try {
        activeVoiceSource.stop();
      } catch {
        // ignore
      }
      activeVoiceSource = null;
    }
    audioCtx?.close().catch(() => {});
  };

  const done = new Promise<VideoExportResult>((resolve, reject) => {
    recorder.onerror = () => {
      cleanupAudio();
      reject(new Error('Recording failed during export.'));
    };
    recorder.onstop = async () => {
      cleanupAudio();
      stream.getTracks().forEach((t) => t.stop());
      if (signal.aborted) {
        reject(new Error('CANCELLED'));
        return;
      }
      const rawBlob = new Blob(chunks, { type: mimeType });
      let finalBlob = rawBlob;
      let finalMime = mimeType;
      let finalExt: 'mp4' | 'webm' = ext;

      if (ext !== 'mp4') {
        try {
          onStatus?.('Converting to universal MP4 (H.264 + AAC)…');
          const convRes = await fetch('/api/convert-mp4', {
            method: 'POST',
            headers: { 'Content-Type': 'application/octet-stream' },
            body: rawBlob,
          });
          if (convRes.ok) {
            const mp4Blob = await convRes.blob();
            if (mp4Blob.size > 1024) {
              finalBlob = mp4Blob;
              finalMime = 'video/mp4';
              finalExt = 'mp4';
            }
          }
        } catch {
          // Graceful fallback to original WebM if server converter isn't reachable
        }
      }

      resolve({
        blob: finalBlob,
        filename: `moneywise-demo-${Math.round(actualTotalSec)}s-${language}.${finalExt}`,
        mimeType: finalMime,
        hasVoiceover,
        audioLabel,
      });
    };
  });

  recorder.start(250);
  const startTime = performance.now();
  let clickPlayedForScene = -1;

  // Start the single continuous AI voiceover track right at t = 0
  if (fullVoiceBuffer && audioCtx && audioDest) {
    const src = audioCtx.createBufferSource();
    src.buffer = fullVoiceBuffer;
    const voiceGain = audioCtx.createGain();
    voiceGain.gain.value = 1.0;
    src.connect(voiceGain);
    voiceGain.connect(audioDest);
    src.start();
    activeVoiceSource = src;
  }

  await new Promise<void>((resolve) => {
    const tick = () => {
      if (signal.aborted) {
        if (recorder.state !== 'inactive') recorder.stop();
        resolve();
        return;
      }
      const elapsedSec = (performance.now() - startTime) / 1000;
      const clampedSec = Math.min(actualTotalSec, elapsedSec);

      let slotIdx = timeline.findIndex(
        (slot) => clampedSec >= slot.startSec && clampedSec < slot.endSec
      );
      if (slotIdx < 0) slotIdx = timeline.length - 1;
      const slot = timeline[slotIdx];
      const slotDur = Math.max(0.5, slot.endSec - slot.startSec);
      const sceneProgress = Math.max(0, Math.min(1, (clampedSec - slot.startSec) / slotDur));

      const { ripple } = drawSceneFrame(
        ctx,
        canvas.width,
        canvas.height,
        slot.scene,
        sceneProgress,
        clampedSec / actualTotalSec,
        clampedSec,
        actualTotalSec,
        summary,
        language
      );

      // Subtle UI click chime synchronized to the AI cursor ripple
      if (ripple > 0 && clickPlayedForScene !== slotIdx && audioCtx && audioDest) {
        clickPlayedForScene = slotIdx;
        playClickChime(audioCtx, audioDest);
      }

      onProgress(clampedSec / actualTotalSec, clampedSec);

      if (elapsedSec >= actualTotalSec) {
        if (recorder.state !== 'inactive') recorder.stop();
        resolve();
        return;
      }
      window.setTimeout(tick, 33); // ~30fps
    };
    tick();
  });

  return done;
}

export function triggerDownload(blob: Blob, filename: string): string {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Keep URL alive for 5 minutes so slow downloaders and manual Save links still work
  window.setTimeout(() => URL.revokeObjectURL(url), 300_000);
  return url;
}
