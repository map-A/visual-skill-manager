---
name: requirements-analysis
description: 软件需求分析技能包。当需要分析用户需求、输出功能规格、识别核心功能模块时使用。
tools:
  - view
  - edit
  - bash
license: MIT
---

# 需求分析技能指南

## 目标
将用户的原始需求转化为清晰、可执行的功能规格文档，供架构设计和实现阶段使用。

## 执行步骤

### 1. 理解原始需求
- 仔细阅读用户提供的需求描述
- 识别核心功能（Must Have）、重要功能（Should Have）和扩展功能（Nice to Have）
- 识别非功能性需求：性能、安全、可用性

### 2. 功能分解
将需求分解为以下维度：
- **用户角色**：系统的使用者是谁
- **核心功能模块**：系统的主要功能边界
- **数据实体**：系统处理的核心数据
- **用户交互流程**：主要使用场景和步骤

### 3. 输出规格文档
输出以下结构化内容：
```
requirements: [
  { id, title, description, priority: "must"/"should"/"nice" },
  ...
]
entities: [{ name, attributes: [...] }, ...]
userFlows: [{ name, steps: [...] }, ...]
technicalConstraints: [...]
```

### 4. 确认与验证
- 列出理解可能有歧义的地方
- 询问用户确认关键功能的优先级
- 等待用户批准后再推进

## 输出示例（中国象棋）
```json
{
  "requirements": [
    { "id": "R001", "title": "棋盘显示", "description": "9×10 中国象棋棋盘，含河界", "priority": "must" },
    { "id": "R002", "title": "棋子移动", "description": "支持所有7种棋子的合法走法", "priority": "must" },
    { "id": "R003", "title": "胜负判断", "description": "将军、将死、困毙检测", "priority": "must" },
    { "id": "R004", "title": "AI对手", "description": "可配置难度的电脑对手", "priority": "should" }
  ]
}
```
