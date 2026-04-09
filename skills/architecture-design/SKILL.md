---
name: architecture-design
description: 软件架构设计技能包。基于需求输出技术选型、模块划分、数据模型、目录结构设计。
tools:
  - view
  - edit
license: MIT
---

# 架构设计技能指南

## 目标
基于需求规格，设计清晰的软件架构，包括技术选型、模块划分、数据流和接口定义。

## 执行步骤

### 1. 技术选型
根据需求特点决策：
- **前端框架**：React / Vue / 原生JS（考虑交互复杂度）
- **编程语言**：TypeScript 优先（类型安全）
- **测试框架**：Jest / Vitest
- **构建工具**：Vite（现代前端项目）

### 2. 模块划分
遵循单一职责原则：
- 识别核心领域模型（Domain Model）
- 划分展示层、业务逻辑层、数据层
- 定义模块间的接口和依赖关系

### 3. 数据模型设计
为每个核心实体定义 TypeScript 接口：
```typescript
interface Entity {
  id: string;
  // ...属性
}
```

### 4. 目录结构
输出标准化的目录结构：
```
src/
├── types/          # 类型定义
├── models/         # 领域模型
├── services/       # 业务逻辑
├── components/     # UI组件（前端）
├── utils/          # 工具函数
└── __tests__/      # 测试文件
```

### 5. 关键接口定义
为主要模块定义清晰的公共 API。

## 输出格式
```json
{
  "techStack": { "language": "TypeScript", "framework": "React", "testFramework": "Jest" },
  "modules": [{ "name": "棋盘模块", "responsibility": "...", "exports": ["Board", "renderBoard"] }],
  "dataModels": [{ "name": "Piece", "fields": [...] }],
  "directoryStructure": "...",
  "interfaces": [{ "name": "GameState", "definition": "..." }]
}
```
