import {
  Clock,
  OctagonAlert,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { DEMO_PRESETS, DEMO_SCENARIOS } from '@/engine/seed';
import type { RiskLevel } from '@/shared/contracts';
import { useDemoStore } from '@/store/useDemoStore';

const RECEIVER_STATE_MAP: Record<
  RiskLevel,
  { variant: BadgeProps['variant']; label: string; Icon: typeof ShieldCheck }
> = {
  VERDE: {
    variant: 'green',
    label: 'Acreditación instantánea',
    Icon: ShieldCheck,
  },
  AMBAR: {
    variant: 'amber',
    label: 'En verificación',
    Icon: Clock,
  },
  ROJO: {
    variant: 'red',
    label: 'Requiere Pregunta Llave',
    Icon: ShieldAlert,
  },
  CRITICO_ATO: {
    variant: 'critical',
    label: 'Operación detenida',
    Icon: OctagonAlert,
  },
};

const SCENARIO_LEVEL_MAP: Record<keyof typeof DEMO_PRESETS, RiskLevel> = {
  'e1-remesa': 'VERDE',
  'e2-suplantacion': 'ROJO',
  'e3a-familiar': 'ROJO',
  'e3b-freelancer': 'AMBAR',
  'e4-ato': 'CRITICO_ATO',
};

export function ReceiverView() {
  const activeScenario = useDemoStore((state) => state.activeScenario);
  const scenario =
    DEMO_SCENARIOS.find((item) => item.id === activeScenario) ??
    DEMO_SCENARIOS[0];
  const receiverMeta = RECEIVER_STATE_MAP[SCENARIO_LEVEL_MAP[scenario.id]];
  const StatusIcon = receiverMeta.Icon;

  return (
    <section
      aria-labelledby="receiver-heading"
      className="flex flex-col items-center gap-3"
    >
      <div className="flex w-full max-w-[380px] items-center justify-between gap-3 px-1">
        <span
          id="receiver-heading"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
        >
          <Smartphone
            className="h-3.5 w-3.5 text-[var(--brand-secondary)]"
            aria-hidden="true"
          />
          Vista Destinatario
        </span>
      </div>

      <div className="apu-device-surface w-full max-w-[380px] rounded-[var(--radius-device)] border-[8px] border-[#1C2220] bg-[var(--surface-app)] p-5 shadow-[var(--shadow-device)]">
        <div className="flex items-center justify-between gap-2 pb-4">
          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Cuenta destinataria
            </p>
            <p className="font-[family-name:var(--font-mono)] text-sm font-semibold text-[var(--text-primary)]">
              @destinatario.demo
            </p>
          </div>
          <Badge variant={receiverMeta.variant}>
            <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{receiverMeta.label}</span>
          </Badge>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardDescription>Saldo recibido</CardDescription>
              <CardTitle className="tabular-nums text-3xl font-extrabold tracking-tight">
                $ 0
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-[var(--text-secondary)]">
                Placeholder de recepción sincronizada. Aquí se mostrará el estado
                de acreditación o el desafío de Pregunta Llave.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Estado sincronizado</CardTitle>
              <CardDescription>{scenario.label}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-[var(--radius-alert)] border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-4 text-sm text-[var(--text-secondary)]">
                Esperando transferencia desde <span className="font-[family-name:var(--font-mono)] text-[var(--text-primary)]">@rosa.belo</span>.
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
