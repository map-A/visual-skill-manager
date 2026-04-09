import fs from "fs/promises";
import path from "path";
import { existsSync } from "fs";
import type {
  WorkflowDef,
  ExecutionContext,
  NodeDef,
  CompletionStatus,
  NodeOutputRecord,
  ContextMessage,
} from "../types.js";

const WORKFLOWS_DIR = process.env.WORKFLOWS_DIR ?? path.join(process.cwd(), "..", "workflows");
const EXECUTIONS_DIR = process.env.EXECUTIONS_DIR ?? path.join(process.cwd(), "..", "executions");

async function ensureDir(dir: string): Promise<void> {
  if (!existsSync(dir)) {
    await fs.mkdir(dir, { recursive: true });
  }
}

// ── 工作流加载 ───────────────────────────────────────────────

export async function loadWorkflow(workflowId: string): Promise<WorkflowDef> {
  const file = path.join(WORKFLOWS_DIR, `${workflowId}.json`);
  if (!existsSync(file)) {
    throw new Error(`工作流不存在: ${workflowId}`);
  }
  const raw = await fs.readFile(file, "utf-8");
  return JSON.parse(raw) as WorkflowDef;
}

export async function listWorkflows(): Promise<Array<{ id: string; name: string; description?: string; category?: string }>> {
  await ensureDir(WORKFLOWS_DIR);
  const files = await fs.readdir(WORKFLOWS_DIR);
  const result = [];
  for (const f of files.filter((f) => f.endsWith(".json"))) {
    try {
      const raw = await fs.readFile(path.join(WORKFLOWS_DIR, f), "utf-8");
      const wf = JSON.parse(raw) as WorkflowDef;
      result.push({ id: wf.id, name: wf.name, description: wf.description, category: wf.category });
    } catch {
      // 跳过解析失败的文件
    }
  }
  return result;
}

// ── 执行状态持久化 ────────────────────────────────────────────

export async function saveExecution(ctx: ExecutionContext): Promise<void> {
  await ensureDir(EXECUTIONS_DIR);
  const file = path.join(EXECUTIONS_DIR, `${ctx.executionId}.json`);
  await fs.writeFile(file, JSON.stringify(ctx, null, 2), "utf-8");
}

export async function loadExecution(executionId: string): Promise<ExecutionContext> {
  const file = path.join(EXECUTIONS_DIR, `${executionId}.json`);
  if (!existsSync(file)) {
    throw new Error(`执行实例不存在: ${executionId}`);
  }
  const raw = await fs.readFile(file, "utf-8");
  return JSON.parse(raw) as ExecutionContext;
}

// ── 执行引擎核心 ──────────────────────────────────────────────

function generateId(): string {
  return `exec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function createExecution(workflowId: string, userInput?: Record<string, unknown>): Promise<ExecutionContext> {
  const workflow = await loadWorkflow(workflowId);
  const startNode = workflow.nodes.find((n) => n.type === "start") ?? workflow.nodes[0];

  const ctx: ExecutionContext = {
    executionId: generateId(),
    workflowId,
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "running",
    globalContext: { ...(workflow.globalContext ?? {}), ...(userInput ?? {}) },
    nodeOutputs: {},
    currentNodeId: startNode.id,
    completedNodes: [],
    failedNodes: [],
    messages: [
      {
        from: "system",
        nodeId: "system",
        content: `工作流 "${workflow.name}" 执行开始`,
        timestamp: new Date().toISOString(),
      },
    ],
  };

  await saveExecution(ctx);
  return ctx;
}

export function getCurrentNode(workflow: WorkflowDef, ctx: ExecutionContext): NodeDef | null {
  if (!ctx.currentNodeId) return null;
  return workflow.nodes.find((n) => n.id === ctx.currentNodeId) ?? null;
}

// 根据边条件和当前输出，找到下一个节点
function resolveNextNode(
  workflow: WorkflowDef,
  currentNodeId: string,
  ctx: ExecutionContext,
  completionStatus: CompletionStatus
): string | null {
  const outEdges = workflow.edges.filter((e) => e.source === currentNodeId);

  if (outEdges.length === 0) return null;

  // 找到满足条件的边
  for (const edge of outEdges) {
    if (!edge.condition?.expression) {
      return edge.target;
    }
    try {
      const nodeOutput = ctx.nodeOutputs[currentNodeId]?.output ?? {};
      const fn = new Function("output", "status", "context", `return ${edge.condition.expression}`);
      const result = fn(nodeOutput, completionStatus, ctx.globalContext) as boolean;
      if (result) return edge.target;
    } catch {
      return edge.target;
    }
  }

  return outEdges[0].target;
}

export async function completeNode(
  executionId: string,
  nodeId: string,
  output: Record<string, unknown>,
  status: CompletionStatus
): Promise<{ nextNode: NodeDef | null; executionStatus: string; message: string }> {
  const ctx = await loadExecution(executionId);
  const workflow = await loadWorkflow(ctx.workflowId);

  if (ctx.currentNodeId !== nodeId) {
    throw new Error(`节点 ${nodeId} 不是当前执行节点 (当前: ${ctx.currentNodeId})`);
  }

  const record: NodeOutputRecord = {
    status: status === "success" ? "done" : status === "failure" ? "failed" : "pending",
    output,
    completedAt: new Date().toISOString(),
  };

  ctx.nodeOutputs[nodeId] = record;
  ctx.updatedAt = new Date().toISOString();

  const msg: ContextMessage = {
    from: "agent",
    nodeId,
    content: `节点 "${workflow.nodes.find((n) => n.id === nodeId)?.label}" 完成，状态: ${status}`,
    timestamp: new Date().toISOString(),
  };
  ctx.messages.push(msg);

  if (status === "success" || status === "failure") {
    if (status === "success") {
      ctx.completedNodes.push(nodeId);
    } else {
      ctx.failedNodes.push(nodeId);
    }

    const nextNodeId = resolveNextNode(workflow, nodeId, ctx, status);
    const nextNode = nextNodeId ? (workflow.nodes.find((n) => n.id === nextNodeId) ?? null) : null;

    if (!nextNode || nextNode.type === "end") {
      ctx.currentNodeId = nextNode?.id ?? null;
      ctx.status = "completed";
      await saveExecution(ctx);
      return {
        nextNode,
        executionStatus: "completed",
        message: "工作流执行完成！",
      };
    }

    ctx.currentNodeId = nextNode.id;
    await saveExecution(ctx);
    return { nextNode, executionStatus: "running", message: `下一节点: ${nextNode.label}` };
  } else {
    // retry：保持当前节点
    await saveExecution(ctx);
    const current = workflow.nodes.find((n) => n.id === nodeId) ?? null;
    return { nextNode: current, executionStatus: "running", message: "节点将重试" };
  }
}

export async function resetExecution(executionId: string): Promise<ExecutionContext> {
  const ctx = await loadExecution(executionId);
  const workflow = await loadWorkflow(ctx.workflowId);
  const startNode = workflow.nodes.find((n) => n.type === "start") ?? workflow.nodes[0];

  ctx.status = "running";
  ctx.currentNodeId = startNode.id;
  ctx.completedNodes = [];
  ctx.failedNodes = [];
  ctx.nodeOutputs = {};
  ctx.updatedAt = new Date().toISOString();
  ctx.messages = [
    {
      from: "system",
      nodeId: "system",
      content: "工作流已重置",
      timestamp: new Date().toISOString(),
    },
  ];

  await saveExecution(ctx);
  return ctx;
}

// ── Skill 加载 ────────────────────────────────────────────────

const SKILLS_DIR = process.env.SKILLS_DIR ?? path.join(process.cwd(), "..", "skills");

export async function getNodeSkill(workflowId: string, nodeId: string): Promise<string> {
  const workflow = await loadWorkflow(workflowId);
  const node = workflow.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error(`节点不存在: ${nodeId}`);

  const skillPath = node.config.skill?.path;
  if (!skillPath) return `节点 "${node.label}" 没有配置技能包。\n\n请直接按照节点指令执行。`;

  const skillFile = path.join(SKILLS_DIR, node.config.skill!.name, "SKILL.md");
  if (!existsSync(skillFile)) {
    return `技能包文件不存在: ${skillFile}\n\n请直接按照节点指令执行。`;
  }

  return await fs.readFile(skillFile, "utf-8");
}
