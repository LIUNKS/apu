import type { RiskLevel } from './contracts';

const MAX_EXPLANATION_LENGTH = 160;

function joinReasons(factorLabels: string[]): string {
  const top = factorLabels
    .map((label) => label.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((label) => label.charAt(0).toLowerCase() + label.slice(1));

  if (top.length === 0) return '';
  if (top.length === 1) return top[0];
  if (top.length === 2) return `${top[0]} y ${top[1]}`;
  return `${top[0]}, ${top[1]} y ${top[2]}`;
}

function clampSentence(text: string): string {
  if (text.length <= MAX_EXPLANATION_LENGTH) return text;
  return `${text.slice(0, MAX_EXPLANATION_LENGTH - 1).trimEnd()}…`;
}

/**
 * Genera al instante una explicación determinística en 1 frase (≤ 160 caracteres)
 * según el nivel de riesgo y las etiquetas principales.
 */
export function buildExplanationTemplate(
  level: RiskLevel,
  factorLabels: string[],
): string {
  if (level === 'VERDE') {
    return 'Envío habitual verificado sin señales de riesgo.';
  }

  const reasons = joinReasons(factorLabels);

  if (level === 'AMBAR') {
    const base = reasons
      ? `Retuvimos este envío 10 min por seguridad: ${reasons}.`
      : 'Retuvimos este envío 10 min para que verifiques antes de acreditar.';
    return clampSentence(base);
  }

  if (level === 'ROJO') {
    const base = reasons
      ? `Detuvimos este envío por tu seguridad (${reasons}). Verifica antes de acreditar.`
      : 'Detuvimos este envío por tu seguridad. Verifica que sea tu familiar.';
    return clampSentence(base);
  }

  const atoBase = reasons
    ? `Operación retenida por seguridad (${reasons}). Tu saldo sigue protegido.`
    : 'Operación retenida por seguridad. Tu saldo sigue protegido.';
  return clampSentence(atoBase);
}
