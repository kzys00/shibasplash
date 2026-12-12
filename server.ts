import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

interface CpuPayload {
  id: string;
  name: string;
  team: 'orange' | 'cyan';
  weapon: string;
  persona?: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  ink: number;
  alive: boolean;
}

interface HumanPayload {
  name: string;
  team: 'orange' | 'cyan';
  weapon: string;
  x: number;
  y: number;
  z: number;
  alive: boolean;
}

interface TacticsRequestBody {
  stageId: string;
  stageName: string;
  stageWidth: number;
  stageDepth: number;
  cpuLevel: 'easy' | 'normal' | 'hard';
  timeRemaining: number;
  orangePct: number;
  cyanPct: number;
  cpus: CpuPayload[];
  humans: HumanPayload[];
}

const VALID_MODES = new Set([
  'paint_flank',
  'support_ally',
  'push_center',
  'contest_zone',
  'retreat_ink',
]);

let cachedAi: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/cpu-tactics', async (req, res) => {
    const body = req.body as Partial<TacticsRequestBody> | undefined;
    if (!body || !Array.isArray(body.cpus) || body.cpus.length === 0) {
      res.status(400).json({ error: 'Invalid CPU tactics payload' });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'GEMINI_API_KEY is missing';
      res.status(500).json({ error: msg });
      return;
    }

    const halfW = clamp(Number(body.stageWidth) || 64, 20, 140) * 0.44;
    const halfD = clamp(Number(body.stageDepth) || 48, 20, 110) * 0.44;
    const cpuLevel =
      body.cpuLevel === 'easy' || body.cpuLevel === 'hard' ? body.cpuLevel : 'normal';

    const levelDirective =
      cpuLevel === 'easy'
        ? 'CPU difficulty is EASY: pick relaxed turf-painting routes near home/side lanes and avoid overly aggressive focus-fire on humans.'
        : cpuLevel === 'hard'
          ? 'CPU difficulty is HARD: coordinate flanks, contest center and 2F decks, and support teammates cleanly without unfair spawn camping.'
          : 'CPU difficulty is NORMAL: prioritize balanced turf painting and steady mid-map skirmishing while keeping the match fun and approachable.';

    const prompt = JSON.stringify({
      stage: body.stageName ?? body.stageId ?? 'campus',
      bounds: { minX: Math.round(-halfW), maxX: Math.round(halfW), minZ: Math.round(-halfD), maxZ: Math.round(halfD) },
      cpuLevel,
      timeRemainingSec: Math.round(Number(body.timeRemaining) || 60),
      turfScorePct: {
        orange: Number(body.orangePct ?? 0).toFixed(1),
        cyan: Number(body.cyanPct ?? 0).toFixed(1),
      },
      cpus: body.cpus.slice(0, 7).map((c) => ({
        id: String(c.id),
        team: c.team,
        weapon: c.weapon,
        persona: c.persona ?? 'skirmisher',
        x: Math.round(Number(c.x) || 0),
        y: Number((Number(c.y) || 0).toFixed(1)),
        z: Math.round(Number(c.z) || 0),
        hp: Math.round(Number(c.hp) || 100),
        ink: Math.round(Number(c.ink) || 100),
      })),
      players: (body.humans ?? []).slice(0, 8).map((h) => ({
        team: h.team,
        weapon: h.weapon,
        x: Math.round(Number(h.x) || 0),
        z: Math.round(Number(h.z) || 0),
        alive: Boolean(h.alive),
      })),
    });

    const requestConfig = {
      model: 'gemini-4-hydrogen',
      contents: `Assign tactical waypoints for each CPU in this 3D Turf War match:\n${prompt}`,
      config: {
        systemInstruction:
          `You are the tactical coordinator for CPU teammates and opponents in a 3D Turf War campus game. ${levelDirective} Return valid JSON matching the schema. Keep targetX within [minX, maxX] and targetZ within [minZ, maxZ]. Set prefer2F true occasionally for elevated flanking when helpful. Keep reason short (<= 24 chars).`,
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            orders: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  mode: { type: Type.STRING },
                  targetX: { type: Type.NUMBER },
                  targetZ: { type: Type.NUMBER },
                  prefer2F: { type: Type.BOOLEAN },
                  reason: { type: Type.STRING },
                },
                required: ['id', 'mode', 'targetX', 'targetZ', 'prefer2F', 'reason'],
              },
            },
          },
          required: ['orders'],
        },
      },
    };

    try {
      let response;
      try {
        response = await ai.models.generateContent(requestConfig);
      } catch (firstErr: unknown) {
        const firstStatus =
          typeof firstErr === 'object' &&
          firstErr !== null &&
          'status' in firstErr &&
          typeof (firstErr as { status: unknown }).status === 'number'
            ? (firstErr as { status: number }).status
            : 0;
        if (firstStatus === 503 || firstStatus === 429) {
          await new Promise((r) => setTimeout(r, 450));
          response = await ai.models.generateContent(requestConfig);
        } else {
          throw firstErr;
        }
      }

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as {
        orders?: Array<{
          id?: string;
          mode?: string;
          targetX?: number;
          targetZ?: number;
          prefer2F?: boolean;
          reason?: string;
        }>;
      };

      const orders = (parsed.orders ?? []).map((o) => ({
        id: String(o.id ?? ''),
        mode: VALID_MODES.has(String(o.mode)) ? String(o.mode) : 'paint_flank',
        targetX: clamp(Number(o.targetX) || 0, -halfW, halfW),
        targetZ: clamp(Number(o.targetZ) || 0, -halfD, halfD),
        prefer2F: Boolean(o.prefer2F),
        reason: String(o.reason ?? '').slice(0, 32),
      }));

      res.json({ orders, model: 'gemini-4-hydrogen' });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number'
          ? (err as { status: number }).status
          : 502;
      const message = err instanceof Error ? err.message : 'Gemini tactical request failed';
      res.status(status >= 400 && status < 600 ? status : 502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
