import { LockKeyhole, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { RiskAssessment } from '@/shared/contracts';
import { useRiskSpeech } from './useRiskSpeech';

interface AtoLockCardProps {
  assessment: RiskAssessment;
  isAccessibleMode: boolean;
  /** Cuenta regresiva ya formateada (p. ej. «29:41 restantes»). */
  remainingLabel: string;
}

const CHIP_LABELS: Record<string, string[]> = {
  'Dispositivo no reconocido y monto > 90% del saldo': [
    'Celular nuevo',
    '> 90% del saldo',
  ],
  'Dispositivo no reconocido': ['Celular nuevo'],
  'Monto superior al 90% del saldo disponible': ['> 90% del saldo'],
  'Monto mucho mayor a tu promedio': ['Monto inusual'],
  'Cuenta destino creada esta semana': ['Cuenta destino reciente'],
  'Cuenta destino creada hace menos de un día': ['Cuenta destino nueva (< 24 h)'],
};

function toShortChips(assessment: RiskAssessment): string[] {
  const raw = [
    ...assessment.floors.map((f) => f.reason),
    ...assessment.factors.map((f) => f.label),
  ];
  const expanded = raw.flatMap((reason) => CHIP_LABELS[reason] ?? [reason]);
  return expanded
    .filter((chip, i, all) => all.indexOf(chip) === i)
    .slice(0, 3);
}

/**
 * Tarjeta única y serena para la sesión comprometida en `ENFRIAMIENTO_ATO`
 * (spec 11). Sin botones de acción: el atacante no puede liberar ni confirmar.
 * Spec 12: solo se aprueba desde el celular habitual (TrustCircleAlertCard).
 * El único control posible es «Repetir audio» en Modo Accesible.
 */
export function AtoLockCard({
  assessment,
  isAccessibleMode,
  remainingLabel,
}: AtoLockCardProps) {
  const { supported, isSpeaking, repeat } = useRiskSpeech({
    enabled: isAccessibleMode,
    level: assessment.level,
    explanation: assessment.explanation,
    speechKey: `${assessment.requestId}:${assessment.level}`,
  });

  const reasons = toShortChips(assessment);

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]"
    >
      <div className="flex items-center justify-between gap-3 bg-[#1C2220] px-4 py-2.5 text-white">
        <span className="inline-flex items-center gap-2 font-[family-name:var(--font-display)] text-sm font-bold">
          <LockKeyhole className="h-4 w-4 shrink-0" aria-hidden="true" />
          Esperando tu aprobación
        </span>
        <span className="text-xs font-medium tabular-nums text-white/85">
          {remainingLabel}
        </span>
      </div>

      <div className="space-y-3 px-4 py-3.5">
        <p className="text-sm font-medium leading-relaxed text-[var(--text-primary)]">
          Confirma este envío desde tu celular habitual. Si no fuiste tú, se
          cancela solo en 30 min.
        </p>

        {reasons.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Motivos de la pausa">
            {reasons.map((reason) => (
              <li
                key={reason}
                className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]"
              >
                {reason}
              </li>
            ))}
          </ul>
        )}

        {isAccessibleMode && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {supported
                  ? isSpeaking
                    ? 'Leyendo alerta en voz alta…'
                    : 'Alerta hablada lista'
                  : 'Alerta visual activa (audio no disponible)'}
              </span>
            </span>
            {supported && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={repeat}
                className="h-9 rounded-full px-3 text-xs font-bold"
              >
                Repetir audio
              </Button>
            )}
          </div>
        )}

        <p className="text-xs font-medium text-[var(--text-secondary)]">
          Esta sesión no puede confirmar ni liberar fondos.
        </p>
      </div>
    </div>
  );
}
