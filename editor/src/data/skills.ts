// 预设技能包数据
import type { SkillPack } from '../types/workflow';

export const PRESET_SKILLS: SkillPack[] = [
  {
    name: 'requirements-analysis',
    description: '结构化需求分析，输出功能规格文档',
    category: '分析',
    icon: '📋',
  },
  {
    name: 'architecture-design',
    description: '系统架构设计，技术选型和模块划分',
    category: '设计',
    icon: '🏗️',
  },
  {
    name: 'code-implementation',
    description: '编写高质量代码，遵循工程规范',
    category: '开发',
    icon: '💻',
  },
  {
    name: 'qa-testing',
    description: '测试用例设计和自动化测试',
    category: '测试',
    icon: '🧪',
  },
  {
    name: 'code-review',
    description: '代码审查，发现问题并给出改进建议',
    category: '质量',
    icon: '🔍',
  },
  {
    name: 'delivery',
    description: '整理文档，构建产物，完成交付',
    category: '交付',
    icon: '📦',
  },
];
