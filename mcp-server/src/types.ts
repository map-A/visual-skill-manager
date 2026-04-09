// 工作流系统核心类型定义

export type NodeStatus = "pending" | "in_progress" | "done" | "failed" | "skipped";
export type ExecutionStatus = "not_started" | "running" | "paused" | "completed" | "failed";
export type CompletionStatus = "success" | "failure" | "retry";

export interface AgentConfig {
  model: string;
  temperature?: number;
  maxTokens?: number;
}

export interface SkillRef {
  name: string;
  path: string;
}

export interface SchemaProperty {
  type: string;
  description?: string;
  items?: SchemaProperty;
  properties?: Record<string, SchemaProperty>;
}

export interface IOSchema {
  type: string;
  properties?: Record<string, SchemaProperty>;
  required?: string[];
  description?: string;
}

export interface ExitConditions {
  success?: string;
  retry?: string;
  failure?: string;
}

export interface McpToolConfig {
  name: string;
  server: string;
  description: string;
  enabled: boolean;
  args?: string[];
  env?: Record<string, string>;
}

export interface NodeConfig {
  agent: AgentConfig;
  skill?: SkillRef;
  instruction: string;
  inputSchema?: IOSchema;
  outputSchema?: IOSchema;
  humanInLoop?: boolean;
  exitConditions?: ExitConditions;
  timeoutMs?: number;
  mcpTools?: McpToolConfig[];
}

export interface NodeDef {
  id: string;
  type: "start" | "end" | "agent-node" | "condition" | "parallel";
  label: string;
  description?: string;
  position: { x: number; y: number };
  config: NodeConfig;
}

export interface EdgeCondition {
  expression?: string;
  label?: string;
}

export interface EdgeDef {
  id: string;
  source: string;
  target: string;
  condition?: EdgeCondition;
}

export interface WorkflowDef {
  id: string;
  name: string;
  description?: string;
  version: string;
  category?: string;
  tags?: string[];
  nodes: NodeDef[];
  edges: EdgeDef[];
  globalContext?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

// 执行状态类型

export interface NodeOutputRecord {
  status: NodeStatus;
  output: Record<string, unknown>;
  completedAt: string;
  model?: string;
  error?: string;
}

export interface ContextMessage {
  from: "user" | "agent" | "system";
  nodeId: string;
  content: string;
  timestamp: string;
}

export interface ExecutionContext {
  executionId: string;
  workflowId: string;
  startedAt: string;
  updatedAt: string;
  status: ExecutionStatus;
  globalContext: Record<string, unknown>;
  nodeOutputs: Record<string, NodeOutputRecord>;
  currentNodeId: string | null;
  completedNodes: string[];
  failedNodes: string[];
  /** 并行分支中等待执行的节点队列 */
  pendingParallelNodes: string[];
  messages: ContextMessage[];
}
