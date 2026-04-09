---
name: delivery
description: 项目交付技能包。整理项目文档、构建产物、生成使用说明，完成最终交付。
tools:
  - view
  - edit
  - bash
license: MIT
---

# 项目交付技能指南

## 交付清单

### 1. 代码完整性检查
```bash
# 确认所有文件存在
npm run build  # 构建成功
npm test       # 测试全部通过
```

### 2. 生成/完善 README.md
README 必须包含：
- 项目简介（一句话描述）
- 功能特性列表
- 安装步骤
- 使用说明
- 项目结构说明
- 技术栈

### 3. 整理项目结构
```
project/
├── src/          # 源代码
├── dist/         # 构建产物（如适用）
├── __tests__/    # 测试文件
├── README.md     # 项目文档
└── package.json  # 项目配置
```

### 4. 验证可运行性
```bash
# 从零安装依赖后能正常启动
npm install
npm start  # 或 npm run dev
```

### 5. 交付摘要
生成交付摘要文档，包含：
- 实现的功能列表
- 已知限制或待改进项
- 使用示例
- 下一步建议

## 输出格式
```json
{
  "deliverables": ["README.md", "src/", "package.json"],
  "buildSuccess": true,
  "testsPassed": true,
  "startupCommand": "npm install && npm start",
  "summary": "项目已完成交付，包含完整文档和测试",
  "knownLimitations": [],
  "nextSteps": ["可扩展在线对战功能"]
}
```
