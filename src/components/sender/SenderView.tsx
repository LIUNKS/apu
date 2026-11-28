import {
  Clock,
  Eye,
  OctagonAlert,
  Send,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { DEMO_PRESETS, DEMO_SCENARIOS } from '@/engine/seed';
import type { RiskLevel } from '@/shared/contracts';
import { useDemoStore } from '@/store/useDemoStore';

const RISK_BADGE_MAP: Record<
  RiskLevel,
  { variant: BadgeProps['variant']; label: string; Icon: typeof ShieldCheck }
> = {
  VERDE: { variant: 'green', label: 'VERDE · Sin fricción', Icon: ShieldCheck },
  AMBAR: { variant: 'amber', label: 'ÁMBAR · Verificación', Icon: Clock },
  ROJO: { variant: 'red', label: 'ROJO · Pregunta Llave', Icon: ShieldAlert },
  CRITICO_ATO: {
    variant: 'critical',
    label: 'CRÍTICO ATO · Bloqueado',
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

export function SenderView() {
  const activeScenario = useDemoStore((state) => state.activeScenario);
  const isAccessibleMode = useDemoStore((state) => state.isAccessibleMode);
  const setAccessibleMode = useDemoStore((state) => state.setAccessibleMode);

  const scenario =
    DEMO_SCENARIOS.find((item) => item.id === activeScenario) ??
    DEMO_SCENARIOS[0];
  const riskMeta = RISK_BADGE_MAP[SCENARIO_LEVEL_MAP[scenario.id]];
  const RiskIcon = riskMeta.Icon;

  return (
    <section
      aria-labelledby="sender-heading"
      className="flex flex-col items-center gap-3"
    >
      <div className="flex w-full max-w-[380px] items-center justify-between gap-3 px-1">
        <span
          id="sender-heading"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
        >
          <User className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
          Vista Remitente — Rosa
        </span>

        <label className="flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Eye className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
          <span>Modo Accesible</span>
          <Switch
            checked={isAccessibleMode}
            onCheckedChange={setAccessibleMode}
            aria-label="Activar modo accesible WCAG"
          />
        </label>
      </div>

      <div className="apu-device-surface w-full max-w-[380px] rounded-[var(--radius-device)] border-[8px] border-[#1C2220] bg-[var(--surface-app)] p-5 shadow-[var(--shadow-device)]">
        <div className="flex items-center justify-between gap-2 pb-4">
          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Cuenta remitente
            </p>
            <p className="font-[family-name:var(--font-mono)] text-sm font-semibold text-[var(--text-primary)]">
              @rosa.belo
            </p>
          </div>
          <Badge variant={riskMeta.variant}>
            <RiskIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{riskMeta.label}</span>
          </Badge>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardDescription>Saldo disponible</CardDescription>
              <CardTitle className="tabular-nums text-3xl font-extrabold tracking-tight">
                $ 450.000
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-[var(--text-secondary)]">
                Placeholder de billetera para Rosa. Aquí se integrará el flujo de
                transferencia y resguardo antifraude.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{scenario.label}</CardTitle>
              <CardDescription>
                {scenario.to} · ${scenario.amount}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button type="button" className="w-full rounded-full" disabled>
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Enviar plata (placeholder)</span>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
