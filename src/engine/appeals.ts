import type { Appeal, ApuTag } from '@/shared/contracts';

/**
 * Registra una apelación «Esto es un error» con ID determinístico.
 */
export function submitAppeal(
  target: ApuTag,
  now: Date,
  reason?: string,
  existingCount = 0,
): Appeal {
  const trimmed = reason?.trim();
  return {
    id: `apl-${now.getTime()}-${existingCount}`,
    target,
    ...(trimmed ? { reason: trimmed } : {}),
    status: 'RECIBIDA',
    createdAt: now.toISOString(),
  };
}
