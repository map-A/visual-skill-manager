// 自定义 React Flow 节点组件
import { useState, useRef } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import type { WorkflowNodeDef } from '../types/workflow';
import { useWorkflowStore } from '../store/workflowStore';

// 节点类型颜色
const NODE_COLORS: Record<string, string> = {
  start: '#22c55e',
  end: '#ef4444',
  'agent-node': '#3b82f6',
  condition: '#f59e0b',
  parallel: '#8b5cf6',
};

const NODE_ICONS: Record<string, string> = {
  start: '▶',
  end: '⏹',
  'agent-node': '🤖',
  condition: '◆',
  parallel: '⫴',
};

type NodeData = WorkflowNodeDef & { isSelected?: boolean };

export function AgentNodeComponent({ data, selected }: NodeProps) {
  const nodeData = data as unknown as NodeData;
  const color = NODE_COLORS[nodeData.type] ?? '#3b82f6';
  const icon = NODE_ICONS[nodeData.type] ?? '🤖';
  const isSpecial = nodeData.type === 'start' || nodeData.type === 'end';
  const { renameNode } = useWorkflowStore();

  const [editing, setEditing] = useState(false);
  const [labelValue, setLabelValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const startEdit = (e: React.MouseEvent) => {
    if (isSpecial) return;
    e.stopPropagation();
    setLabelValue(nodeData.label);
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  };

  const commitEdit = () => {
    const trimmed = labelValue.trim();
    if (trimmed && trimmed !== nodeData.label) renameNode(nodeData.id, trimmed);
    setEditing(false);
  };

  return (
    <div
      style={{
        border: `2px solid ${selected ? '#f59e0b' : color}`,
        borderRadius: isSpecial ? '50%' : '8px',
        background: selected ? '#fef3c7' : '#fff',
        minWidth: isSpecial ? 64 : 160,
        minHeight: isSpecial ? 64 : 'auto',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isSpecial ? 0 : '10px 14px',
        boxShadow: selected ? `0 0 0 3px ${color}40` : '0 2px 6px rgba(0,0,0,0.1)',
        cursor: 'pointer',
        userSelect: 'none',
        position: 'relative',
      }}
    >
      {!isSpecial && (
        <Handle type="target" position={Position.Left} style={{ background: color }} />
      )}
      {isSpecial && nodeData.type === 'end' && (
        <Handle type="target" position={Position.Left} style={{ background: color }} />
      )}

      {/* 顶部颜色条（仅非特殊节点） */}
      {!isSpecial && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 4,
            background: color,
            borderRadius: '6px 6px 0 0',
          }}
        />
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          marginTop: isSpecial ? 0 : 4,
        }}
      >
        <span style={{ fontSize: isSpecial ? 20 : 16 }}>{icon}</span>
        {editing ? (
          <input
            ref={inputRef}
            value={labelValue}
            onChange={(e) => setLabelValue(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => { if (e.key === 'Enter') commitEdit(); if (e.key === 'Escape') setEditing(false); }}
            onClick={(e) => e.stopPropagation()}
            style={{
              fontSize: 13, fontWeight: 600, color: '#1e293b', border: '2px solid #3b82f6',
              borderRadius: 4, padding: '1px 6px', outline: 'none', background: '#eff6ff',
              maxWidth: 130, minWidth: 60,
            }}
            autoFocus
          />
        ) : (
          <span
            style={{ fontWeight: 600, fontSize: 13, color: '#1e293b', whiteSpace: 'nowrap' }}
            onDoubleClick={startEdit}
            title={isSpecial ? '' : '双击重命名'}
          >
            {nodeData.label}
          </span>
        )}
      </div>

      {!isSpecial && nodeData.description && (
        <div
          style={{
            fontSize: 11,
            color: '#64748b',
            marginTop: 4,
            textAlign: 'center',
            maxWidth: 140,
            lineHeight: 1.3,
          }}
        >
          {nodeData.description}
        </div>
      )}

      {/* humanInLoop 标记 */}
      {!isSpecial && nodeData.config?.humanInLoop && (
        <div
          style={{
            position: 'absolute',
            top: -8,
            right: -8,
            background: '#f59e0b',
            color: '#fff',
            borderRadius: '50%',
            width: 18,
            height: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 10,
            fontWeight: 700,
          }}
          title="需要人工确认"
        >
          H
        </div>
      )}

      {/* skill 标记 */}
      {!isSpecial && nodeData.config?.skill && (
        <div
          style={{
            fontSize: 10,
            color: '#7c3aed',
            background: '#ede9fe',
            borderRadius: 4,
            padding: '1px 6px',
            marginTop: 4,
          }}
        >
          📦 {nodeData.config.skill.name}
        </div>
      )}

      {!isSpecial && (
        <Handle type="source" position={Position.Right} style={{ background: color }} />
      )}
      {isSpecial && nodeData.type === 'start' && (
        <Handle type="source" position={Position.Right} style={{ background: color }} />
      )}
    </div>
  );
}

export const nodeTypes = {
  start: AgentNodeComponent,
  end: AgentNodeComponent,
  'agent-node': AgentNodeComponent,
  condition: AgentNodeComponent,
  parallel: AgentNodeComponent,
};
