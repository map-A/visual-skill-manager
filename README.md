# 可视化 Agent 工作流系统

一个完整的 AI 工作流编排平台，让用户通过可视化 GUI 配置 Agent 节点，并通过 MCP Server 驱动 Copilot CLI / Claude Code 按预定流程执行任务。

## 功能特性

- 🎨 **可视化工作流编辑器**：基于 React Flow，拖拽式配置工作流节点
- 🤖 **多 Agent 节点配置**：每个节点独立设置 model/temperature/skill/instruction
- 📦 **预设技能包**：6 个内置技能包（需求分析、架构设计、代码实现、QA 测试、代码审查、交付）
- 🔄 **4 个预设工作流**：软件功能开发、Bug 修复、代码重构、中国象棋专属流程
- 🔌 **MCP Server 集成**：通过标准 MCP 协议暴露 8 个工具给 Copilot CLI
- 📤 **导入/导出**：工作流 JSON 文件可持久化和共享

## 项目结构

```
copilot-plugin/
├── editor/                    # React + Vite 可视化编辑器
│   └── src/
│       ├── components/        # Toolbar, Sidebar, WorkflowCanvas, ConfigPanel, NodeTypes
│       ├── data/              # 预设工作流和技能包数据
│       ├── store/             # Zustand 状态管理
│       └── types/             # TypeScript 类型定义
├── mcp-server/                # MCP Workflow Server (Node.js/TypeScript)
│   └── src/
│       ├── index.ts           # MCP Server 入口（8 个工具）
│       ├── engine/            # 工作流引擎（状态机）
│       └── types.ts           # 共享类型
├── workflows/                 # 工作流 JSON 文件
│   ├── chess-development.json
│   ├── software-feature.json
│   ├── bug-fix.json
│   └── code-refactor.json
├── skills/                    # 技能包 SKILL.md
│   ├── requirements-analysis/
│   ├── architecture-design/
│   ├── code-implementation/
│   ├── qa-testing/
│   ├── code-review/
│   └── delivery/
├── executions/                # 运行时执行状态（自动生成）
├── AGENTS.md                  # Copilot CLI / Claude Code 执行指令
└── README.md
```

## 快速开始

### 1. 启动可视化编辑器

```bash
cd editor
npm install
npm run dev
# 访问 http://localhost:5173
```

### 2. 编译 MCP Server

```bash
cd mcp-server
npm install
npm run build
```

### 3. 配置 Copilot CLI MCP

将以下配置添加到 `~/.copilot/mcp-config.json`：

```json
{
  "mcpServers": {
    "workflow-engine": {
      "type": "local",
      "command": "node",
      "args": ["/path/to/copilot-plugin/mcp-server/dist/index.js"],
      "env": {
        "WORKFLOWS_DIR": "/path/to/copilot-plugin/workflows",
        "SKILLS_DIR": "/path/to/copilot-plugin/skills",
        "EXECUTIONS_DIR": "/path/to/copilot-plugin/executions"
      }
    }
  }
}
```

## 可视化编辑器使用说明

### 界面布局

```
┌─────────────────────────────────────────────────────────┐
│  🔄 工作流编辑器   [当前工作流名]   [导入] [导出] [复制]  │ ← 顶部工具栏
├──────────┬──────────────────────────────┬───────────────┤
│ 工作流   │                              │  节点配置     │
│ 节点库   │     React Flow 画布          │               │
│ 技能包   │   (拖拽、连线、缩放)          │  [选中节点后  │
│          │                              │   显示配置]   │
└──────────┴──────────────────────────────┴───────────────┘
```

### 操作方式

1. **加载预设**：左侧"工作流"Tab 点击任意预设工作流
2. **添加节点**：左侧"节点库"Tab 点击节点模板自动添加到画布
3. **编辑节点**：点击画布上的节点，右侧面板配置 model/skill/instruction
4. **连接节点**：拖动节点右侧连接点到目标节点左侧连接点
5. **删除边**：选中连线后按 Delete 键
6. **导出工作流**：顶部"导出"按钮下载 JSON 文件

### 节点标记说明

- 🟡 **H 徽章**：`humanInLoop: true`，执行时需要用户确认
- 🟣 **技能标签**：该节点绑定了技能包

## MCP Server 工具集

| 工具 | 说明 |
|------|------|
| `list_workflows` | 列出所有可用工作流 |
| `get_workflow(workflowId)` | 获取完整工作流定义 |
| `create_execution(workflowId)` | 创建新执行实例 |
| `get_current_node(executionId)` | 获取当前节点（含 instruction/skill） |
| `complete_node(executionId, nodeId, output, status)` | 完成节点并推进 |
| `get_node_skill(workflowId, nodeId)` | 获取节点 SKILL.md 内容 |
| `get_execution_status(executionId)` | 查看执行实例状态 |
| `reset_execution(executionId)` | 重置到初始节点 |

## 用户自定义工作流

### 创建并部署到 Copilot CLI

1. **打开编辑器** `http://localhost:5173`，点击左侧「+ 新建工作流」，输入名称
2. **拖拽节点**到画布，连接节点，在右侧配置面板填写每个节点的指令 / 技能包 / Agent 模型
3. **点击顶部工具栏的「🚀 部署」按钮**

   > 部署会将当前工作流写入 `workflows/<id>.json`，MCP Server 无需重启即可识别

4. **在 Copilot CLI 中使用**：

   ```
   请帮我用工作流完成 XXX 任务
   ```

   Copilot CLI 会自动调用 `list_workflows` 发现你的工作流，并按节点顺序执行。

### 部署原理

```
可视化编辑器
    │  POST /workflows/:id
    ▼
状态服务器 (localhost:3001)
    │  写入文件
    ▼
workflows/<id>.json
    │  list_workflows 自动扫描
    ▼
MCP Server → Copilot CLI
```

### 前提条件

部署按钮依赖 MCP 状态服务器（随 MCP Server 一起启动）：

```bash
node mcp-server/dist/index.js
# 状态服务器自动监听 localhost:3001
```

### 备选方案：手动放置 JSON 文件

如果状态服务器未运行，也可以使用「⬇️ 导出」将工作流下载为 JSON，
然后手动复制到 `workflows/` 目录，MCP Server 重启后即可识别。



**工作流 ID**：`chess-development`

**节点流程**（9 节点）：

```
开始 → 需求分析 → 架构设计 → ┬─ 棋盘UI实现 ─┐
                              └─ 走棋规则   ─┤
                                              ▼
                              AI对手 → 集成测试 → 交付 → 完成
```

**在 Copilot CLI 中使用**：

```
请使用 chess-development 工作流开发中国象棋游戏
```

Copilot CLI 将自动：
1. 调用 `create_execution("chess-development")` 创建执行
2. 逐节点获取配置并执行（需求分析 → 架构设计 → ...）
3. 每个 `humanInLoop: true` 节点暂停等待确认
4. 直到交付节点完成整个游戏开发

## 工作流 JSON 格式

```json
{
  "id": "my-workflow",
  "name": "工作流名称",
  "nodes": [
    {
      "id": "node-1",
      "type": "agent-node",
      "label": "需求分析",
      "config": {
        "agent": { "model": "claude-opus-4.5", "temperature": 0.3 },
        "skill": { "name": "requirements-analysis", "path": "requirements-analysis" },
        "instruction": "分析用户需求...",
        "humanInLoop": true
      }
    }
  ],
  "edges": [
    { "id": "e1", "source": "start", "target": "node-1" }
  ]
}
```

## 技术架构

- **编辑器**：React 19 + TypeScript + Vite + React Flow + Zustand
- **MCP Server**：Node.js 22 + TypeScript (ESM) + @modelcontextprotocol/sdk + Zod
- **通信协议**：MCP over stdio（标准输入输出）
- **状态持久化**：执行状态以 JSON 文件保存在 `executions/` 目录
