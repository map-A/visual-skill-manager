// 执行监控面板 — 显示活跃执行列表和详情
import { useState, useEffect, useCallback } from 'react';
import type { ExecutionSummary, ExecutionDetail } from '../types/execution';

const STATUS_API = 'http://localhost:3001';
const POLL_INTERVAL = 2000;

// 工作流节点信息（从 /workflows/:id 加载）
interface WorkflowNodeInfo {
  id: string;
  type: string;
  label?: string;
  description?: string;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60000) return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  return `${Math.floor(diff / 3600000)}h ago`;
}

function StatusBadge({ status }: { status: ExecutionSummary['status'] }) {
  const cfg = {
    running: { color: '#f59e0b', bg: '#fffbeb', label: '● 运行中' },
    completed: { color: '#22c55e', bg: '#f0fdf4', label: '✓ 已完成' },
    failed: { color: '#ef4444', bg: '#fef2f2', label: '✗ 失败' },
  }[status] ?? { color: '#94a3b8', bg: '#f1f5f9', label: status };

  return (
    <span
      style={{
        fontSize: 11,
        fontWeight: 600,
        color: cfg.color,
        background: cfg.bg,
        padding: '2px 8px',
        borderRadius: 12,
        border: `1px solid ${cfg.color}40`,
      }}
    >
      {cfg.label}
    </span>
  );
}

export function ExecutionMonitor() {
  const [executions, setExecutions] = useState<ExecutionSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ExecutionDetail | null>(null);
  const [workflowNodes, setWorkflowNodes] = useState<WorkflowNodeInfo[]>([]);
  const [connected, setConnected] = useState(false);
  const [lastPoll, setLastPoll] = useState<Date | null>(null);

  // 轮询执行列表
  const pollList = useCallback(async () => {
    try {
      const res = await fetch(`${STATUS_API}/executions`);
      const data = (await res.json()) as { executions: ExecutionSummary[] };
      setExecutions(data.executions);
      setConnected(true);
      setLastPoll(new Date());
    } catch {
      setConnected(false);
    }
  }, []);

  // 轮询选中的执行详情
  const pollDetail = useCallback(async (id: string) => {
    try {
      const res = await fetch(`${STATUS_API}/executions/${id}`);
      if (res.ok) {
        const data = (await res.json()) as ExecutionDetail;
        setDetail(data);
      }
    } catch {
      // 忽略网络错误
    }
  }, []);

  // 加载工作流完整节点列表
  const loadWorkflowNodes = useCallback(async (workflowId: string) => {
    try {
      const res = await fetch(`${STATUS_API}/workflows/${workflowId}`);
      if (res.ok) {
        const wf = await res.json() as { nodes?: WorkflowNodeInfo[] };
        const nodes = (wf.nodes ?? []).filter((n) => n.type !== 'start' && n.type !== 'end');
        setWorkflowNodes(nodes);
      }
    } catch {
      setWorkflowNodes([]);
    }
  }, []);

  useEffect(() => {
    pollList();
    const timer = setInterval(pollList, POLL_INTERVAL);
    return () => clearInterval(timer);
  }, [pollList]);

  useEffect(() => {
    if (!selectedId) return;
    pollDetail(selectedId);
    const timer = setInterval(() => pollDetail(selectedId), POLL_INTERVAL);
    return () => clearInterval(timer);
  }, [selectedId, pollDetail]);

  // 选中执行实例时加载工作流节点
  useEffect(() => {
    if (!detail) return;
    loadWorkflowNodes(detail.workflowId);
  }, [detail?.workflowId, loadWorkflowNodes]);

  return (
    <div
      style={{
        display: 'flex',
        height: '100%',
        overflow: 'hidden',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      {/* 左栏：执行实例列表 */}
      <div
        style={{
          width: 280,
          flexShrink: 0,
          borderRight: '1px solid #e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          background: '#fff',
        }}
      >
        {/* 连接状态 */}
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid #e2e8f0',
            background: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontWeight: 600, fontSize: 13, color: '#1e293b' }}>执行实例</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: connected ? '#22c55e' : '#ef4444',
                display: 'inline-block',
              }}
            />
            <span style={{ fontSize: 11, color: connected ? '#22c55e' : '#ef4444' }}>
              {connected ? '已连接' : '未连接'}
            </span>
          </div>
        </div>

        {!connected && (
          <div
            style={{
              margin: 16,
              padding: 12,
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: 8,
              fontSize: 12,
              color: '#dc2626',
            }}
          >
            无法连接状态服务器。
            <br />
            请确保 MCP Server 正在运行：
            <br />
            <code
              style={{
                fontSize: 11,
                background: '#fee2e2',
                padding: '2px 4px',
                borderRadius: 3,
                display: 'block',
                marginTop: 6,
              }}
            >
              node mcp-server/dist/index.js
            </code>
          </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 12px' }}>
          {executions.length === 0 && connected && (
            <div style={{ fontSize: 13, color: '#94a3b8', textAlign: 'center', paddingTop: 32 }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>📭</div>
              暂无执行记录
              <br />
              <span style={{ fontSize: 11 }}>在 Copilot CLI 中运行工作流后会自动出现</span>
            </div>
          )}
          {executions.map((exec) => (
            <div
              key={exec.executionId}
              onClick={() => setSelectedId(exec.executionId)}
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                marginBottom: 6,
                cursor: 'pointer',
                border: `1px solid ${selectedId === exec.executionId ? '#3b82f6' : '#e2e8f0'}`,
                background: selectedId === exec.executionId ? '#eff6ff' : '#fff',
                transition: 'all 0.15s',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 4,
                }}
              >
                <span style={{ fontWeight: 600, fontSize: 12, color: '#1e293b' }}>
                  {exec.workflowId}
                </span>
                <StatusBadge status={exec.status} />
              </div>
              <div style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>
                {exec.executionId.slice(0, 20)}…
              </div>
              <div
                style={{
                  marginTop: 6,
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 11,
                  color: '#94a3b8',
                }}
              >
                <span>✅ {exec.completedNodes.length} 节点完成</span>
                <span>{timeAgo(exec.updatedAt)}</span>
              </div>
              {/* 进度条 */}
              {exec.status === 'running' && (
                <div
                  style={{
                    marginTop: 6,
                    height: 3,
                    background: '#f1f5f9',
                    borderRadius: 2,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.min(100, (exec.completedNodes.length / 8) * 100)}%`,
                      background: '#3b82f6',
                      borderRadius: 2,
                      transition: 'width 0.5s ease',
                    }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>

        {lastPoll && (
          <div
            style={{
              padding: '8px 16px',
              borderTop: '1px solid #e2e8f0',
              fontSize: 10,
              color: '#94a3b8',
            }}
          >
            最后更新：{lastPoll.toLocaleTimeString()} · 每 {POLL_INTERVAL / 1000}s 自动刷新
          </div>
        )}
      </div>

      {/* 右栏：执行详情 + 流程图进度可视化 */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {!selectedId ? (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
            }}
          >
            <div style={{ fontSize: 48, marginBottom: 12 }}>🔍</div>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#475569' }}>选择一个执行实例</div>
            <div style={{ fontSize: 13, marginTop: 4 }}>在左侧列表中点击查看实时执行进度</div>
          </div>
        ) : detail ? (
          <ExecutionDetailView detail={detail} workflowNodes={workflowNodes} />
        ) : (
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
            }}
          >
            加载中…
          </div>
        )}
      </div>
    </div>
  );
}

function ExecutionDetailView({ detail, workflowNodes }: { detail: ExecutionDetail; workflowNodes: WorkflowNodeInfo[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* 顶部状态栏 */}
      <div
        style={{
          padding: '12px 20px',
          borderBottom: '1px solid #e2e8f0',
          background: '#f8fafc',
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          flexShrink: 0,
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>
            {detail.workflowId}
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'monospace', marginTop: 1 }}>
            {detail.executionId}
          </div>
        </div>
        <StatusBadge status={detail.status} />
        <div style={{ fontSize: 12, color: '#64748b' }}>
          ✅ {detail.completedNodes.length} 完成
          {detail.failedNodes.length > 0 && (
            <span style={{ color: '#ef4444', marginLeft: 8 }}>
              ❌ {detail.failedNodes.length} 失败
            </span>
          )}
          {workflowNodes.length > 0 && (
            <span style={{ color: '#94a3b8', marginLeft: 8 }}>
              共 {workflowNodes.length} 节点
            </span>
          )}
        </div>
      </div>

      {/* 主内容：流程图 + 日志 */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* 流程图进度可视化 */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
          <WorkflowProgressView detail={detail} workflowNodes={workflowNodes} />
        </div>

        {/* 消息日志 */}
        <div
          style={{
            width: 320,
            flexShrink: 0,
            borderLeft: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              padding: '10px 16px',
              borderBottom: '1px solid #e2e8f0',
              fontWeight: 600,
              fontSize: 12,
              color: '#475569',
              background: '#f8fafc',
            }}
          >
            📋 执行日志
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '8px 16px' }}>
            {[...detail.messages].reverse().map((msg, i) => (
              <div
                key={i}
                style={{
                  marginBottom: 10,
                  padding: '8px 10px',
                  borderRadius: 6,
                  background:
                    msg.from === 'system'
                      ? '#f1f5f9'
                      : msg.from === 'user'
                      ? '#eff6ff'
                      : '#f0fdf4',
                  fontSize: 12,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 3,
                  }}
                >
                  <span
                    style={{
                      fontWeight: 600,
                      color:
                        msg.from === 'system'
                          ? '#64748b'
                          : msg.from === 'user'
                          ? '#3b82f6'
                          : '#16a34a',
                      fontSize: 10,
                      textTransform: 'uppercase',
                    }}
                  >
                    {msg.from === 'system' ? '⚙ 系统' : msg.from === 'user' ? '👤 用户' : '🤖 Agent'}
                  </span>
                  <span style={{ fontSize: 10, color: '#94a3b8' }}>
                    {new Date(msg.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div style={{ color: '#1e293b', lineHeight: 1.4 }}>{msg.content}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// 水平流程图 — 三态：已完成（绿）、进行中（橙脉冲）、待执行（灰）
function WorkflowProgressView({ detail, workflowNodes }: { detail: ExecutionDetail; workflowNodes: WorkflowNodeInfo[] }) {
  // 构建三态节点列表：使用完整工作流节点，fallback 到从执行数据推断
  const buildNodeList = (): Array<{ id: string; label: string; status: 'completed' | 'current' | 'pending' }> => {
    if (workflowNodes.length > 0) {
      return workflowNodes.map((n) => {
        const label = n.label || n.id;
        if (detail.completedNodes.includes(n.id)) return { id: n.id, label, status: 'completed' };
        if (n.id === detail.currentNodeId) return { id: n.id, label, status: 'current' };
        return { id: n.id, label, status: 'pending' };
      });
    }
    // fallback: 只显示已知节点
    return [
      ...detail.completedNodes.map((id) => ({ id, label: id, status: 'completed' as const })),
      ...(detail.currentNodeId && !detail.completedNodes.includes(detail.currentNodeId)
        ? [{ id: detail.currentNodeId, label: detail.currentNodeId, status: 'current' as const }]
        : []),
    ];
  };

  const nodes = buildNodeList();
  const total = nodes.length;
  const done = nodes.filter((n) => n.status === 'completed').length;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>工作流执行进度</div>
        {total > 0 && (
          <div style={{ fontSize: 12, color: '#64748b' }}>
            {done} / {total} 节点 · {progress}%
          </div>
        )}
      </div>

      {/* 总进度条 */}
      {total > 0 && (
        <div style={{ height: 6, background: '#e2e8f0', borderRadius: 3, marginBottom: 20, overflow: 'hidden' }}>
          <div
            style={{
              height: '100%',
              width: `${progress}%`,
              background: detail.status === 'completed' ? '#22c55e' : '#3b82f6',
              borderRadius: 3,
              transition: 'width 0.5s ease',
            }}
          />
        </div>
      )}

      {/* 横向节点链 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: 0,
          marginBottom: 24,
        }}
      >
        {nodes.map((n, idx) => {
          const isCurrent = n.status === 'current';
          const isCompleted = n.status === 'completed';
          const isPending = n.status === 'pending';
          return (
            <div key={n.id} style={{ display: 'flex', alignItems: 'center' }}>
              {/* 节点卡片 */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: `2px solid ${isCurrent ? '#f59e0b' : isCompleted ? '#22c55e' : '#d1d5db'}`,
                  background: isCurrent ? '#fffbeb' : isCompleted ? '#f0fdf4' : '#f9fafb',
                  minWidth: 90,
                  maxWidth: 110,
                  boxShadow: isCurrent ? '0 0 0 4px #fef3c780' : 'none',
                  opacity: isPending ? 0.6 : 1,
                  animation: isCurrent ? 'nodePulse 1.5s ease-in-out infinite' : 'none',
                  transition: 'all 0.3s',
                }}
              >
                <span style={{ fontSize: 18, marginBottom: 4 }}>
                  {isCurrent ? '🔄' : isCompleted ? '✅' : '⬜'}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: isPending ? '#9ca3af' : '#1e293b',
                    textAlign: 'center',
                    wordBreak: 'break-all',
                    lineHeight: 1.3,
                  }}
                >
                  {n.label}
                </span>
                {isCompleted && detail.nodeOutputs[n.id] && (
                  <span style={{ fontSize: 9, color: '#22c55e', marginTop: 3 }}>
                    {new Date(detail.nodeOutputs[n.id].completedAt).toLocaleTimeString()}
                  </span>
                )}
                {isCurrent && (
                  <span style={{ fontSize: 9, color: '#f59e0b', marginTop: 3, fontWeight: 600 }}>
                    进行中…
                  </span>
                )}
              </div>

              {/* 连接箭头（除最后一个）*/}
              {idx < nodes.length - 1 && (
                <div
                  style={{
                    width: 24,
                    height: 2,
                    background: isCompleted ? '#22c55e' : '#d1d5db',
                    position: 'relative',
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      right: -5,
                      top: -4,
                      borderLeft: `7px solid ${isCompleted ? '#22c55e' : '#d1d5db'}`,
                      borderTop: '4px solid transparent',
                      borderBottom: '4px solid transparent',
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 节点输出详情卡片 */}
      {Object.keys(detail.nodeOutputs).length > 0 && (
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 10 }}>
            节点输出摘要
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {Object.entries(detail.nodeOutputs).map(([nodeId, out]) => {
              const nodeInfo = workflowNodes.find((n) => n.id === nodeId);
              const displayName = nodeInfo?.label || nodeId;
              return (
                <div
                  key={nodeId}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 8,
                    border: '1px solid #e2e8f0',
                    background: '#fff',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: 4,
                    }}
                  >
                    <span style={{ fontWeight: 600, fontSize: 12, color: '#1e293b' }}>
                      ✅ {displayName}
                    </span>
                    <span style={{ fontSize: 10, color: '#94a3b8' }}>
                      {new Date(out.completedAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <pre
                    style={{
                      margin: 0,
                      fontSize: 11,
                      color: '#475569',
                      background: '#f8fafc',
                      padding: '6px 8px',
                      borderRadius: 4,
                      overflow: 'auto',
                      maxHeight: 80,
                      fontFamily: 'monospace',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {JSON.stringify(out.output, null, 2).slice(0, 3000)}
                    {JSON.stringify(out.output).length > 3000 ? '\n…（已截断）' : ''}
                  </pre>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <style>{`
        @keyframes nodePulse {
          0%, 100% { box-shadow: 0 0 0 4px #fef3c780; }
          50% { box-shadow: 0 0 0 10px #fef3c730; }
        }
      `}</style>
    </div>
  );
}
