import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(req: VercelRequest, res: VercelResponse): void {
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  res.status(200).json({
    status: 'ok',
    implemented: false,
    service: 'apu-ai-guard',
    message: 'Placeholder endpoint — Groq integration pending',
  });
}
