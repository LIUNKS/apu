import { Bot, Gauge, Scale, ShieldOff } from 'lucide-react';
import { APU_DISABLED_POLICY } from '@/store/useDemoStore';
import type { RiskAssessment } from '@/shared/contracts';
import { EmptyNote, MonitorSection, Mono } from './MonitorSection';
import { LEVEL_STYLE } from './monitorUtils';

export function ScoreSection({ assessment }: { assessment: RiskAssessment | null }) {
  return (
    <MonitorSection
      id="apu-monitor-score"
      title="Score auditable"
      icon={Gauge}
      aside={assessment && <Mono className="text-[11px] text-[var(--engine-text-muted)]">{assessment.policyVersion}</Mono>}
    >
      {!assessment ? (
        <EmptyNote>Haz un envío para ver cómo decidió el motor.</EmptyNote>
      ) : (
        <ScoreBody assessment={assessment} />
      )}
    </MonitorSection>
  );
}

function ScoreBody({ assessment }: { assessment: RiskAssessment }) {
  if (assessment.policyVersion === APU_DISABLED_POLICY) {
    return (
      <div className="flex items-start gap-2.5 rounded-lg border border-[var(--risk-amber-solid)] bg-[var(--engine-bg)] p-3 text-sm">
        <ShieldOff className="mt-0.5 h-4 w-4 shrink-0 text-[var(--risk-amber-solid)]" aria-hidden="true" />
        <p>
          APU estaba desactivado durante este envío: no se evaluó score, política ni reputación.
        </p>
      </div>
    );
  }

  const style = LEVEL_STYLE[assessment.level];
  const LevelIcon = style.icon;
  const score = Math.max(0, Math.min(100, assessment.score));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="leading-none">
          <Mono className="text-4xl font-semibold">{score}</Mono>
          <span className="ml-1 text-xs text-[var(--engine-text-muted)]">/ 100</span>
        </div>
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
          style={{ background: style.solid, color: style.onSolid }}
        >
          <LevelIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {style.label}
        </span>
      </div>

      {/* Barra con los cortes de la política: <30 verde · 30–59 ámbar · ≥60 rojo */}
      <div aria-hidden="true">
        <div className="relative h-2 overflow-hidden rounded-full bg-[var(--engine-border)]">
          <div
            className="h-full rounded-full transition-[width] duration-500"
            style={{ width: `${score}%`, background: style.solid }}
          />
          <span className="absolute inset-y-0 left-[30%] w-px bg-[var(--engine-bg)]" />
          <span className="absolute inset-y-0 left-[60%] w-px bg-[var(--engine-bg)]" />
        </div>
        <div className="relative mt-1 h-3 text-[10px] text-[var(--engine-text-muted)]">
          <Mono className="absolute left-[30%] -translate-x-1/2">30</Mono>
          <Mono className="absolute left-[60%] -translate-x-1/2">60</Mono>
        </div>
      </div>

      {assessment.factors.length > 0 ? (
        <ul className="space-y-1.5" aria-label="Factores del score">
          {assessment.factors.map((f) => (
            <li key={f.code} className="flex items-baseline justify-between gap-3 text-sm">
              <span>{f.label}</span>
              <Mono className="text-[var(--engine-accent)]">+{f.points}</Mono>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyNote>Sin factores de riesgo: envío habitual.</EmptyNote>
      )}

      {assessment.floors.length > 0 && (
        <ul className="space-y-1.5" aria-label="Pisos de la política">
          {assessment.floors.map((floor) => (
            <li
              key={`${floor.level}-${floor.reason}`}
              className="flex items-start gap-2 rounded-lg border border-[var(--engine-border)] px-3 py-2 text-xs"
            >
              <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--engine-accent)]" aria-hidden="true" />
              <span>
                {floor.reason} → mínimo <strong>{LEVEL_STYLE[floor.level].label}</strong>
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-2 rounded-lg bg-[var(--engine-bg)] p-3">
        <p className="text-sm">{assessment.explanation}</p>
        <p className="flex items-center gap-1.5 text-[11px] text-[var(--engine-text-muted)]">
          <Bot className="h-3.5 w-3.5" aria-hidden="true" />
          Explicación: <Mono>{assessment.explanationSource === 'groq' ? 'groq' : 'plantilla'}</Mono>
        </p>
      </div>

      <p className="rounded-lg border border-dashed border-[var(--engine-border)] px-3 py-2 text-center text-[11px] text-[var(--engine-text-muted)]">
        Decidió: política determinística. IA: solo explicación y similitud.
      </p>
    </div>
  );
}
