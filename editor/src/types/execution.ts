// 执行状态类型（从 HTTP API 返回）

export interface ExecutionSummary {
  executionId: string;
  workflowId: string;
  status: 'running' | 'completed' | 'failed';
  currentNodeId: string | null;
  completedNodes: string[];
  failedNodes: string[];
  startedAt: string;
  updatedAt: string;
}

export interface NodeOutput {
  status: 'done' | 'failed';
  output: Record<string, unknown>;
  completedAt: string;
}

export interface ExecutionMessage {
  from: 'system' | 'agent' | 'user';
  nodeId: string;
  content: string;
  timestamp: string;
}

export interface ExecutionDetail extends ExecutionSummary {
  globalContext: Record<string, unknown>;
  nodeOutputs: Record<string, NodeOutput>;
  messages: ExecutionMessage[];
}
