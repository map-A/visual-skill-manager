---
name: code-review
description: 代码审查技能包。检查代码质量、安全性、可维护性，提出改进建议。
tools:
  - view
  - bash
license: MIT
---

# 代码审查技能指南

## 审查维度

### 1. 正确性
- [ ] 业务逻辑是否正确实现
- [ ] 边界条件是否处理
- [ ] 错误处理是否完整

### 2. 代码质量
- [ ] 命名是否清晰（变量、函数、类）
- [ ] 函数职责是否单一
- [ ] 是否有重复代码（DRY原则）
- [ ] 复杂度是否合理（函数不超过50行）

### 3. TypeScript 规范
- [ ] 是否使用了 `any` 类型（不允许）
- [ ] 接口定义是否完整
- [ ] 类型断言是否合理

### 4. 测试覆盖
- [ ] 核心逻辑是否有测试
- [ ] 边界场景是否测试

### 5. 安全性
- [ ] 用户输入是否验证
- [ ] 是否有潜在的注入风险

## 执行步骤

### 1. 扫描代码结构
```bash
# 查看所有源文件
find src -name "*.ts" -not -name "*.test.ts" | xargs wc -l | sort -rn | head -10
```

### 2. 逐文件审查
重点审查：`src/models/`、`src/services/`、`src/utils/`

### 3. 运行静态检查
```bash
npx tsc --noEmit  # 类型检查
```

### 4. 输出审查报告
记录发现的问题，按严重程度分类（Critical / Major / Minor / Suggestion）

## 输出格式
```json
{
  "issues": [
    { "severity": "minor", "file": "src/utils/helper.ts", "line": 42, "message": "..." }
  ],
  "approved": true,
  "summary": "代码整体质量良好，发现 2 个小问题已标注"
}
```
