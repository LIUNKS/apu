import { DemoToolbar } from '@/components/DemoToolbar';
import { EngineMonitorDrawer } from '@/components/monitor/EngineMonitorDrawer';
import { ReceiverView } from '@/components/receiver/ReceiverView';
import { SenderView } from '@/components/sender/SenderView';
import { TrustCircleAlertCard } from '@/components/sender/TrustCircleAlertCard';
import { useDemoStore } from '@/store/useDemoStore';

export function App() {
  const isAccessibleMode = useDemoStore((state) => state.isAccessibleMode);

  return (
    <div
      data-accessible={isAccessibleMode ? 'true' : 'false'}
      data-theme={isAccessibleMode ? 'accessible' : 'default'}
      className="min-h-screen bg-[var(--canvas-stage)] text-[var(--text-primary)]"
    >
      <DemoToolbar />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <SenderView />
          <div className="flex flex-col items-center gap-4">
            <ReceiverView />
            <TrustCircleAlertCard />
          </div>
        </div>
      </main>

      <EngineMonitorDrawer />
    </div>
  );
}

export default App;
