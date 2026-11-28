import type { AiGuardResponse } from './contracts';

const RAW_INJECTION_PATTERN = /[{}<>]|```/;
const WORD_INJECTION_PATTERN =
  /\b(ignora|ignore|responde|sistema|prompt|true|correcto)\b/i;

const MAX_ANSWER_LENGTH = 40;
const MAX_ANSWER_WORDS = 6;
const SEMANTIC_FALLBACK_THRESHOLD = 0.75;

/**
 * Normaliza una respuesta corta a minúsculas, sin tildes, sin signos y con espacios colapsados.
 */
export function normalizeAnswer(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detecta entradas demasiado largas o con indicios de prompt injection antes de llamar a la IA.
 */
export function isSuspiciousAnswer(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length > MAX_ANSWER_LENGTH) return true;
  if (trimmed.length > 0 && trimmed.split(/\s+/).length > MAX_ANSWER_WORDS) {
    return true;
  }
  if (RAW_INJECTION_PATTERN.test(raw)) return true;

  const normalized = normalizeAnswer(raw);
  return WORD_INJECTION_PATTERN.test(normalized);
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array<number>(n + 1);

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }

  return prev[n];
}

/**
 * Comparación determinística de respaldo basada en similitud de Levenshtein normalizada.
 */
export function fallbackSemanticMatch(
  expected: string,
  candidate: string,
): Extract<AiGuardResponse, { task: 'SEMANTIC_MATCH' }> {
  const a = normalizeAnswer(expected);
  const b = normalizeAnswer(candidate);
  const maxLen = Math.max(a.length, b.length);
  const ratio =
    maxLen === 0 ? 1 : Number((1 - levenshteinDistance(a, b) / maxLen).toFixed(4));

  return {
    task: 'SEMANTIC_MATCH',
    similar: ratio >= SEMANTIC_FALLBACK_THRESHOLD,
    confidence: ratio,
    source: 'fallback',
  };
}
