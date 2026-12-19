import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);

// Dedicated v1beta audio client for Gemini 3.8 TTS
const audioAi = hasGeminiKey
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Small in-memory cache so re-exporting the same script makes 0 extra API calls
const ttsCache = new Map<string, { mimeType: string; data: string }>();
const MAX_CACHE_ENTRIES = 12;

function getCacheKey(language: string, text: string): string {
  return crypto.createHash('sha256').update(`${language}:${text}`).digest('hex');
}

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { statusCode?: number; status?: number; message?: string; name?: string };
  return (
    e.statusCode === 429 ||
    e.status === 429 ||
    e.name === 'RateLimitError' ||
    (typeof e.message === 'string' &&
      (e.message.includes('429') || e.message.toLowerCase().includes('rate limit')))
  );
}

app.post('/api/tts', async (req: Request, res: Response) => {
  if (!audioAi) {
    res.status(503).json({
      error: 'Voiceover service is not configured on this server.',
    });
    return;
  }

  const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const language = req.body?.language === 'hi' ? 'hi' : 'en';

  if (!rawText) {
    res.status(400).json({ error: 'Text is required for voiceover generation.' });
    return;
  }
  if (rawText.length > 6000) {
    res.status(400).json({ error: 'Text is too long for a single voiceover track.' });
    return;
  }

  const cacheKey = getCacheKey(language, rawText);
  const cached = ttsCache.get(cacheKey);
  if (cached) {
    res.json({ ...cached, cached: true });
    return;
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: rawText,
          annotations: [
            {
              type: 'speech_metadata',
              style:
                language === 'hi'
                  ? 'Clear, friendly Indian student demo presenter speaking natural Hinglish'
                  : 'Clear, friendly, upbeat product demo narrator',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: language === 'hi' ? 'hi-IN' : 'en-IN',
            voice: 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'No audio data returned by voiceover model.' });
      return;
    }

    const payload = {
      mimeType: audio.mime_type || 'audio/wav',
      data: audio.data,
    };

    if (ttsCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, payload);

    res.json({ ...payload, cached: false });
  } catch (err) {
    if (isRateLimitError(err)) {
      res.status(429).json({
        error: 'Voiceover rate limit reached. Please try again in a moment.',
        code: 'rate_limited',
      });
      return;
    }
    const message =
      err instanceof Error ? err.message : 'Failed to generate voiceover audio.';
    console.warn('TTS request failed:', message);
    res.status(502).json({ error: message });
  }
});

// Convert recorded WebM/video blob to universal H.264 + AAC MP4 using ffmpeg
app.post(
  '/api/convert-mp4',
  express.raw({
    type: ['video/webm', 'video/mp4', 'application/octet-stream'],
    limit: '150mb',
  }),
  async (req: Request, res: Response) => {
    const body = req.body;
    if (!Buffer.isBuffer(body) || body.length < 1024) {
      res.status(400).json({ error: 'Valid video data is required for MP4 conversion.' });
      return;
    }

    const jobId = crypto.randomUUID();
    const inputPath = path.join(os.tmpdir(), `mw-in-${jobId}.webm`);
    const outputPath = path.join(os.tmpdir(), `mw-out-${jobId}.mp4`);

    try {
      await fs.promises.writeFile(inputPath, body);

      // Re-encode to H.264 (yuv420p) + AAC for universal playback on Google Drive, phones & laptops
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-i',
          inputPath,
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '23',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-movflags',
          '+faststart',
          outputPath,
        ],
        { timeout: 120_000, maxBuffer: 10 * 1024 * 1024 }
      );

      const mp4Buffer = await fs.promises.readFile(outputPath);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Disposition', 'attachment; filename="moneywise-demo.mp4"');
      res.setHeader('Content-Length', String(mp4Buffer.length));
      res.send(mp4Buffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'MP4 conversion failed.';
      console.warn('MP4 conversion failed:', msg);
      res.status(500).json({ error: 'Could not convert video to MP4 on this server.' });
    } finally {
      await fs.promises.unlink(inputPath).catch(() => {});
      await fs.promises.unlink(outputPath).catch(() => {});
    }
  }
);

// Download standalone README.md file
app.get('/api/download/readme', (_req: Request, res: Response) => {
  const readmePath = path.resolve(__dirname, 'README.md');
  if (!fs.existsSync(readmePath)) {
    res.status(404).json({ error: 'README.md not found.' });
    return;
  }
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="README.md"');
  res.sendFile(readmePath);
});

// Download entire project source code in ONE clean folder (MoneyWise/) inside a ZIP
app.get('/api/download/source-zip', async (_req: Request, res: Response) => {
  const jobId = crypto.randomUUID();
  const zipPath = path.join(os.tmpdir(), `moneywise-source-${jobId}.zip`);
  const projectRoot = path.resolve(__dirname);

  const pythonScript = `
import os, sys, zipfile
root = sys.argv[1]
out = sys.argv[2]
exclude_dirs = {'node_modules', 'dist', '.git', '.aistudio', '__pycache__'}
exclude_prefixes = ('.env', )
exclude_exact = {'.env', '.env.local', '.env.production', '.env.development'}
exclude_exts = ('.zip', '.mp4', '.webm')

with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zf:
    for dirpath, dirnames, filenames in os.walk(root):
        rel_dir = os.path.relpath(dirpath, root)
        # Filter excluded directories in-place
        dirnames[:] = [
            d for d in dirnames
            if d not in exclude_dirs
            and not (rel_dir == os.path.join('public', 'assets') and d == 'aistudio')
        ]
        for fname in filenames:
            if fname in exclude_exact:
                continue
            if fname.startswith('.env') and fname != '.env.example':
                continue
            if fname.lower().endswith(exclude_exts):
                continue
            full_path = os.path.join(dirpath, fname)
            rel_path = os.path.relpath(full_path, root)
            arcname = os.path.join('MoneyWise', rel_path)
            zf.write(full_path, arcname)
`;

  try {
    await execFileAsync('python3', ['-c', pythonScript, projectRoot, zipPath], {
      timeout: 30_000,
    });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="MoneyWise-source-code.zip"');
    res.sendFile(zipPath, () => {
      fs.promises.unlink(zipPath).catch(() => {});
    });
  } catch (err) {
    await fs.promises.unlink(zipPath).catch(() => {});
    const msg = err instanceof Error ? err.message : 'Source ZIP creation failed.';
    console.warn('Source ZIP error:', msg);
    res.status(500).json({ error: 'Could not package source code archive.' });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`MoneyWise server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
