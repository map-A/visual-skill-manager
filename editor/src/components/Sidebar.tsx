// 左侧边栏：预设工作流列表 + 节点拖拽库 + 技能包浏览（支持从 GitHub 添加和自定义）
import { useState } from 'react';
import { useWorkflowStore } from '../store/workflowStore';
import { PRESET_WORKFLOWS } from '../data/presetWorkflows';
import { PRESET_SKILLS } from '../data/skills';
import type { SkillPack } from '../types/workflow';

type Tab = 'workflows' | 'nodes' | 'skills';

// ===== 新建工作流 Modal =====
function NewWorkflowModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const { newWorkflow } = useWorkflowStore();

  const handleCreate = () => {
    if (!name.trim()) return;
    newWorkflow(name.trim(), description.trim());
    onClose();
  };

  return (
    <ModalOverlay onClose={onClose}>
      <ModalBox title="新建工作流" onClose={onClose}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <FieldLabel>工作流名称 *</FieldLabel>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：数据分析流程"
              style={inputStyle}
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            />
          </div>
          <div>
            <FieldLabel>描述（可选）</FieldLabel>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="简述此工作流的用途..."
              style={{ ...inputStyle, resize: 'vertical', minHeight: 64 }}
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
          <ActionButton onClick={onClose} label="取消" />
          <ActionButton onClick={handleCreate} label="创建" primary disabled={!name.trim()} />
        </div>
      </ModalBox>
    </ModalOverlay>
  );
}


const PRESET_NODES = [
  { type: 'agent-node' as const, label: '需求分析', icon: '📋', description: '分析用户需求', skill: 'requirements-analysis' },
  { type: 'agent-node' as const, label: '架构设计', icon: '🏗️', description: '设计系统架构', skill: 'architecture-design' },
  { type: 'agent-node' as const, label: '代码实现', icon: '💻', description: '编写功能代码', skill: 'code-implementation' },
  { type: 'agent-node' as const, label: '质量测试', icon: '🧪', description: '测试功能正确性', skill: 'qa-testing' },
  { type: 'agent-node' as const, label: '代码审查', icon: '🔍', description: '审查代码质量', skill: 'code-review' },
  { type: 'agent-node' as const, label: '交付', icon: '📦', description: '整理交付产物', skill: 'delivery' },
  { type: 'agent-node' as const, label: '自定义节点', icon: '⚙️', description: '自行配置指令', skill: undefined },
];

// ===== GitHub 添加技能包 Modal =====
function GitHubSkillModal({ onClose }: { onClose: () => void }) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { addCustomSkill } = useWorkflowStore();

  /** 将 GitHub 页面 URL 转换为 raw content URL */
  function toRawUrl(input: string): string {
    // 支持格式：
    // https://github.com/owner/repo/blob/branch/path/SKILL.md
    // https://raw.githubusercontent.com/...
    if (input.includes('raw.githubusercontent.com')) return input;
    const m = input.match(/github\.com\/([^/]+\/[^/]+)\/blob\/(.+)/);
    if (m) return `https://raw.githubusercontent.com/${m[1]}/${m[2]}`;
    return input;
  }

  async function handleFetch() {
    setError('');
    setLoading(true);
    try {
      const rawUrl = toRawUrl(url.trim());
      const res = await fetch(rawUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const content = await res.text();

      // 从 SKILL.md 中解析 name 和 description（YAML frontmatter）
      const nameMatch = content.match(/^name:\s*(.+)$/m);
      const descMatch = content.match(/^description:\s*\|?\s*\n([\s\S]+?)(?=\n\w|$)/m);
      const name = nameMatch ? nameMatch[1].trim() : rawUrl.split('/').pop()?.replace('.md', '') ?? 'unknown';
      const description = descMatch
        ? descMatch[1].replace(/^\s+/gm, '').trim().slice(0, 120)
        : '从 GitHub 导入的技能包';

      addCustomSkill({
        name,
        description,
        category: 'GitHub',
        icon: '🌐',
        source: 'github',
        githubUrl: url.trim(),
        content,
      });
      onClose();
    } catch (e) {
      setError(`获取失败：${(e as Error).message}。请检查 URL 或网络连接。`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ModalOverlay onClose={onClose}>
      <ModalBox title="从 GitHub 添加技能包" onClose={onClose}>
        <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 12px' }}>
          输入 GitHub 上 SKILL.md 文件的 URL（支持页面 URL 或 raw URL）
        </p>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://github.com/owner/repo/blob/main/skills/my-skill/SKILL.md"
          style={inputStyle}
          onKeyDown={(e) => e.key === 'Enter' && handleFetch()}
          autoFocus
        />
        {error && <p style={{ fontSize: 12, color: '#ef4444', margin: '8px 0 0' }}>{error}</p>}
        <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
          <ActionButton onClick={onClose} label="取消" />
          <ActionButton onClick={handleFetch} label={loading ? '获取中…' : '添加'} primary disabled={!url.trim() || loading} />
        </div>
      </ModalBox>
    </ModalOverlay>
  );
}

// ===== 自定义技能包 Modal =====
function CustomSkillModal({ onClose, initial }: { onClose: () => void; initial?: SkillPack }) {
  const [form, setForm] = useState({
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    category: initial?.category ?? '自定义',
    icon: initial?.icon ?? '🔧',
    content: initial?.content ?? '',
  });
  const { addCustomSkill } = useWorkflowStore();

  function handleSave() {
    if (!form.name.trim()) return;
    addCustomSkill({ ...form, source: 'custom' });
    onClose();
  }

  return (
    <ModalOverlay onClose={onClose}>
      <ModalBox title={initial ? '编辑技能包' : '创建自定义技能包'} onClose={onClose} wide>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ flex: 1 }}>
              <FieldLabel>名称 *</FieldLabel>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={inputStyle} placeholder="my-skill" />
            </div>
            <div style={{ width: 80 }}>
              <FieldLabel>图标</FieldLabel>
              <input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} style={{ ...inputStyle, textAlign: 'center', fontSize: 20 }} maxLength={4} />
            </div>
          </div>
          <div>
            <FieldLabel>分类</FieldLabel>
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} style={inputStyle} placeholder="分析 / 开发 / 测试…" />
          </div>
          <div>
            <FieldLabel>描述</FieldLabel>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} style={{ ...inputStyle, resize: 'vertical', minHeight: 60 }} placeholder="简述此技能包的功能" />
          </div>
          <div>
            <FieldLabel>SKILL.md 内容（可选）</FieldLabel>
            <textarea
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              style={{ ...inputStyle, resize: 'vertical', minHeight: 120, fontFamily: 'monospace', fontSize: 12 }}
              placeholder={'---\nname: my-skill\ndescription: |\n  技能包描述\n---\n\n## 步骤\n\n1. 第一步\n2. 第二步'}
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
          <ActionButton onClick={onClose} label="取消" />
          <ActionButton onClick={handleSave} label="保存" primary disabled={!form.name.trim()} />
        </div>
      </ModalBox>
    </ModalOverlay>
  );
}

// ===== Sidebar =====
export function Sidebar() {
  const [activeTab, setActiveTab] = useState<Tab>('workflows');
  const [showGitHubModal, setShowGitHubModal] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [showNewWorkflowModal, setShowNewWorkflowModal] = useState(false);
  const [editingSkill, setEditingSkill] = useState<SkillPack | undefined>();
  const { loadPreset, workflow, loadUserWorkflow, deleteUserWorkflow, savedWorkflows, customSkills, deleteCustomSkill, syncSkillToDisk } = useWorkflowStore();

  const allSkills: SkillPack[] = [
    ...PRESET_SKILLS.map((s) => ({ ...s, source: 'preset' as const })),
    ...customSkills,
  ];

  const tabs: { id: Tab; label: string }[] = [
    { id: 'workflows', label: '工作流' },
    { id: 'nodes', label: '节点库' },
    { id: 'skills', label: '技能包' },
  ];

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#fff', borderRight: '1px solid #e2e8f0' }}>
        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setActiveTab(t.id)} style={{
              flex: 1, padding: '10px 4px', border: 'none',
              borderBottom: activeTab === t.id ? '2px solid #3b82f6' : '2px solid transparent',
              background: 'transparent',
              color: activeTab === t.id ? '#3b82f6' : '#64748b',
              fontWeight: activeTab === t.id ? 600 : 400,
              fontSize: 12, cursor: 'pointer',
            }}>
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>
          {/* 预设工作流列表 */}
          {activeTab === 'workflows' && (
            <>
              <button onClick={() => setShowNewWorkflowModal(true)} style={primaryBtnStyle}>+ 新建工作流</button>

              {/* 我的工作流 */}
              {savedWorkflows.length > 0 && (
                <>
                  <div style={sectionLabel}>我的工作流 ({savedWorkflows.length})</div>
                  {savedWorkflows.map((wf) => (
                    <div key={wf.id} style={{
                      padding: '10px 12px', border: `1px solid ${workflow.id === wf.id ? '#3b82f6' : '#e2e8f0'}`,
                      borderRadius: 8, marginBottom: 8, background: workflow.id === wf.id ? '#eff6ff' : '#fff',
                      transition: 'all 0.15s',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                        <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => loadUserWorkflow(wf.id)}>
                          <div style={{ fontWeight: 600, fontSize: 13, color: '#1e293b', marginBottom: 2 }}>{wf.name}</div>
                          {wf.description && <div style={{ fontSize: 11, color: '#64748b' }}>{wf.description}</div>}
                          <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 3 }}>{wf.nodes.length} 节点</div>
                        </div>
                        <button
                          onClick={() => { if (confirm(`删除"${wf.name}"？`)) deleteUserWorkflow(wf.id); }}
                          title="删除"
                          style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 13, color: '#ef4444', padding: 2, flexShrink: 0 }}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))}
                  <div style={{ height: 1, background: '#e2e8f0', margin: '8px 0 12px' }} />
                </>
              )}

              <div style={sectionLabel}>预设工作流</div>
              {PRESET_WORKFLOWS.map((wf) => (
                <div key={wf.id} onClick={() => loadPreset(wf.id)} style={{
                  padding: '10px 12px', border: `1px solid ${workflow.id === wf.id ? '#3b82f6' : '#e2e8f0'}`,
                  borderRadius: 8, marginBottom: 8, cursor: 'pointer',
                  background: workflow.id === wf.id ? '#eff6ff' : '#fff', transition: 'all 0.15s',
                }}>
                  <div style={{ fontWeight: 600, fontSize: 13, color: '#1e293b', marginBottom: 2 }}>{wf.name}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{wf.description}</div>
                  <div style={{ marginTop: 6, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {wf.tags.map((t) => (
                      <span key={t} style={{ fontSize: 10, padding: '1px 6px', background: '#f1f5f9', borderRadius: 4, color: '#475569' }}>{t}</span>
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}

          {/* 节点库 */}
          {activeTab === 'nodes' && (
            <>
              <div style={{ ...sectionLabel, marginBottom: 4 }}>拖拽到画布 或 点击添加</div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 10 }}>
                💡 拖拽节点卡片到画布精确放置位置
              </div>
              {PRESET_NODES.map((n, i) => (
                <div
                  key={i}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/reactflow-node', JSON.stringify(n));
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => window.dispatchEvent(new CustomEvent('workflow:add-node', { detail: n }))}
                  style={{ ...nodeCardStyle, cursor: 'grab' }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLDivElement).style.background = '#f0f9ff')}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLDivElement).style.background = '#fff')}
                >
                  <span style={{ fontSize: 20 }}>{n.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, color: '#1e293b' }}>{n.label}</div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>{n.description}</div>
                  </div>
                  <span style={{ fontSize: 10, color: '#cbd5e1' }}>⠿</span>
                </div>
              ))}
            </>
          )}

          {/* 技能包浏览 */}
          {activeTab === 'skills' && (
            <>
              {/* 操作按钮 */}
              <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
                <button onClick={() => setShowGitHubModal(true)} style={{ ...primaryBtnStyle, flex: 1, fontSize: 11, padding: '7px 8px', marginBottom: 0 }}>
                  🌐 从 GitHub 添加
                </button>
                <button onClick={() => { setEditingSkill(undefined); setShowCustomModal(true); }} style={{ ...primaryBtnStyle, flex: 1, fontSize: 11, padding: '7px 8px', marginBottom: 0, background: '#7c3aed' }}>
                  ✏️ 创建技能包
                </button>
              </div>

              {/* 自定义技能包 */}
              {customSkills.length > 0 && (
                <>
                  <div style={sectionLabel}>自定义技能包 ({customSkills.length})</div>
                  {customSkills.map((s) => (
                    <SkillCard
                      key={s.name}
                      skill={s}
                      onDelete={() => deleteCustomSkill(s.name)}
                      onEdit={() => { setEditingSkill(s); setShowCustomModal(true); }}
                      onSync={s.content ? () => syncSkillToDisk(s) : undefined}
                    />
                  ))}
                  <div style={{ height: 1, background: '#e2e8f0', margin: '12px 0' }} />
                </>
              )}

              {/* 预设技能包 */}
              <div style={sectionLabel}>内置技能包</div>
              {allSkills.filter((s) => s.source === 'preset' || !s.source).map((s) => (
                <SkillCard key={s.name} skill={s} />
              ))}
            </>
          )}
        </div>
      </div>

      {/* Modals */}
      {showGitHubModal && <GitHubSkillModal onClose={() => setShowGitHubModal(false)} />}
      {showCustomModal && (
        <CustomSkillModal
          key={editingSkill?.name ?? 'new'}
          initial={editingSkill}
          onClose={() => { setShowCustomModal(false); setEditingSkill(undefined); }}
        />
      )}
      {showNewWorkflowModal && <NewWorkflowModal onClose={() => setShowNewWorkflowModal(false)} />}
    </>
  );
}

// ===== 技能包卡片 =====
function SkillCard({ skill, onDelete, onEdit, onSync }: { skill: SkillPack; onDelete?: () => void; onEdit?: () => void; onSync?: () => void }) {
  const [syncing, setSyncing] = useState(false);
  const [syncDone, setSyncDone] = useState(false);
  const isCustom = skill.source === 'github' || skill.source === 'custom';

  async function handleSync() {
    if (!onSync) return;
    setSyncing(true);
    setSyncDone(false);
    await onSync();
    setSyncing(false);
    setSyncDone(true);
    setTimeout(() => setSyncDone(false), 2000);
  }

  return (
    <div style={{ padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 8, background: '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 4 }}>
        <span style={{ fontSize: 18, flexShrink: 0 }}>{skill.icon}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 13, color: '#1e293b', wordBreak: 'break-all' }}>{skill.name}</div>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
            <span style={{ fontSize: 10, padding: '1px 6px', background: '#f1f5f9', borderRadius: 4, color: '#7c3aed' }}>{skill.category}</span>
            {skill.source === 'github' && <span style={{ fontSize: 10, padding: '1px 6px', background: '#ecfdf5', borderRadius: 4, color: '#059669' }}>GitHub</span>}
            {skill.source === 'custom' && <span style={{ fontSize: 10, padding: '1px 6px', background: '#eff6ff', borderRadius: 4, color: '#3b82f6' }}>自定义</span>}
          </div>
        </div>
        {isCustom && (
          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            {onSync && (
              <button onClick={handleSync} title="同步到 MCP Server 磁盘" style={iconBtnStyle}>
                {syncing ? '⏳' : syncDone ? '✅' : '📤'}
              </button>
            )}
            {onEdit && (
              <button onClick={onEdit} title="编辑" style={iconBtnStyle}>✏️</button>
            )}
            {onDelete && (
              <button onClick={onDelete} title="删除" style={{ ...iconBtnStyle, color: '#ef4444' }}>🗑️</button>
            )}
          </div>
        )}
      </div>
      <div style={{ fontSize: 11, color: '#64748b' }}>{skill.description}</div>
      {skill.githubUrl && (
        <a href={skill.githubUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 10, color: '#3b82f6', marginTop: 4, display: 'block', wordBreak: 'break-all' }}>
          {skill.githubUrl}
        </a>
      )}
    </div>
  );
}

// ===== 共享 UI 组件 =====

function ModalOverlay({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      {children}
    </div>
  );
}

function ModalBox({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{ background: '#fff', borderRadius: 12, padding: 24, width: wide ? 520 : 400, maxWidth: '90vw', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h3 style={{ margin: 0, fontSize: 16, color: '#1e293b' }}>{title}</h3>
        <button onClick={onClose} style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 18, color: '#94a3b8' }}>✕</button>
      </div>
      {children}
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>{children}</div>;
}

function ActionButton({ onClick, label, primary, disabled }: { onClick: () => void; label: string; primary?: boolean; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: '8px 18px', border: 'none', borderRadius: 8, cursor: disabled ? 'not-allowed' : 'pointer',
        background: disabled ? '#e2e8f0' : (primary ? '#3b82f6' : '#f1f5f9'),
        color: disabled ? '#94a3b8' : (primary ? '#fff' : '#475569'),
        fontWeight: primary ? 600 : 400, fontSize: 13,
      }}
    >
      {label}
    </button>
  );
}

// ===== 样式常量 =====
const inputStyle: React.CSSProperties = {
  width: '100%', padding: '8px 10px', border: '1px solid #e2e8f0', borderRadius: 8,
  fontSize: 13, outline: 'none', boxSizing: 'border-box', color: '#1e293b',
};
const primaryBtnStyle: React.CSSProperties = {
  width: '100%', padding: '8px 12px', background: '#3b82f6', color: '#fff',
  border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600, marginBottom: 12,
};
const sectionLabel: React.CSSProperties = {
  fontSize: 11, color: '#94a3b8', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em',
};
const nodeCardStyle: React.CSSProperties = {
  padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 8,
  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, background: '#fff', transition: 'background 0.15s',
};
const iconBtnStyle: React.CSSProperties = {
  border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 14, padding: 2, borderRadius: 4,
};
