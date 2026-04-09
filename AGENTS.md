# Agent 工作流执行指令

本项目已配置 **MCP Workflow Server**，Copilot CLI / Claude Code 应优先使用工作流引擎执行任务，而非自行规划步骤。

## 核心原则

**不要自行制定执行计划。** 当用户提出开发任务时，请通过以下步骤使用预定义工作流：

1. 调用 `list_workflows` 查看可用工作流（包含用户自定义工作流）
2. 选择最匹配的工作流，调用 `create_execution` 创建执行实例
3. 调用 `get_current_node` 获取当前节点配置（包含 instruction、skill、agent）
4. 调用 `get_node_skill` 获取当前节点的技能包内容
5. **严格按照节点的 instruction 和 skill 执行任务**
6. 完成后调用 `complete_node` 推进到下一节点
7. 重复步骤 3-6 直到工作流结束

## 可用工作流

`list_workflows` 会自动列出 `workflows/` 目录下的所有工作流，包括：
- 内置预设工作流（chess-development、software-feature、bug-fix、code-refactor）
- 用户在可视化编辑器中创建并**部署**的自定义工作流

> **提示**：始终先调用 `list_workflows` 获取最新列表，不要假设工作流 ID。

## 节点执行规范

每个节点包含以下配置，必须遵守：

```json
{
  "config": {
    "agent": { "model": "...", "temperature": 0.1 },
    "skill": { "name": "...", "path": "..." },
    "instruction": "...",
    "humanInLoop": true
  }
}
```

- **`instruction`**：你在该节点的具体任务指令，必须严格遵循
- **`skill`**：该节点的技能包，通过 `get_node_skill` 获取详细步骤
- **`humanInLoop: true`**：完成后**必须暂停**，向用户展示结果并等待确认再推进
- **`humanInLoop: false`**：可自动推进到下一节点

## complete_node 输出格式

```json
{
  "executionId": "exec-xxx",
  "nodeId": "node-requirements",
  "output": {
    "requirements": [...],
    "entities": [...],
    "approved": true
  },
  "status": "completed"
}
```

`output` 字段的结构应符合节点的 `outputSchema`。

## 中国象棋开发案例

当用户要求开发中国象棋时，执行以下流程：

```
list_workflows
→ create_execution("chess-development")
→ get_current_node(executionId)
→ get_node_skill(workflowId, nodeId)  ← 每个节点都要调用！
→ [执行节点任务]
→ complete_node(executionId, nodeId, output, "completed")
→ 重复直到 type="end"
```

**节点顺序**：需求分析 → 架构设计 → [棋盘UI + 走棋规则（并行）] → AI对手 → 集成测试 → 交付

## MCP Server 工具参考

| 工具 | 说明 |
|------|------|
| `list_workflows` | 列出所有可用工作流（含用户自定义） |
| `get_workflow(id)` | 获取完整工作流定义 |
| `create_execution(workflowId)` | 创建新的执行实例 |
| `get_current_node(executionId)` | 获取当前节点（含 instruction/skill） |
| `complete_node(executionId, nodeId, output, status)` | 完成节点，推进到下一节点 |
| `get_node_skill(workflowId, nodeId)` | 获取节点技能包 Markdown 内容 |
| `get_execution_status(executionId)` | 获取执行实例完整状态 |
| `reset_execution(executionId)` | 重置执行实例到起始节点 |

## 重要约束

- ❌ 不要跳过节点
- ❌ 不要在 `humanInLoop: true` 节点未确认前自动推进
- ❌ 不要忽略节点的 `instruction` 内容
- ✅ 始终在执行节点前调用 `get_node_skill` 获取详细步骤
- ✅ 将上一节点的 `output` 作为下一节点的输入上下文
