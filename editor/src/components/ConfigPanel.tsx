// 节点配置面板（右侧边栏）
import { useState } from 'react';
import { useWorkflowStore } from '../store/workflowStore';
import type { AgentModel, McpToolConfig } from '../types/workflow';
import { PRESET_SKILLS } from '../data/skills';
import { PRESET_MCP_TOOLS } from '../data/mcpTools';

const MODELS: AgentModel[] = [
  'claude-opus-4.5',
  'claude-sonnet-4.6',
  'claude-haiku-4.5',
  'gpt-5.2',
  'gpt-4.1',
];

export function ConfigPanel() {
  const { workflow, selectedNodeId, updateNode, deleteNode, renameNode, customSkills } = useWorkflowStore();
  const node = workflow.nodes.find((n) => n.id === selectedNodeId);
  const [editingLabel, setEditingLabel] = useState(false);
  const [labelValue, setLabelValue] = useState('');

  if (!node) {
    return (
      <div style={{ padding: 24, color: '#94a3b8', textAlign: 'center', fontSize: 14 }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>👆</div>
        点击节点以查看和编辑配置
      </div>
    );
  }

  const isSpecial = node.type === 'start' || node.type === 'end';
  const cfg = node.config;

  const startEditLabel = () => {
    setLabelValue(node.label);
    setEditingLabel(true);
  };

  const commitLabel = () => {
    const trimmed = labelValue.trim();
    if (trimmed && trimmed !== node.label) renameNode(node.id, trimmed);
    setEditingLabel(false);
  };

  // 合并预设 + 自定义技能包
  const allSkills = [
    ...PRESET_SKILLS,
    ...customSkills.map((s) => ({ ...s, _isCustom: true })),
  ];

  const presetSkills = allSkills.filter((s) => !('_isCustom' in s && s._isCustom));
  const mySkills = allSkills.filter((s) => '_isCustom' in s && s._isCustom);

  return (
    <div style={{ padding: '16px 20px', overflowY: 'auto', height: '100%' }}>
      {/* 节点标题（可重命名） */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {editingLabel ? (
            <input
              value={labelValue}
              onChange={(e) => setLabelValue(e.target.value)}
              onBlur={commitLabel}
              onKeyDown={(e) => { if (e.key === 'Enter') commitLabel(); if (e.key === 'Escape') setEditingLabel(false); }}
              autoFocus
              style={{
                fontSize: 15, fontWeight: 700, color: '#1e293b', border: '2px solid #3b82f6',
                borderRadius: 6, padding: '3px 8px', width: '100%', outline: 'none', background: '#eff6ff',
              }}
            />
          ) : (
            <div
              style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: isSpecial ? 'default' : 'pointer', minWidth: 0 }}
              title={isSpecial ? '' : '双击重命名'}
              onDoubleClick={isSpecial ? undefined : startEditLabel}
            >
              <div style={{ fontWeight: 700, fontSize: 15, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {node.label}
              </div>
              {!isSpecial && (
                <button
                  onClick={startEditLabel}
                  title="重命名节点"
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 12, color: '#94a3b8', padding: 2, flexShrink: 0, lineHeight: 1 }}
                >
                  ✏️
                </button>
              )}
            </div>
          )}
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>ID: {node.id} · 类型: {node.type}</div>
        </div>
        {!isSpecial && (
          <button
            onClick={() => deleteNode(node.id)}
            style={{ background: '#fee2e2', color: '#ef4444', border: 'none', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontSize: 12, flexShrink: 0, marginLeft: 8 }}
          >
            删除节点
          </button>
        )}
      </div>

      {isSpecial ? (
        <div style={{ fontSize: 13, color: '#64748b', background: '#f1f5f9', borderRadius: 8, padding: 12 }}>
          这是工作流的 {node.type === 'start' ? '起始' : '结束'} 节点，不支持详细配置。
        </div>
      ) : (
        <>
          {/* Agent 模型 */}
          <Field label="🤖 Agent 模型">
            <select
              value={cfg.agent.model}
              onChange={(e) => updateNode(node.id, { agent: { ...cfg.agent, model: e.target.value as AgentModel } })}
              style={inputStyle}
            >
              {MODELS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </Field>

          {/* 温度 */}
          <Field label={`🌡️ Temperature: ${cfg.agent.temperature ?? 0.7}`}>
            <input
              type="range" min={0} max={1} step={0.1}
              value={cfg.agent.temperature ?? 0.7}
              onChange={(e) => updateNode(node.id, { agent: { ...cfg.agent, temperature: parseFloat(e.target.value) } })}
              style={{ width: '100%' }}
            />
          </Field>

          {/* 技能包（支持自定义） */}
          <Field label="📦 技能包">
            <select
              value={cfg.skill?.name ?? ''}
              onChange={(e) => {
                const name = e.target.value;
                updateNode(node.id, name ? { skill: { name, path: name } } : { skill: undefined });
              }}
              style={inputStyle}
            >
              <option value="">— 不使用技能包 —</option>
              {presetSkills.length > 0 && (
                <optgroup label="内置技能包">
                  {presetSkills.map((s) => (
                    <option key={s.name} value={s.name}>{s.icon} {s.name} — {s.description}</option>
                  ))}
                </optgroup>
              )}
              {mySkills.length > 0 && (
                <optgroup label="自定义技能包">
                  {mySkills.map((s) => (
                    <option key={s.name} value={s.name}>{s.icon} {s.name} — {s.description}</option>
                  ))}
                </optgroup>
              )}
            </select>
          </Field>

          {/* 指令 */}
          <Field label="📝 节点指令">
            <textarea
              value={cfg.instruction}
              onChange={(e) => updateNode(node.id, { instruction: e.target.value })}
              rows={6}
              style={{ ...inputStyle, resize: 'vertical', fontFamily: 'monospace', fontSize: 12 }}
              placeholder="告诉 Agent 在此节点的具体任务..."
            />
          </Field>

          {/* 人工确认 */}
          <Field label="👤 人工确认 (humanInLoop)">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={cfg.humanInLoop ?? false}
                onChange={(e) => updateNode(node.id, { humanInLoop: e.target.checked })}
                style={{ width: 16, height: 16 }}
              />
              <span style={{ fontSize: 13, color: '#475569' }}>完成后暂停等待用户确认再继续</span>
            </label>
          </Field>

          {/* MCP 工具配置 */}
          <McpToolsSection nodeId={node.id} currentTools={cfg.mcpTools ?? []} />
        </>
      )}
    </div>
  );
}

// ===== MCP 工具配置区域 =====
function McpToolsSection({ nodeId, currentTools }: { nodeId: string; currentTools: McpToolConfig[] }) {
  const { updateNode } = useWorkflowStore();
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTool, setNewTool] = useState({ name: '', server: '', description: '' });

  // 合并预设 + 当前已有自定义工具
  const presetNames = new Set(PRESET_MCP_TOOLS.map((t) => t.server));
  const customTools = currentTools.filter((t) => !presetNames.has(t.server));

  const getToolEnabled = (server: string) =>
    currentTools.find((t) => t.server === server)?.enabled ?? false;

  const togglePreset = (tool: McpToolConfig) => {
    const enabled = !getToolEnabled(tool.server);
    const withoutThis = currentTools.filter((t) => t.server !== tool.server);
    const next = enabled ? [...withoutThis, { ...tool, enabled: true }] : withoutThis;
    updateNode(nodeId, { mcpTools: next });
  };

  const removeCustom = (server: string) => {
    updateNode(nodeId, { mcpTools: currentTools.filter((t) => t.server !== server) });
  };

  const addCustomTool = () => {
    if (!newTool.name.trim() || !newTool.server.trim()) return;
    const next = [...currentTools, { ...newTool, enabled: true }];
    updateNode(nodeId, { mcpTools: next });
    setNewTool({ name: '', server: '', description: '' });
    setShowAddForm(false);
  };

  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <label style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>🔌 MCP 工具</label>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          style={{ fontSize: 11, padding: '2px 8px', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: 4, cursor: 'pointer', color: '#475569' }}
        >
          + 自定义
        </button>
      </div>

      {/* 预设工具勾选 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {PRESET_MCP_TOOLS.map((tool) => {
          const enabled = getToolEnabled(tool.server);
          return (
            <label
              key={tool.server}
              style={{
                display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer',
                padding: '6px 8px', borderRadius: 6, border: `1px solid ${enabled ? '#bfdbfe' : '#e2e8f0'}`,
                background: enabled ? '#eff6ff' : '#f8fafc', transition: 'all 0.15s',
              }}
            >
              <input
                type="checkbox"
                checked={enabled}
                onChange={() => togglePreset(tool)}
                style={{ marginTop: 2, width: 14, height: 14, flexShrink: 0 }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#1e293b' }}>{tool.name}</div>
                <div style={{ fontSize: 10, color: '#64748b', wordBreak: 'break-all' }}>{tool.server}</div>
                <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 1 }}>{tool.description}</div>
              </div>
            </label>
          );
        })}
      </div>

      {/* 自定义工具列表 */}
      {customTools.length > 0 && (
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 10, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>自定义工具</div>
          {customTools.map((tool) => (
            <div key={tool.server} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 8px', borderRadius: 6, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#1e293b' }}>{tool.name}</div>
                <div style={{ fontSize: 10, color: '#64748b', wordBreak: 'break-all' }}>{tool.server}</div>
              </div>
              <button onClick={() => removeCustom(tool.server)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 12, color: '#ef4444', padding: 2 }}>✕</button>
            </div>
          ))}
        </div>
      )}

      {/* 自定义工具添加表单 */}
      {showAddForm && (
        <div style={{ marginTop: 8, padding: '10px 12px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: '#475569', marginBottom: 8 }}>添加自定义 MCP 工具</div>
          <input
            placeholder="名称（如 Postgres）"
            value={newTool.name}
            onChange={(e) => setNewTool({ ...newTool, name: e.target.value })}
            style={{ ...inputStyle, marginBottom: 6, fontSize: 12 }}
          />
          <input
            placeholder="服务包（如 @modelcontextprotocol/server-postgres）"
            value={newTool.server}
            onChange={(e) => setNewTool({ ...newTool, server: e.target.value })}
            style={{ ...inputStyle, marginBottom: 6, fontSize: 12 }}
          />
          <input
            placeholder="描述（可选）"
            value={newTool.description}
            onChange={(e) => setNewTool({ ...newTool, description: e.target.value })}
            style={{ ...inputStyle, marginBottom: 8, fontSize: 12 }}
          />
          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
            <button onClick={() => setShowAddForm(false)} style={{ fontSize: 12, padding: '4px 10px', border: '1px solid #e2e8f0', borderRadius: 4, cursor: 'pointer', background: '#fff', color: '#475569' }}>取消</button>
            <button onClick={addCustomTool} disabled={!newTool.name.trim() || !newTool.server.trim()} style={{ fontSize: 12, padding: '4px 10px', border: 'none', borderRadius: 4, cursor: 'pointer', background: '#3b82f6', color: '#fff', opacity: (!newTool.name.trim() || !newTool.server.trim()) ? 0.5 : 1 }}>添加</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
        {label}
      </label>
      {children}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  border: '1px solid #e2e8f0',
  borderRadius: 6,
  fontSize: 13,
  color: '#1e293b',
  background: '#fff',
  boxSizing: 'border-box',
  outline: 'none',
};

