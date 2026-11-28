import { create } from 'zustand';
import type { DemoScenarioId } from '@/shared/contracts';

interface DemoState {
  activeScenario: DemoScenarioId;
  isMonitorOpen: boolean;
  isAccessibleMode: boolean;
  setScenario: (scenario: DemoScenarioId) => void;
  toggleMonitor: () => void;
  setMonitorOpen: (open: boolean) => void;
  toggleAccessibleMode: () => void;
  setAccessibleMode: (enabled: boolean) => void;
  reset: () => void;
}

const INITIAL_STATE = {
  activeScenario: 'verde' as DemoScenarioId,
  isMonitorOpen: false,
  isAccessibleMode: false,
};

export const useDemoStore = create<DemoState>((set) => ({
  ...INITIAL_STATE,
  setScenario: (activeScenario) => set({ activeScenario }),
  toggleMonitor: () => set((state) => ({ isMonitorOpen: !state.isMonitorOpen })),
  setMonitorOpen: (isMonitorOpen) => set({ isMonitorOpen }),
  toggleAccessibleMode: () =>
    set((state) => ({ isAccessibleMode: !state.isAccessibleMode })),
  setAccessibleMode: (isAccessibleMode) => set({ isAccessibleMode }),
  reset: () => set(INITIAL_STATE),
}));
