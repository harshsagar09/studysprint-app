import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

interface SanitizedRecord {
  date: string;
  subject: string;
  topic: string;
  minutes: number;
  confidencePercent: number;
  mode: 'timer' | 'manual';
  mood: string;
}

function sanitizeRecords(raw: unknown, limit: number): SanitizedRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: SanitizedRecord[] = [];
  for (const item of raw.slice(-limit)) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const date = typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : '';
    const subject = typeof r.subject === 'string' ? r.subject.trim().slice(0, 40) : '';
    const minutes = Number(r.minutes);
    const confidence = Number(r.confidence);
    if (!date || !subject || !Number.isFinite(minutes) || minutes <= 0 || minutes > 1440) continue;
    const confPct =
      Number.isFinite(confidence) && confidence >= 1 && confidence <= 5 ? Math.round(confidence * 20) : 0;
    out.push({
      date,
      subject,
      topic: typeof r.topic === 'string' ? r.topic.trim().slice(0, 90) : '',
      minutes: Math.round(minutes),
      confidencePercent: confPct,
      mode: r.mode === 'timer' ? 'timer' : 'manual',
      mood: typeof r.mood === 'string' ? r.mood.trim().slice(0, 20) : 'Focused',
    });
  }
  return out;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractErrorInfo(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const e = err as { status?: unknown; code?: unknown; message?: unknown };
    const statusCandidate = Number(e.status ?? e.code);
    const status =
      Number.isInteger(statusCandidate) && statusCandidate >= 400 && statusCandidate < 600
        ? statusCandidate
        : 502;
    const msg = typeof e.message === 'string' && e.message.trim() ? e.message.trim() : 'AI request failed.';
    return { status, message: msg };
  }
  return { status: 502, message: 'AI request failed.' };
}

app.post('/api/ai/chat', async (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown> | undefined;
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (!question) {
    res.status(400).json({ error: 'Please enter a question.' });
    return;
  }
  if (question.length > 1200) {
    res.status(400).json({ error: 'Question is too long (max 1200 characters).' });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({ error: 'AI service is not configured yet. Please check Settings > Secrets.' });
    return;
  }

  const rawGoal = Number(body?.goal);
  const goal = Number.isFinite(rawGoal) && rawGoal >= 0.5 && rawGoal <= 168 ? rawGoal : 10;
  const records = sanitizeRecords(body?.records, 60);

  const historyLines: string[] = [];
  if (Array.isArray(body?.history)) {
    for (const h of body.history.slice(-8)) {
      if (!h || typeof h !== 'object') continue;
      const msg = h as Record<string, unknown>;
      if ((msg.role === 'user' || msg.role === 'assistant') && typeof msg.text === 'string') {
        historyLines.push(`${msg.role === 'user' ? 'Student' : 'Coach'}: ${msg.text.trim().slice(0, 600)}`);
      }
    }
  }

  const prompt = [
    `Weekly goal: ${goal} hours`,
    `Recorded sessions (${records.length}): ${JSON.stringify(records)}`,
    historyLines.length ? `Recent chat:\n${historyLines.join('\n')}` : '',
    `Student question: ${question}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are StudySprint, a concise, encouraging study coach for students. Answer directly using only the provided study records when referencing their progress. Never invent grades, exam dates, or unrecorded sessions. Keep replies clear, practical, and short (under 180 words unless asked for more).',
      input: prompt,
      store: false,
    });
    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({ error: 'No response text was returned by the AI model.' });
      return;
    }
    res.json({ answer });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/ai/report', async (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown> | undefined;
  const records = sanitizeRecords(body?.records, 100);
  if (records.length === 0) {
    res.status(400).json({ error: 'Log at least one study session first.' });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({ error: 'AI service is not configured yet. Please check Settings > Secrets.' });
    return;
  }

  const rawGoal = Number(body?.goal);
  const goal = Number.isFinite(rawGoal) && rawGoal >= 0.5 && rawGoal <= 168 ? rawGoal : 10;

  const subjectMap = new Map<string, { sessions: number; minutes: number; confSum: number }>();
  for (const r of records) {
    const cur = subjectMap.get(r.subject) ?? { sessions: 0, minutes: 0, confSum: 0 };
    cur.sessions += 1;
    cur.minutes += r.minutes;
    cur.confSum += r.confidencePercent;
    subjectMap.set(r.subject, cur);
  }
  const summary = Array.from(subjectMap.entries()).map(([subject, s]) => ({
    subject,
    sessions: s.sessions,
    minutes: s.minutes,
    averageConfidencePercent: Math.round(s.confSum / s.sessions),
  }));

  const prompt = [
    `Weekly goal hours: ${goal}`,
    `Subject summary: ${JSON.stringify(summary)}`,
    `Recent sessions (${records.length}): ${JSON.stringify(records)}`,
    'Write a crisp, structured study report with: 1) Summary, 2) Strongest & Weakest Subjects (based on recorded average confidence), 3) Patterns, 4) Next-Week Plan (3 short actions + suggested hour split). Use only the supplied data and note if records look limited.',
  ].join('\n\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are an evidence-based student study coach. Be accurate, practical, and concise. Do not invent grades or exam dates.',
      input: prompt,
      store: false,
    });
    const report = interaction.output_text?.trim();
    if (!report) {
      res.status(502).json({ error: 'No report text was returned by the AI model.' });
      return;
    }
    res.json({
      report,
      sessionCount: records.length,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

async function start() {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudySprint running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
