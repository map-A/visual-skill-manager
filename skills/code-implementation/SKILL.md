---
name: code-implementation
description: 代码实现技能包。按照架构设计实现功能模块，遵循代码规范，编写可测试的代码。
tools:
  - view
  - edit
  - bash
license: MIT
---

# 代码实现技能指南

## 代码规范（必须遵守）
- **语言**：TypeScript，禁止使用 `any` 类型
- **注释**：代码注释使用中文，标识符使用英文
- **函数**：纯函数优先，副作用明确隔离
- **错误处理**：所有异步操作使用 try/catch，错误信息清晰
- **测试**：每个公共函数必须有对应的单元测试

## 实现步骤

### 1. 创建类型定义文件
首先实现 `src/types/index.ts`，定义所有 TypeScript 接口。

### 2. 实现领域模型
按照架构设计，实现核心业务逻辑，确保：
- 函数职责单一
- 参数和返回值类型明确
- 边界条件处理完整

### 3. 实现工具函数
实现 `src/utils/` 下的公共工具，包括：
- 数据转换函数
- 验证函数
- 格式化函数

### 4. 实现主要功能模块
按模块逐一实现，每个模块完成后立即编写测试。

### 5. 代码自检清单
- [ ] 所有函数都有正确的类型注解
- [ ] 没有 `any` 类型
- [ ] 错误情况都有处理
- [ ] 边界值（空值、零值、最大值）都有考虑

## 文件命名规范
- 类文件：`PascalCase.ts`
- 工具函数：`camelCase.ts`
- 测试文件：`*.test.ts`
- 类型文件：`types.ts` 或 `index.ts`

## 输出格式
```json
{
  "implementedFiles": ["src/types/index.ts", "src/models/Board.ts", ...],
  "summary": "完成了棋盘模型和走法验证逻辑",
  "testsPassed": true,
  "issues": []
}
```
