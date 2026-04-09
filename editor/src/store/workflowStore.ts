// 编辑器全局状态管理（Zustand）
import { create } from 'zustand';
import type { WorkflowDef, WorkflowNodeDef, WorkflowEdgeDef, NodeConfig, SkillPack } from '../types/workflow';
import { PRESET_WORKFLOWS } from '../data/presetWorkflows';

const HISTORY_MAX = 50;
const CUSTOM_SKILLS_KEY = 'workflow-editor-custom-skills';
const SAVED_WORKFLOWS_KEY = 'workflow-editor-saved-workflows';

function loadCustomSkills(): SkillPack[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SKILLS_KEY);
    return raw ? (JSON.parse(raw) as SkillPack[]) : [];
  } catch {
    return [];
  }
}

function saveCustomSkills(skills: SkillPack[]): void {
  localStorage.setItem(CUSTOM_SKILLS_KEY, JSON.stringify(skills));
}

function loadSavedWorkflows(): WorkflowDef[] {
  try {
    const raw = localStorage.getItem(SAVED_WORKFLOWS_KEY);
    return raw ? (JSON.parse(raw) as WorkflowDef[]) : [];
  } catch {
    return [];
  }
}

function saveSavedWorkflows(workflows: WorkflowDef[]): void {
  localStorage.setItem(SAVED_WORKFLOWS_KEY, JSON.stringify(workflows));
}

interface WorkflowStore {
  // 当前工作流
  workflow: WorkflowDef;
  // 选中的节点 ID
  selectedNodeId: string | null;
  // 撤销/重做历史
  history: WorkflowDef[];
  historyIndex: number;
  // 自定义技能包（来自 GitHub 或前端创建）
  customSkills: SkillPack[];
  // 用户保存的工作流
  savedWorkflows: WorkflowDef[];
  // 操作方法
  setWorkflow: (wf: WorkflowDef) => void;
  loadPreset: (id: string) => void;
  selectNode: (id: string | null) => void;
  addNode: (node: WorkflowNodeDef) => void;
  updateNode: (id: string, config: Partial<NodeConfig>) => void;
  renameNode: (id: string, label: string) => void;
  deleteNode: (id: string) => void;
  updateEdges: (edges: WorkflowEdgeDef[]) => void;
  updateNodePosition: (id: string, position: { x: number; y: number }) => void;
  updateNodePositions: (positions: Record<string, { x: number; y: number }>) => void;
  exportWorkflow: () => string;
  importWorkflow: (json: string) => void;
  newWorkflow: (name?: string, description?: string) => void;
  // 撤销/重做
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  // 技能包管理
  addCustomSkill: (skill: SkillPack) => void;
  deleteCustomSkill: (name: string) => void;
  // 用户工作流管理
  saveCurrentWorkflow: () => void;
  loadUserWorkflow: (id: string) => void;
  deleteUserWorkflow: (id: string) => void;
  renameCurrentWorkflow: (name: string) => void;
  // 部署工作流到 MCP Server（写入磁盘，供 Copilot CLI 使用）
  deployWorkflow: () => Promise<{ ok: boolean; message: string }>;
  // 将技能包同步到 MCP Server 磁盘（供 Copilot CLI 执行时读取）
  syncSkillToDisk: (skill: SkillPack) => Promise<void>;
  deleteSkillFromDisk: (name: string) => Promise<void>;
}

const DEFAULT_WORKFLOW: WorkflowDef = PRESET_WORKFLOWS[0];

/** 将当前 workflow 推入历史栈（丢弃 historyIndex 之后的记录） */
function pushHistory(
  workflow: WorkflowDef,
  history: WorkflowDef[],
  historyIndex: number
): { history: WorkflowDef[]; historyIndex: number } {
  const trimmed = history.slice(0, historyIndex + 1);
  const next = [...trimmed, workflow].slice(-HISTORY_MAX);
  return { history: next, historyIndex: next.length - 1 };
}

export const useWorkflowStore = create<WorkflowStore>((set, get) => ({
  workflow: DEFAULT_WORKFLOW,
  selectedNodeId: null,
  history: [DEFAULT_WORKFLOW],
  historyIndex: 0,
  customSkills: loadCustomSkills(),
  savedWorkflows: loadSavedWorkflows(),

  setWorkflow: (wf) => {
    const { history, historyIndex, workflow } = get();
    const h = pushHistory(workflow, history, historyIndex);
    set({ workflow: wf, selectedNodeId: null, ...h });
  },

  loadPreset: (id) => {
    const preset = PRESET_WORKFLOWS.find((w) => w.id === id);
    if (!preset) return;
    const { history, historyIndex, workflow } = get();
    const h = pushHistory(workflow, history, historyIndex);
    set({ workflow: { ...preset }, selectedNodeId: null, ...h });
  },

  selectNode: (id) => set({ selectedNodeId: id }),

  addNode: (node) => {
    const { workflow, history, historyIndex } = get();
    const h = pushHistory(workflow, history, historyIndex);
    set({
      workflow: { ...workflow, nodes: [...workflow.nodes, node] },
      ...h,
    });
  },

  updateNode: (id, config) => {
    const { workflow, history, historyIndex } = get();
    const h = pushHistory(workflow, history, historyIndex);
    set({
      workflow: {
        ...workflow,
        nodes: workflow.nodes.map((n) =>
          n.id === id ? { ...n, config: { ...n.config, ...config } } : n
        ),
      },
      ...h,
    });
  },

  renameNode: (id, label) => {
    const { workflow, history, historyIndex } = get();
    const h = pushHistory(workflow, history, historyIndex);
    set({
      workflow: {
        ...workflow,
        nodes: workflow.nodes.map((n) => n.id === id ? { ...n, label } : n),
      },
      ...h,
    });
  },

  deleteNode: (id) => {
    const { workflow, selectedNodeId, history, historyIndex } = get();
    const h = pushHistory(workflow, history, historyIndex);
    set({
      selectedNodeId: selectedNodeId === id ? null : selectedNodeId,
      workflow: {
        ...workflow,
        nodes: workflow.nodes.filter((n) => n.id !== id),
        edges: workflow.edges.filter((e) => e.source !== id && e.target !== id),
      },
      ...h,
    });
  },

  updateEdges: (edges) => {
    const { workflow, history, historyIndex } = get();
    const h = pushHistory(workflow, history, historyIndex);
    set({ workflow: { ...workflow, edges }, ...h });
  },

  updateNodePosition: (id, position) =>
    set((state) => ({
      workflow: {
        ...state.workflow,
        nodes: state.workflow.nodes.map((n) => (n.id === id ? { ...n, position } : n)),
      },
    })),

  updateNodePositions: (positions) => {
    const { workflow, history, historyIndex } = get();
    const h = pushHistory(workflow, history, historyIndex);
    set({
      workflow: {
        ...workflow,
        nodes: workflow.nodes.map((n) => (positions[n.id] ? { ...n, position: positions[n.id] } : n)),
      },
      ...h,
    });
  },

  exportWorkflow: () => JSON.stringify(get().workflow, null, 2),

  importWorkflow: (json) => {
    try {
      const wf = JSON.parse(json) as WorkflowDef;
      const { history, historyIndex, workflow } = get();
      const h = pushHistory(workflow, history, historyIndex);
      set({ workflow: wf, selectedNodeId: null, ...h });
    } catch {
      alert('无效的工作流 JSON');
    }
  },

  newWorkflow: (name = '新工作流', description = '') => {
    const { history, historyIndex, workflow } = get();
    const h = pushHistory(workflow, history, historyIndex);
    const id = `workflow-${Date.now()}`;
    const newWf: WorkflowDef = {
      id,
      name,
      description,
      version: '1.0.0',
      category: '自定义',
      tags: [],
      globalContext: {},
      nodes: [
        {
          id: 'start',
          type: 'start',
          label: '开始',
          position: { x: 100, y: 250 },
          config: { agent: { model: 'claude-sonnet-4.6' }, instruction: '启动' },
        },
        {
          id: 'end',
          type: 'end',
          label: '完成',
          position: { x: 700, y: 250 },
          config: { agent: { model: 'claude-sonnet-4.6' }, instruction: '完成' },
        },
      ],
      edges: [],
    };
    set({ selectedNodeId: null, workflow: newWf, ...h });
  },

  undo: () => {
    const { history, historyIndex } = get();
    if (historyIndex <= 0) return;
    const newIndex = historyIndex - 1;
    set({ workflow: { ...history[newIndex] }, historyIndex: newIndex, selectedNodeId: null });
  },

  redo: () => {
    const { history, historyIndex } = get();
    if (historyIndex >= history.length - 1) return;
    const newIndex = historyIndex + 1;
    set({ workflow: { ...history[newIndex] }, historyIndex: newIndex, selectedNodeId: null });
  },

  canUndo: () => get().historyIndex > 0,
  canRedo: () => get().historyIndex < get().history.length - 1,

  addCustomSkill: (skill) => {
    const next = [...get().customSkills.filter((s) => s.name !== skill.name), skill];
    saveCustomSkills(next);
    set({ customSkills: next });
    // 有内容则自动同步到磁盘，让 MCP Server 执行时能读取
    if (skill.content) {
      void get().syncSkillToDisk(skill);
    }
  },

  deleteCustomSkill: (name) => {
    const next = get().customSkills.filter((s) => s.name !== name);
    saveCustomSkills(next);
    set({ customSkills: next });
    void get().deleteSkillFromDisk(name);
  },

  saveCurrentWorkflow: () => {
    const { workflow, savedWorkflows } = get();
    const next = [...savedWorkflows.filter((w) => w.id !== workflow.id), { ...workflow }];
    saveSavedWorkflows(next);
    set({ savedWorkflows: next });
  },

  loadUserWorkflow: (id) => {
    const { savedWorkflows, history, historyIndex, workflow } = get();
    const wf = savedWorkflows.find((w) => w.id === id);
    if (!wf) return;
    const h = pushHistory(workflow, history, historyIndex);
    set({ workflow: { ...wf }, selectedNodeId: null, ...h });
  },

  deleteUserWorkflow: (id) => {
    const next = get().savedWorkflows.filter((w) => w.id !== id);
    saveSavedWorkflows(next);
    set({ savedWorkflows: next });
  },

  renameCurrentWorkflow: (name) => {
    const { workflow, history, historyIndex } = get();
    const updated = { ...workflow, name };
    const h = pushHistory(workflow, history, historyIndex);
    set({ workflow: updated, ...h });
  },

  deployWorkflow: async () => {
    const { workflow } = get();
    try {
      const res = await fetch(`http://localhost:3001/workflows/${workflow.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(workflow),
      });
      const data = await res.json() as { ok?: boolean; error?: string };
      if (data.ok) return { ok: true, message: `工作流 "${workflow.name}" 已部署，ID: ${workflow.id}` };
      return { ok: false, message: data.error ?? '部署失败' };
    } catch (e) {
      return { ok: false, message: `无法连接 MCP Server（localhost:3001）：${String(e)}` };
    }
  },

  syncSkillToDisk: async (skill) => {
    if (!skill.content) return;
    try {
      await fetch(`http://localhost:3001/skills/${encodeURIComponent(skill.name)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: skill.content }),
      });
    } catch {
      // 静默失败：MCP Server 未运行时不阻塞用户操作
    }
  },

  deleteSkillFromDisk: async (name) => {
    try {
      await fetch(`http://localhost:3001/skills/${encodeURIComponent(name)}`, {
        method: 'DELETE',
      });
    } catch {
      // 静默失败
    }
  },
}));
