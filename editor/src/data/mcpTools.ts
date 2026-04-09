// 预设 MCP 工具列表
import type { McpToolConfig } from '../types/workflow';

export const PRESET_MCP_TOOLS: McpToolConfig[] = [
  {
    name: 'Web Search (Copilot CLI built-in)',
    server: 'built-in:web_search',
    description: 'GitHub Copilot CLI 内置网络搜索，无需额外配置，执行时直接调用 web_search 工具',
    enabled: false,
  },
  {
    name: 'GitHub',
    server: '@modelcontextprotocol/server-github',
    description: '读写 GitHub 仓库、Issues、PR、文件内容',
    enabled: false,
    env: { GITHUB_PERSONAL_ACCESS_TOKEN: '' },
  },
  {
    name: 'Filesystem',
    server: '@modelcontextprotocol/server-filesystem',
    description: '读写本地文件系统（需配置允许路径）',
    enabled: false,
    args: ['/Users'],
  },
  {
    name: 'Fetch / HTTP',
    server: '@modelcontextprotocol/server-fetch',
    description: '抓取任意 URL 内容，适合读取文档、API 响应',
    enabled: false,
  },
  {
    name: 'Sequential Thinking',
    server: '@modelcontextprotocol/server-sequential-thinking',
    description: '结构化分步推理，适合复杂问题分解',
    enabled: false,
  },
  {
    name: 'Brave Search',
    server: '@modelcontextprotocol/server-brave-search',
    description: '调用 Brave 搜索引擎获取实时信息（需 API Key）',
    enabled: false,
    env: { BRAVE_API_KEY: '' },
  },
  {
    name: 'Memory',
    server: '@modelcontextprotocol/server-memory',
    description: '跨会话持久化记忆存储',
    enabled: false,
  },
];
