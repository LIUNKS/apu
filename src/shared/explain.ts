import type { RiskLevel } from './contracts';

const MAX_EXPLANATION_LENGTH = 160;

function formatReasonList(reasons: string[]): string {
  if (reasons.length === 0) return '';
  if (reasons.length === 1) return reasons[0];
  if (reasons.length === 2) return `${reasons[0]} y ${reasons[1]}`;
  return `${reasons[0]}, ${reasons[1]} y ${reasons[2]}`;
}

function clampSentenceAtWord(text: string): string {
  if (text.length <= MAX_EXPLANATION_LENGTH) return text;
  const slice = text.slice(0, MAX_EXPLANATION_LENGTH - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut =
    lastSpace > MAX_EXPLANATION_LENGTH * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()}…`;
}

function formatWithLevel(
  level: Exclude<RiskLevel, 'VERDE'>,
  reasonsText: string,
): string {
  if (level === 'AMBAR') {
    return reasonsText
      ? `Retuvimos este envío 10 min por seguridad: ${reasonsText}.`
      : 'Retuvimos este envío 10 min para que verifiques antes de acreditar.';
  }
  if (level === 'ROJO') {
    return reasonsText
      ? `Detuvimos este envío por tu seguridad (${reasonsText}). Verifica antes de acreditar.`
      : 'Detuvimos este envío por tu seguridad. Verifica que sea tu familiar.';
  }
  return reasonsText
    ? `Operación retenida por seguridad (${reasonsText}). Tu saldo sigue protegido.`
    : 'Operación retenida por seguridad. Tu saldo sigue protegido.';
}

/**
 * Genera al instante una explicación determinística en 1 frase (≤ 160 caracteres)
 * según el nivel de riesgo y las etiquetas principales, reduciendo motivos antes
 * de recortar para no truncar palabras finales.
 */
export function buildExplanationTemplate(
  level: RiskLevel,
  factorLabels: string[],
): string {
  if (level === 'VERDE') {
    return 'Envío habitual verificado sin señales de riesgo.';
  }

  const top = factorLabels
    .map((label) => label.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((label) => label.charAt(0).toLowerCase() + label.slice(1));

  for (let count = top.length; count >= 1; count--) {
    const candidate = formatWithLevel(level, formatReasonList(top.slice(0, count)));
    if (candidate.length <= MAX_EXPLANATION_LENGTH) {
      return candidate;
    }
  }

  return clampSentenceAtWord(
    formatWithLevel(level, formatReasonList(top.slice(0, 1))),
  );
}
