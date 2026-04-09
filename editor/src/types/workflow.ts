// 工作流系统共享类型定义

export type AgentModel =
  | 'claude-opus-4.5'
  | 'claude-sonnet-4.6'
  | 'claude-haiku-4.5'
  | 'gpt-5.2'
  | 'gpt-4.1';

export interface AgentConfig {
  model: AgentModel;
  temperature?: number;
}

export interface SkillRef {
  name: string;
  path: string;
}

export interface McpToolConfig {
  name: string;          // 显示名称，如 "GitHub"
  server: string;        // npm 包或命令，如 "@modelcontextprotocol/server-github"
  description: string;
  enabled: boolean;
  args?: string[];
  env?: Record<string, string>;
}

export interface NodeConfig {
  agent: AgentConfig;
  skill?: SkillRef;
  instruction: string;
  inputSchema?: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  humanInLoop?: boolean;
  exitConditions?: Record<string, string>;
  mcpTools?: McpToolConfig[];
}

export type NodeType = 'start' | 'end' | 'agent-node' | 'condition' | 'parallel';

export interface WorkflowNodeDef {
  id: string;
  type: NodeType;
  label: string;
  description?: string;
  position: { x: number; y: number };
  config: NodeConfig;
}

export interface WorkflowEdgeDef {
  id: string;
  source: string;
  target: string;
  label?: string;
  condition?: string;
}

export interface WorkflowDef {
  id: string;
  name: string;
  description: string;
  version: string;
  category: string;
  tags: string[];
  globalContext?: Record<string, unknown>;
  nodes: WorkflowNodeDef[];
  edges: WorkflowEdgeDef[];
}

export type SkillSource = 'preset' | 'github' | 'custom';

export interface SkillPack {
  name: string;
  description: string;
  category: string;
  icon: string;
  source?: SkillSource;
  githubUrl?: string;
  content?: string; // SKILL.md 内容
}
