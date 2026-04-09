// 顶部工具栏：导入/导出、工作流信息、撤销/重做
import { useRef, useState } from 'react';
import { useWorkflowStore } from '../store/workflowStore';

export function Toolbar() {
  const { workflow, exportWorkflow, importWorkflow, undo, redo, canUndo, canRedo, saveCurrentWorkflow, renameCurrentWorkflow, deployWorkflow } = useWorkflowStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState('');
  const [saved, setSaved] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [deployResult, setDeployResult] = useState<{ ok: boolean; message: string } | null>(null);

  const handleExport = () => {
    const json = exportWorkflow();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = workflow.name.replace(/[^a-z0-9\u4e00-\u9fa5_-]/gi, '-').toLowerCase();
    a.download = `${safeName}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => importWorkflow(ev.target?.result as string);
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(exportWorkflow()).then(() => alert('已复制到剪贴板'));
  };

  const handleSave = () => {
    saveCurrentWorkflow();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleDeploy = async () => {
    setDeploying(true);
    setDeployResult(null);
    const result = await deployWorkflow();
    setDeploying(false);
    setDeployResult(result);
    setTimeout(() => setDeployResult(null), 4000);
  };

  const startEditName = () => {
    setNameValue(workflow.name);
    setEditingName(true);
  };

  const commitName = () => {
    if (nameValue.trim()) renameCurrentWorkflow(nameValue.trim());
    setEditingName(false);
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', padding: '0 20px', height: 52, flex: 1, gap: 16 }}>
      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 20 }}>🔄</span>
        <span style={{ fontWeight: 700, color: '#fff', fontSize: 15 }}>工作流编辑器</span>
      </div>

      {/* 当前工作流名称（可编辑） */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, marginLeft: 24 }}>
        {editingName ? (
          <input
            value={nameValue}
            onChange={(e) => setNameValue(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => { if (e.key === 'Enter') commitName(); if (e.key === 'Escape') setEditingName(false); }}
            autoFocus
            style={{
              background: '#1e293b', color: '#fff', border: '1px solid #3b82f6',
              borderRadius: 4, padding: '2px 8px', fontSize: 14, fontWeight: 600, outline: 'none', minWidth: 180,
            }}
          />
        ) : (
          <span
            onClick={startEditName}
            title="点击重命名"
            style={{ fontWeight: 600, color: '#e2e8f0', fontSize: 14, cursor: 'text', borderBottom: '1px dashed #475569', paddingBottom: 1 }}
          >
            {workflow.name}
          </span>
        )}
        <span style={{ fontSize: 11, padding: '2px 8px', background: '#334155', color: '#94a3b8', borderRadius: 4 }}>
          {workflow.nodes.length} 节点
        </span>
        <span style={{ fontSize: 11, padding: '2px 8px', background: '#334155', color: '#94a3b8', borderRadius: 4 }}>
          {workflow.category}
        </span>
      </div>

      {/* 操作按钮 */}
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        {/* 撤销/重做 */}
        <div style={{ display: 'flex', gap: 2, marginRight: 6 }}>
          <IconButton onClick={undo} disabled={!canUndo()} title="撤销 (Ctrl+Z)" icon="↩" />
          <IconButton onClick={redo} disabled={!canRedo()} title="重做 (Ctrl+Y)" icon="↪" />
        </div>
        <input ref={fileInputRef} type="file" accept=".json" onChange={handleImport} style={{ display: 'none' }} />
        <FormatButton />
        <ToolbarButton onClick={() => fileInputRef.current?.click()} icon="📂" label="导入" />
        <ToolbarButton onClick={handleSave} icon={saved ? '✅' : '💾'} label={saved ? '已保存' : '保存'} />
        <ToolbarButton onClick={handleExport} icon="⬇️" label="导出" primary />
        <ToolbarButton onClick={handleCopy} icon="📋" label="复制" />
        <ToolbarButton
          onClick={handleDeploy}
          icon={deploying ? '⏳' : deployResult ? (deployResult.ok ? '✅' : '❌') : '🚀'}
          label={deploying ? '部署中…' : deployResult ? (deployResult.ok ? '已部署' : '失败') : '部署'}
          primary
          title="部署到 MCP Server，让 Copilot CLI 可以使用此工作流"
        />
        {deployResult && (
          <span style={{
            fontSize: 11, padding: '3px 8px', borderRadius: 6,
            background: deployResult.ok ? '#f0fdf4' : '#fef2f2',
            color: deployResult.ok ? '#16a34a' : '#dc2626',
            border: `1px solid ${deployResult.ok ? '#bbf7d0' : '#fecaca'}`,
            maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {deployResult.message}
          </span>
        )}
      </div>
    </div>
  );
}

function FormatButton() {
  const isMac = typeof navigator !== 'undefined' && navigator.platform.includes('Mac');
  const shortcut = isMac ? '⌘⇧F' : 'Ctrl+Shift+F';
  return (
    <button
      onClick={() => window.dispatchEvent(new Event('workflow:format'))}
      title={`整理布局 (${shortcut})`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1,
        padding: '4px 12px',
        background: '#1e3a5f',
        color: '#93c5fd',
        border: '1px solid #1e40af',
        borderRadius: 6,
        cursor: 'pointer',
        lineHeight: 1.2,
      }}
    >
      <span style={{ fontSize: 13 }}>⚡ 整理布局</span>
      <span style={{ fontSize: 9, opacity: 0.7 }}>{shortcut}</span>
    </button>
  );
}

function IconButton({
  onClick,
  disabled,
  title,
  icon,
}: {
  onClick: () => void;
  disabled: boolean;
  title: string;
  icon: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={{
        width: 32,
        height: 32,
        border: 'none',
        borderRadius: 6,
        background: disabled ? '#1e293b' : '#334155',
        color: disabled ? '#475569' : '#e2e8f0',
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontSize: 16,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'background 0.15s',
      }}
    >
      {icon}
    </button>
  );
}

function ToolbarButton({
  onClick,
  icon,
  label,
  primary,
  title,
}: {
  onClick: () => void;
  icon: string;
  label: string;
  primary?: boolean;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '6px 14px',
        background: primary ? '#3b82f6' : '#334155',
        color: '#fff',
        border: 'none',
        borderRadius: 6,
        cursor: 'pointer',
        fontSize: 13,
        fontWeight: primary ? 600 : 400,
      }}
    >
      <span>{icon}</span>
      <span>{label}</span>
    </button>
  );
}
