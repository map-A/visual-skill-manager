import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { startStatusServer } from "./statusServer.js";
import {
  loadWorkflow,
  listWorkflows,
  createExecution,
  getCurrentNode,
  completeNode,
  getNodeSkill,
  loadExecution,
  resetExecution,
} from "./engine/WorkflowEngine.js";
import type { McpToolConfig, NodeConfig } from "./types.js";

// ── 辅助：构建当前节点所需外部工具描述 ──────────────────────
function buildRequiredTools(tools: McpToolConfig[]): {
  enabled: McpToolConfig[];
  instructions: string;
} {
  const enabled = tools.filter((t) => t.enabled);
  if (enabled.length === 0) {
    return { enabled: [], instructions: "本节点无需额外 MCP 工具。" };
  }
  const lines = enabled.map((t) => {
    const envHint = t.env
      ? Object.entries(t.env)
          .map(([k]) => `${k}=<your-value>`)
          .join(", ")
      : "";
    return `  - ${t.name}（${t.server}）：${t.description}${envHint ? `  [需要环境变量: ${envHint}]` : ""}`;
  });
  return {
    enabled,
    instructions: `本节点需要以下 MCP 工具，请确认它们已在 ~/.copilot/mcp-config.json 中配置并可用：\n${lines.join("\n")}\n如工具未配置，请先完成配置后再执行，或在执行过程中直接调用已有的等效工具（如内置 web_search）。`,
  };
}

// ── 辅助：构建节点执行指令文本 ──────────────────────────────
function buildInstructions(label: string, config: NodeConfig): string {
  const toolsNote =
    (config.mcpTools ?? []).filter((t) => t.enabled).length > 0
      ? `\n6. 本节点启用了外部工具（见 requiredTools），执行时优先使用这些工具完成任务`
      : "";
  return `请严格按以下步骤执行节点 "${label}"：
1. 仔细阅读 config.instruction 中的指令
2. 如果 config.skill 不为空，先调用 get_node_skill 获取技能包
3. 按指令完成任务，产出符合 config.outputSchema 的结果
4. 如果 config.humanInLoop 为 true，展示结果并等待用户确认
5. 调用 complete_node 传入结构化输出和状态（success/failure/retry）
   - complete_node 的返回值中包含 nextNode 和 message，请务必读取
   - 如果 message 包含"并行队列"，说明还有更多节点需要执行
6. complete_node 完成后，继续调用 get_current_node 直到 executionStatus 为 "completed"${toolsNote}`.trim();
}

const server = new McpServer({
  name: "workflow-engine",
  version: "1.0.0",
});

// ── 工具 1: 列出所有工作流 ────────────────────────────────────
server.tool(
  "list_workflows",
  "列出所有可用的工作流，返回 id、名称、描述和分类",
  {},
  async () => {
    const workflows = await listWorkflows();
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ workflows, count: workflows.length }, null, 2),
        },
      ],
    };
  }
);

// ── 工具 2: 获取完整工作流定义 ───────────────────────────────
server.tool(
  "get_workflow",
  "获取指定工作流的完整定义，包括所有节点、边、配置和全局上下文",
  {
    workflowId: z.string().describe("工作流 ID，例如 chess-development 或 software-feature"),
  },
  async ({ workflowId }) => {
    const workflow = await loadWorkflow(workflowId);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(workflow, null, 2),
        },
      ],
    };
  }
);

// ── 工具 3: 创建执行实例 ─────────────────────────────────────
server.tool(
  "create_execution",
  "为指定工作流创建一个新的执行实例，返回 executionId 供后续调用使用",
  {
    workflowId: z.string().describe("工作流 ID"),
    userInput: z.record(z.unknown()).optional().describe("用户提供的初始输入（可选），将合并到全局上下文"),
  },
  async ({ workflowId, userInput }) => {
    const ctx = await createExecution(workflowId, userInput);
    const workflow = await loadWorkflow(workflowId);
    const firstNode = workflow.nodes.find((n) => n.id === ctx.currentNodeId);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              executionId: ctx.executionId,
              workflowId: ctx.workflowId,
              workflowName: workflow.name,
              status: ctx.status,
              currentNodeId: ctx.currentNodeId,
              currentNodeLabel: firstNode?.label,
              message: `工作流 "${workflow.name}" 执行实例已创建，从节点 "${firstNode?.label}" 开始`,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

// ── 工具 4: 获取当前待执行节点 ──────────────────────────────
server.tool(
  "get_current_node",
  "获取工作流中当前待执行的节点完整配置、指令和上下文数据。在执行每个节点前必须调用此工具。",
  {
    executionId: z.string().describe("执行实例 ID，由 create_execution 返回"),
  },
  async ({ executionId }) => {
    const ctx = await loadExecution(executionId);
    const workflow = await loadWorkflow(ctx.workflowId);
    const node = getCurrentNode(workflow, ctx);

    if (!node) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                status: ctx.status,
                message: "工作流已完成，没有更多待执行节点",
                completedNodes: ctx.completedNodes,
              },
              null,
              2
            ),
          },
        ],
      };
    }

    // 提取该节点需要的输入数据，按节点标签分组（避免 flat-merge 丢失来源信息）
    const predecessorIds = workflow.edges
      .filter((e) => e.target === node.id)
      .map((e) => e.source);

    const predecessorOutputs: Record<string, unknown> = {};
    for (const predId of predecessorIds) {
      const record = ctx.nodeOutputs[predId];
      if (record?.status === "done") {
        const label = workflow.nodes.find((n) => n.id === predId)?.label ?? predId;
        predecessorOutputs[label] = record.output;
      }
    }

    // 全局上下文（含用户输入）合并到 availableInputs 保持向后兼容
    const availableInputs: Record<string, unknown> = {
      ...ctx.globalContext,
      predecessorOutputs,
    };

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              node: {
                id: node.id,
                label: node.label,
                description: node.description,
                type: node.type,
                config: node.config,
              },
              executionContext: {
                executionId,
                workflowId: ctx.workflowId,
                status: ctx.status,
                completedNodes: ctx.completedNodes,
                pendingParallelNodes: ctx.pendingParallelNodes ?? [],
                totalNodes: workflow.nodes.filter((n) => n.type !== "start" && n.type !== "end").length,
                availableInputs,
                recentMessages: ctx.messages,
              },
              requiredTools: buildRequiredTools(node.config.mcpTools ?? []),
              instructions: buildInstructions(node.label, node.config),
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

// ── 工具 5: 完成节点并推进流程 ──────────────────────────────
server.tool(
  "complete_node",
  "标记当前节点为完成，提交输出数据，工作流引擎将自动计算下一节点",
  {
    executionId: z.string().describe("执行实例 ID"),
    nodeId: z.string().describe("刚刚完成的节点 ID"),
    output: z.record(z.unknown()).describe("节点产出的结构化数据，将传递给下游节点"),
    status: z.enum(["success", "failure", "retry"]).describe("完成状态：success=成功，failure=失败，retry=需要重试"),
    userComment: z.string().optional().describe("用户或Agent的备注（可选）"),
  },
  async ({ executionId, nodeId, output, status, userComment }) => {
    const result = await completeNode(executionId, nodeId, output, status);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              ...result,
              userComment,
              nextNodeId: result.nextNode?.id,
              nextNodeLabel: result.nextNode?.label,
              nextNodeInstruction: result.nextNode?.config?.instruction?.slice(0, 200),
              isWorkflowComplete: result.executionStatus === "completed",
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

// ── 工具 6: 获取节点技能包内容 ──────────────────────────────
server.tool(
  "get_node_skill",
  "获取指定节点配置的 SKILL.md 技能包内容，包含详细的操作指南和步骤",
  {
    workflowId: z.string().describe("工作流 ID"),
    nodeId: z.string().describe("节点 ID"),
  },
  async ({ workflowId, nodeId }) => {
    const skillContent = await getNodeSkill(workflowId, nodeId);
    return {
      content: [
        {
          type: "text",
          text: skillContent,
        },
      ],
    };
  }
);

// ── 工具 7: 获取执行状态 ─────────────────────────────────────
server.tool(
  "get_execution_status",
  "获取工作流执行实例的当前状态，包括完成进度、节点输出摘要和消息历史",
  {
    executionId: z.string().describe("执行实例 ID"),
  },
  async ({ executionId }) => {
    const ctx = await loadExecution(executionId);
    const workflow = await loadWorkflow(ctx.workflowId);
    const totalActive = workflow.nodes.filter((n) => n.type !== "start" && n.type !== "end").length;
    const progress = Math.round((ctx.completedNodes.length / Math.max(totalActive, 1)) * 100);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              executionId: ctx.executionId,
              workflowId: ctx.workflowId,
              workflowName: workflow.name,
              status: ctx.status,
              progress: `${progress}%`,
              currentNodeId: ctx.currentNodeId,
              currentNodeLabel: workflow.nodes.find((n) => n.id === ctx.currentNodeId)?.label,
              completedNodes: ctx.completedNodes.map((id) => ({
                id,
                label: workflow.nodes.find((n) => n.id === id)?.label,
                outputSummary: JSON.stringify(ctx.nodeOutputs[id]?.output ?? {}).slice(0, 100),
              })),
              failedNodes: ctx.failedNodes,
              messages: ctx.messages.slice(-5),
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

// ── 工具 8: 重置执行 ─────────────────────────────────────────
server.tool(
  "reset_execution",
  "重置工作流执行实例，清除所有节点输出，从第一个节点重新开始",
  {
    executionId: z.string().describe("执行实例 ID"),
  },
  async ({ executionId }) => {
    const ctx = await resetExecution(executionId);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              executionId: ctx.executionId,
              status: ctx.status,
              currentNodeId: ctx.currentNodeId,
              message: "执行实例已重置，从头开始",
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

// ── 启动服务器 ───────────────────────────────────────────────
// 启动 HTTP 状态服务（供可视化编辑器轮询执行进度）
startStatusServer();

const transport = new StdioServerTransport();
await server.connect(transport);
