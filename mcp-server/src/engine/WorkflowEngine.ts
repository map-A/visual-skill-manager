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
    pendingParallelNodes: [],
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

// 找到节点的所有直接前驱
function getNodePredecessors(workflow: WorkflowDef, nodeId: string): string[] {
  return workflow.edges.filter((e) => e.target === nodeId).map((e) => e.source);
}

// 判断节点是否满足执行条件（所有前驱已完成）
function isNodeReady(workflow: WorkflowDef, ctx: ExecutionContext, nodeId: string): boolean {
  const preds = getNodePredecessors(workflow, nodeId);
  const doneSet = new Set(ctx.completedNodes);
  return preds.every((predId) => {
    const predNode = workflow.nodes.find((n) => n.id === predId);
    // start 节点视为始终就绪（即使未在 completedNodes 中）
    return doneSet.has(predId) || predNode?.type === "start";
  });
}

// 根据边条件找出所有满足条件的下游节点（支持多出边 fan-out）
function resolveNextNodes(
  workflow: WorkflowDef,
  currentNodeId: string,
  ctx: ExecutionContext,
  completionStatus: CompletionStatus
): string[] {
  const outEdges = workflow.edges.filter((e) => e.source === currentNodeId);
  if (outEdges.length === 0) return [];

  const targets: string[] = [];
  for (const edge of outEdges) {
    if (!edge.condition?.expression) {
      targets.push(edge.target);
    } else {
      try {
        const nodeOutput = ctx.nodeOutputs[currentNodeId]?.output ?? {};
        const fn = new Function("output", "status", "context", `return ${edge.condition.expression}`);
        if (fn(nodeOutput, completionStatus, ctx.globalContext) as boolean) {
          targets.push(edge.target);
        }
      } catch {
        targets.push(edge.target);
      }
    }
  }

  return targets.length > 0 ? targets : [outEdges[0].target];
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

  // 初始化并行队列（兼容旧执行实例）
  if (!ctx.pendingParallelNodes) ctx.pendingParallelNodes = [];

  const record: NodeOutputRecord = {
    status: status === "success" ? "done" : status === "failure" ? "failed" : "pending",
    output,
    completedAt: new Date().toISOString(),
  };

  ctx.nodeOutputs[nodeId] = record;
  ctx.updatedAt = new Date().toISOString();

  const nodeLabel = workflow.nodes.find((n) => n.id === nodeId)?.label ?? nodeId;
  const msg: ContextMessage = {
    from: "agent",
    nodeId,
    content: `节点 "${nodeLabel}" 完成，状态: ${status}`,
    timestamp: new Date().toISOString(),
  };
  ctx.messages.push(msg);

  if (status !== "success" && status !== "failure") {
    // retry：保持当前节点
    await saveExecution(ctx);
    const current = workflow.nodes.find((n) => n.id === nodeId) ?? null;
    return { nextNode: current, executionStatus: "running", message: "节点将重试" };
  }

  if (status === "success") {
    ctx.completedNodes.push(nodeId);
  } else {
    ctx.failedNodes.push(nodeId);
  }

  // 找出所有下游候选节点（fan-out 支持）
  const nextNodeIds = resolveNextNodes(workflow, nodeId, ctx, status);

  // fan-out：将多出边的额外目标加入并行队列
  if (nextNodeIds.length > 1) {
    for (const extra of nextNodeIds.slice(1)) {
      if (!ctx.pendingParallelNodes.includes(extra)) {
        ctx.pendingParallelNodes.push(extra);
      }
    }
  }

  // 确定下一个要执行的节点（支持 fan-in：等待所有前驱完成）
  let nextNodeId: string | null = null;

  if (nextNodeIds.length > 0) {
    const primary = nextNodeIds[0];
    if (isNodeReady(workflow, ctx, primary)) {
      nextNodeId = primary;
    }
    // primary 未就绪（fan-in 等待中），尝试从并行队列取下一个就绪节点
  }

  if (!nextNodeId) {
    const readyIdx = ctx.pendingParallelNodes.findIndex((id) => isNodeReady(workflow, ctx, id));
    if (readyIdx >= 0) {
      nextNodeId = ctx.pendingParallelNodes[readyIdx];
      ctx.pendingParallelNodes.splice(readyIdx, 1);
    }
  }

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

  const pendingCount = ctx.pendingParallelNodes.length;
  const pendingInfo = pendingCount > 0
    ? `（并行队列中还有 ${pendingCount} 个节点待执行：${ctx.pendingParallelNodes.map((id) => workflow.nodes.find((n) => n.id === id)?.label ?? id).join("、")}）`
    : "";
  return {
    nextNode,
    executionStatus: "running",
    message: `下一节点: ${nextNode.label}${pendingInfo}`,
  };
}

export async function resetExecution(executionId: string): Promise<ExecutionContext> {
  const ctx = await loadExecution(executionId);
  const workflow = await loadWorkflow(ctx.workflowId);
  const startNode = workflow.nodes.find((n) => n.type === "start") ?? workflow.nodes[0];

  ctx.status = "running";
  ctx.currentNodeId = startNode.id;
  ctx.completedNodes = [];
  ctx.failedNodes = [];
  ctx.pendingParallelNodes = [];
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
