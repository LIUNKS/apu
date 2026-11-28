import type { GraphEdgeData, GraphNodeData } from '@/shared/contracts';

export interface EngineGraphState {
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
}

export function createInitialGraphState(): EngineGraphState {
  return {
    nodes: [],
    edges: [],
  };
}
