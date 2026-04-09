---
name: qa-testing
description: 质量保证和测试技能包。编写单元测试、集成测试，运行测试套件，报告覆盖率。
tools:
  - view
  - bash
  - edit
license: MIT
---

# QA 测试技能指南

## 测试策略

### 测试层次
1. **单元测试**：测试单个函数/模块的行为
2. **集成测试**：测试模块间的协作
3. **端到端测试**：测试完整用户流程（如有必要）

## 执行步骤

### 1. 检查现有代码
```bash
# 查看源码结构
find src -name "*.ts" | head -20
# 查看现有测试
find src -name "*.test.ts" | head -20
```

### 2. 编写单元测试
为每个核心函数编写测试，覆盖：
- **正常路径**：预期输入产生预期输出
- **边界值**：空值、最小值、最大值
- **错误路径**：非法输入应抛出正确错误
- **特殊场景**：业务逻辑的关键分支

### 3. 测试模式（Jest/Vitest）
```typescript
describe('模块名称', () => {
  it('应该正确处理正常情况', () => {
    // Arrange
    const input = ...;
    // Act
    const result = ...;
    // Assert
    expect(result).toBe(expected);
  });

  it('应该在输入非法时抛出错误', () => {
    expect(() => fn(invalid)).toThrow('错误信息');
  });
});
```

### 4. 运行测试
```bash
npm test
# 或
npm test -- --coverage
```

### 5. 测试报告
分析测试结果，记录：
- 总测试数量
- 通过/失败数量
- 代码覆盖率
- 发现的 Bug（如有）

## 输出格式
```json
{
  "testFiles": ["src/__tests__/board.test.ts", ...],
  "totalTests": 24,
  "passed": 24,
  "failed": 0,
  "coverage": "87%",
  "bugs": [],
  "summary": "所有测试通过，覆盖率 87%"
}
```
