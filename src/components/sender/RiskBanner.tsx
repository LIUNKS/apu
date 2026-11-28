import { useEffect, useState } from 'react';
import {
  Clock,
  OctagonAlert,
  PhoneCall,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { RiskAssessment, RiskLevel } from '@/shared/contracts';
import { cn } from '@/lib/utils';
import { useDemoStore } from '@/store/useDemoStore';
import { useRiskSpeech } from './useRiskSpeech';

interface RiskBannerProps {
  assessment: RiskAssessment;
  isAccessibleMode: boolean;
  includeKeyReminder?: boolean;
  showFactors?: boolean;
  showContextCheck?: boolean;
}

const LEVEL_STYLES: Record<
  Exclude<RiskLevel, 'VERDE'>,
  {
    title: string;
    container: string;
    header?: string;
    badge: string;
    Icon: typeof ShieldAlert;
  }
> = {
  AMBAR: {
    title: 'Verificación preventiva',
    container:
      'border-[var(--risk-amber-border)] bg-[var(--risk-amber-tint)] text-[var(--risk-amber-ink)]',
    badge: 'bg-[var(--risk-amber-solid)] text-white',
    Icon: Clock,
  },
  ROJO: {
    title: 'Protección alta · Riesgo elevado',
    container:
      'border-[var(--risk-red-border)] bg-[var(--risk-red-tint)] text-[var(--risk-red-ink)]',
    badge: 'bg-[var(--risk-red-solid)] text-white',
    Icon: ShieldAlert,
  },
  CRITICO_ATO: {
    title: 'Alerta crítica de seguridad',
    container:
      'border-[var(--risk-critical-border)] bg-[var(--risk-critical-tint)] text-[var(--risk-critical-ink)]',
    header: 'bg-[var(--risk-critical-banner)] text-white',
    badge: 'bg-[var(--risk-critical-solid)] text-white',
    Icon: OctagonAlert,
  },
};

const CONTEXT_WARNING =
  'Belo nunca te pide mover tu plata. Cuelga y llama a tu familiar al número de siempre.';

/**
 * Muestra la severidad, explicación en 1 frase, audio accesible y pregunta de contexto
 * usando exclusivamente `assessment.level` para el estilo visual.
 */
export function RiskBanner({
  assessment,
  isAccessibleMode,
  includeKeyReminder = false,
  showFactors = true,
  showContextCheck = false,
}: RiskBannerProps) {
  const [contextAnswer, setContextAnswer] = useState<'yes' | 'no' | null>(null);
  const resetVersion = useDemoStore((s) => s.resetVersion);

  useEffect(() => {
    setContextAnswer(null);
  }, [assessment.requestId]);

  const { supported, isSpeaking, repeat, speakText } = useRiskSpeech({
    enabled: isAccessibleMode,
    level: assessment.level,
    explanation: assessment.explanation,
    speechKey: `${resetVersion}:${assessment.requestId}:${assessment.level}`,
    includeKeyReminder,
  });

  if (assessment.level === 'VERDE') {
    return null;
  }

  const style = LEVEL_STYLES[assessment.level];
  const Icon = style.Icon;
  // Solo se anuncia la Pregunta Llave cuando la política realmente la exige.
  const title =
    assessment.level === 'ROJO' && assessment.initialState === 'EN_RESGUARDO_LLAVE'
      ? 'Protección alta · Pregunta Llave'
      : style.title;
  const topReasons = [
    ...assessment.floors
      .filter((f) => f.level === assessment.level || assessment.level === 'CRITICO_ATO')
      .map((f) => f.reason),
    ...assessment.factors.map((f) => f.label),
  ].slice(0, 3);

  const handleContextYes = () => {
    setContextAnswer('yes');
    if (isAccessibleMode) {
      speakText(CONTEXT_WARNING);
    }
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={cn(
        'overflow-hidden rounded-[var(--radius-alert)] border-2',
        style.container,
      )}
    >
      {style.header ? (
        <div className={cn('flex items-center gap-2 px-4 py-2.5', style.header)}>
          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="font-[family-name:var(--font-display)] text-sm font-bold">
            {title}
          </span>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 px-4 pt-3.5">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold',
                style.badge,
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{assessment.level}</span>
            </span>
            <span className="font-[family-name:var(--font-display)] text-sm font-bold">
              {title}
            </span>
          </div>
        </div>
      )}

      <div className="space-y-2.5 px-4 py-3">
        <p className="text-sm font-medium leading-relaxed">
          {assessment.explanation}
        </p>

        {showFactors && topReasons.length > 0 && (
          <ul className="space-y-1 text-xs font-medium opacity-90">
            {topReasons.map((reason) => (
              <li key={reason} className="flex items-start gap-1.5">
                <span aria-hidden="true">•</span>
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        )}

        {isAccessibleMode && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/25 bg-white/60 px-3 py-2 text-xs font-semibold">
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
                className="h-9 rounded-full border-current/40 bg-white px-3 text-xs font-bold text-current"
              >
                Repetir audio
              </Button>
            )}
          </div>
        )}

        {showContextCheck &&
          (assessment.level === 'AMBAR' || assessment.level === 'ROJO') && (
            <div className="space-y-2 rounded-xl border border-current/25 bg-white/70 p-3 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                ¿Alguien te está pidiendo este envío por teléfono o por chat ahora mismo?
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={contextAnswer === 'yes' ? 'destructive' : 'outline'}
                  onClick={handleContextYes}
                  className="min-h-10 flex-1 rounded-full"
                >
                  Sí
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={contextAnswer === 'no' ? 'default' : 'outline'}
                  onClick={() => setContextAnswer('no')}
                  className="min-h-10 flex-1 rounded-full"
                >
                  No
                </Button>
              </div>
              {contextAnswer === 'yes' && (
                <div className="flex items-start gap-2 rounded-lg border border-[var(--risk-red-border)] bg-[var(--risk-red-tint)] p-2.5 text-xs font-semibold text-[var(--risk-red-ink)]">
                  <PhoneCall className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{CONTEXT_WARNING}</span>
                </div>
              )}
            </div>
          )}
      </div>
    </div>
  );
}
