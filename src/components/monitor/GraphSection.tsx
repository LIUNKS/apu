import { memo, useEffect, useMemo, useState } from 'react';
import {
  Background,
  Handle,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Network, Smartphone } from 'lucide-react';
import type { Belotag, ReportResult, World } from '@/shared/contracts';
import { MonitorSection } from './MonitorSection';

const ROW_HEIGHT = 58;
const BLOCK_GAP = 18;
const ACCOUNT_X = 0;
const DEVICE_X = 250;
/** Primero se enciende la cuenta reportada; las hermanas, este tiempo después. */
const CONTAGION_DELAY_MS = 350;
const PULSE_MS = 1600;

type AccountData = { belotag: string; country?: string; flagged: boolean; pulsing: boolean; focus: boolean };
type DeviceData = { deviceId: string; shared: boolean };
type AccountNode = Node<AccountData, 'account'>;
type DeviceNode = Node<DeviceData, 'device'>;

const hiddenHandle = { opacity: 0, width: 1, height: 1, border: 0, minWidth: 0, minHeight: 0 };

const AccountNodeView = memo(function AccountNodeView({ data }: NodeProps<AccountNode>) {
  return (
    <div
      className="relative w-[190px] rounded-lg border px-2.5 py-1.5 text-[11px] transition-colors duration-300"
      style={{
        background: data.flagged ? 'rgba(220, 38, 38, 0.18)' : 'var(--engine-surface)',
        borderColor: data.flagged ? 'var(--risk-red-solid)' : data.focus ? 'var(--engine-accent)' : 'var(--engine-border)',
        color: 'var(--engine-text)',
      }}
    >
      {data.pulsing && (
        <span
          className="pointer-events-none absolute inset-0 animate-ping rounded-lg border-2 border-[var(--risk-red-solid)]"
          aria-hidden="true"
        />
      )}
      <div className="truncate font-[family-name:var(--font-mono)] font-semibold">{data.belotag}</div>
      <div className="flex items-center justify-between text-[10px] text-[var(--engine-text-muted)]">
        <span>{data.country ?? '—'}</span>
        {data.flagged && <span className="font-bold text-[#fca5a5]">MARCADA</span>}
      </div>
      <Handle type="source" position={Position.Right} style={hiddenHandle} isConnectable={false} />
    </div>
  );
});

const DeviceNodeView = memo(function DeviceNodeView({ data }: NodeProps<DeviceNode>) {
  return (
    <div
      className="flex w-[150px] items-center gap-1.5 rounded-full border px-2.5 py-1 font-[family-name:var(--font-mono)] text-[10px]"
      style={{
        background: 'var(--engine-bg)',
        borderColor: data.shared ? 'var(--risk-amber-solid)' : 'var(--engine-border)',
        color: 'var(--engine-text-muted)',
      }}
    >
      <Handle type="target" position={Position.Left} style={hiddenHandle} isConnectable={false} />
      <Smartphone className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span className="truncate">{data.deviceId}</span>
    </div>
  );
});

const nodeTypes = { account: AccountNodeView, device: DeviceNodeView };

/** Enciende el anillo de la cuenta reportada y luego el de sus hermanas. */
function useContagionPulse(result: ReportResult | null): Set<Belotag> {
  const [pulsing, setPulsing] = useState<Set<Belotag>>(new Set());

  useEffect(() => {
    if (!result || result.flagged.length === 0) return;
    const origin = result.report.target;
    const siblings = result.flagged.filter((b) => b !== origin);
    const timers: ReturnType<typeof setTimeout>[] = [];

    if (result.flagged.includes(origin)) setPulsing(new Set([origin]));
    timers.push(setTimeout(() => setPulsing(new Set(result.flagged)), siblings.length ? CONTAGION_DELAY_MS : 0));
    timers.push(setTimeout(() => setPulsing(new Set()), CONTAGION_DELAY_MS + PULSE_MS));
    return () => timers.forEach(clearTimeout);
  }, [result]);

  return pulsing;
}

function buildLayout(world: World, pulsing: Set<Belotag>, focus: Belotag | null) {
  const { nodes: graphNodes, edges: graphEdges } = world.graph;
  const accountIds = graphNodes.filter((n) => n.type === 'ACCOUNT').map((n) => n.id);
  const deviceIds = graphNodes.filter((n) => n.type === 'DEVICE').map((n) => n.id);
  const accountsByDevice = new Map<string, string[]>(deviceIds.map((d) => [d, []]));
  const placed = new Set<string>();

  // Cada cuenta se agrupa con el primer dispositivo que usó: así las cuentas hermanas quedan juntas.
  for (const e of graphEdges) {
    if (placed.has(e.from)) continue;
    accountsByDevice.get(e.to)?.push(e.from);
    placed.add(e.from);
  }
  const orphans = accountIds.filter((a) => !placed.has(a));

  const nodes: (AccountNode | DeviceNode)[] = [];
  const byId = new Map(graphNodes.map((n) => [n.id, n]));
  let y = 0;

  const pushAccount = (id: string, rowY: number) => {
    const g = byId.get(id);
    nodes.push({
      id,
      type: 'account',
      position: { x: ACCOUNT_X, y: rowY },
      data: { belotag: id, country: g?.country, flagged: !!g?.flagged, pulsing: pulsing.has(id as Belotag), focus: id === focus },
    });
  };

  for (const [deviceId, accounts] of accountsByDevice) {
    const rows = Math.max(1, accounts.length);
    accounts.forEach((a, i) => pushAccount(a, y + i * ROW_HEIGHT));
    nodes.push({
      id: deviceId,
      type: 'device',
      position: { x: DEVICE_X, y: y + ((rows - 1) * ROW_HEIGHT) / 2 + 8 },
      data: { deviceId, shared: graphEdges.filter((e) => e.to === deviceId).length > 1 },
    });
    y += rows * ROW_HEIGHT + BLOCK_GAP;
  }
  orphans.forEach((a) => {
    pushAccount(a, y);
    y += ROW_HEIGHT;
  });

  const flagged = new Set(graphNodes.filter((n) => n.flagged).map((n) => n.id));
  const edges: Edge[] = graphEdges.map((e) => {
    const hot = flagged.has(e.from);
    return {
      id: `${e.from}->${e.to}`,
      source: e.from,
      target: e.to,
      animated: hot,
      style: { stroke: hot ? 'var(--risk-red-solid)' : '#3a4744', strokeWidth: hot ? 2 : 1.25 },
    };
  });

  return { nodes, edges };
}

interface GraphSectionProps {
  world: World;
  lastReportResult: ReportResult | null;
  focus: Belotag | null;
}

export function GraphSection({ world, lastReportResult, focus }: GraphSectionProps) {
  const pulsing = useContagionPulse(lastReportResult);
  const { nodes, edges } = useMemo(() => buildLayout(world, pulsing, focus), [world, pulsing, focus]);
  const flaggedCount = world.graph.nodes.filter((n) => n.type === 'ACCOUNT' && n.flagged).length;

  return (
    <MonitorSection
      id="apu-monitor-graph"
      title="Grafo en vivo · cuentas y dispositivos"
      icon={Network}
      aside={
        <span className="text-[11px] text-[var(--engine-text-muted)]" aria-live="polite">
          {flaggedCount} {flaggedCount === 1 ? 'cuenta marcada' : 'cuentas marcadas'}
        </span>
      }
    >
      <div className="-m-4">
        <div className="h-80 w-full bg-[#0B0E0D]" role="img" aria-label={`Grafo de cuentas y dispositivos. ${flaggedCount} cuentas marcadas.`}>
          <ReactFlow
            key={nodes.length}
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.15 }}
            colorMode="dark"
            nodesDraggable
            nodesConnectable={false}
            elementsSelectable={false}
            zoomOnScroll={false}
            preventScrolling={false}
            minZoom={0.4}
          >
            <Background color="#25302E" gap={18} />
          </ReactFlow>
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[var(--engine-border)] px-4 py-2 text-[10px] text-[var(--engine-text-muted)]">
          <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-[var(--risk-red-solid)]" />Cuenta marcada</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full border border-[var(--risk-amber-solid)]" />Dispositivo compartido</span>
          <span>El país solo se muestra; nunca es señal de riesgo.</span>
        </p>
      </div>
    </MonitorSection>
  );
}
