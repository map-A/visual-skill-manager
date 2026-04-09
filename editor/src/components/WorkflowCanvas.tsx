// 工作流画布（React Flow）
import { useCallback, useEffect, useRef } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  ReactFlowProvider,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Connection,
  type Node,
  type Edge,
  type EdgeChange,
  type NodeChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useWorkflowStore } from '../store/workflowStore';
import { nodeTypes } from './NodeTypes';
import type { WorkflowNodeDef, WorkflowEdgeDef } from '../types/workflow';

// 将工作流节点转换为 React Flow Node 格式
function toFlowNodes(nodes: WorkflowNodeDef[], selectedId: string | null): Node[] {
  return nodes.map((n) => ({
    id: n.id,
    type: n.type,
    position: n.position,
    data: n as unknown as Record<string, unknown>,
    selected: n.id === selectedId,
  }));
}

// 将工作流边转换为 React Flow Edge 格式
function toFlowEdges(edges: WorkflowEdgeDef[]): Edge[] {
  return edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    label: e.label,
    animated: true,
    style: { stroke: '#94a3b8', strokeWidth: 2 },
  }));
}

// 自动布局算法：拓扑排序 → 按层分配位置（从左到右）
function computeAutoLayout(
  nodes: WorkflowNodeDef[],
  edges: WorkflowEdgeDef[]
): Record<string, { x: number; y: number }> {
  const NODE_W = 220, NODE_H = 120, H_GAP = 100, V_GAP = 40;

  const outEdges = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  nodes.forEach((n) => { outEdges.set(n.id, []); inDegree.set(n.id, 0); });
  edges.forEach((e) => {
    outEdges.get(e.source)?.push(e.target);
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
  });

  // BFS 分配层级（取最长路径作为层级，确保连接正确）
  const level = new Map<string, number>();
  const queue: string[] = [];
  nodes.forEach((n) => {
    if ((inDegree.get(n.id) ?? 0) === 0) {
      queue.push(n.id);
      level.set(n.id, 0);
    }
  });
  let i = 0;
  while (i < queue.length) {
    const id = queue[i++];
    for (const next of (outEdges.get(id) ?? [])) {
      const newLv = (level.get(id) ?? 0) + 1;
      if (newLv > (level.get(next) ?? -1)) {
        level.set(next, newLv);
        queue.push(next);
      }
    }
  }
  // 孤立节点归入第 0 层
  nodes.forEach((n) => { if (!level.has(n.id)) level.set(n.id, 0); });

  // 按层分组
  const groups = new Map<number, string[]>();
  level.forEach((lv, id) => {
    if (!groups.has(lv)) groups.set(lv, []);
    groups.get(lv)!.push(id);
  });

  // 计算各节点位置
  const positions: Record<string, { x: number; y: number }> = {};
  groups.forEach((ids, lv) => {
    const totalH = ids.length * NODE_H + Math.max(0, ids.length - 1) * V_GAP;
    ids.forEach((id, idx) => {
      positions[id] = {
        x: lv * (NODE_W + H_GAP),
        y: -totalH / 2 + idx * (NODE_H + V_GAP),
      };
    });
  });
  return positions;
}

// 创建节点模板（侧边栏拖拽/点击复用）
function makeNodeFromTemplate(
  template: { type: 'agent-node'; label: string; description: string; skill?: string },
  position: { x: number; y: number }
): WorkflowNodeDef {
  return {
    id: `node-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    type: template.type,
    label: template.label,
    description: template.description,
    position,
    config: {
      agent: { model: 'claude-sonnet-4.6', temperature: 0.2 },
      skill: template.skill ? { name: template.skill, path: template.skill } : undefined,
      instruction: `请完成"${template.label}"任务。`,
      humanInLoop: false,
    },
  };
}

// ===== 内部画布组件（可以使用 useReactFlow）=====
function CanvasInner() {
  const {
    workflow, selectedNodeId, selectNode,
    updateNodePosition, updateNodePositions, updateEdges, addNode,
    undo, redo, canUndo, canRedo,
  } = useWorkflowStore();
  const reactFlow = useReactFlow();
  const canvasRef = useRef<HTMLDivElement>(null);

  const [flowNodes, setFlowNodes, onNodesChange] = useNodesState(
    toFlowNodes(workflow.nodes, selectedNodeId)
  );
  const [flowEdges, setFlowEdges, onEdgesChange] = useEdgesState(
    toFlowEdges(workflow.edges)
  );

  // store → React Flow 单向同步（只在外部数据变化时更新）
  useEffect(() => {
    setFlowNodes(toFlowNodes(workflow.nodes, selectedNodeId));
  }, [workflow.nodes, selectedNodeId, setFlowNodes]);

  useEffect(() => {
    setFlowEdges(toFlowEdges(workflow.edges));
  }, [workflow.edges, setFlowEdges]);

  // ── 格式化布局 ──────────────────────────────────────────
  const handleFormat = useCallback(() => {
    const positions = computeAutoLayout(workflow.nodes, workflow.edges);
    updateNodePositions(positions);
    setTimeout(() => reactFlow.fitView({ padding: 0.15, duration: 400 }), 50);
  }, [workflow.nodes, workflow.edges, updateNodePositions, reactFlow]);

  // ── 键盘快捷键 ──────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const isMac = navigator.platform.includes('Mac');
      const mod = isMac ? e.metaKey : e.ctrlKey;
      if (!mod) return;
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'z' && !e.shiftKey) { e.preventDefault(); if (canUndo()) undo(); }
      else if (e.key === 'y' || (e.key === 'z' && e.shiftKey)) { e.preventDefault(); if (canRedo()) redo(); }
      else if ((e.key === 'f' || e.key === 'F') && e.shiftKey) { e.preventDefault(); handleFormat(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undo, redo, canUndo, canRedo, handleFormat]);

  // ── 监听工具栏的格式化事件 ──────────────────────────────
  useEffect(() => {
    const handler = () => handleFormat();
    window.addEventListener('workflow:format', handler);
    return () => window.removeEventListener('workflow:format', handler);
  }, [handleFormat]);

  // ── 监听侧边栏点击添加节点事件（放置在可见区域中心）──────
  useEffect(() => {
    const handler = (e: Event) => {
      const template = (e as CustomEvent<{ type: 'agent-node'; label: string; description: string; skill?: string }>).detail;
      const viewport = reactFlow.getViewport();
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      // 可见区域中心转换为流坐标
      const cx = (rect.width / 2 - viewport.x) / viewport.zoom;
      const cy = (rect.height / 2 - viewport.y) / viewport.zoom;
      // 小幅随机偏移，避免多次添加时节点完全重叠
      const jitter = () => (Math.random() - 0.5) * 100;
      addNode(makeNodeFromTemplate(template, { x: cx + jitter(), y: cy + jitter() }));
    };
    window.addEventListener('workflow:add-node', handler);
    return () => window.removeEventListener('workflow:add-node', handler);
  }, [reactFlow, addNode]);

  // ── 拖拽放置（从侧边栏拖入）──────────────────────────────
  const onDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const onDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/reactflow-node');
    if (!raw) return;
    const template = JSON.parse(raw) as { type: 'agent-node'; label: string; description: string; skill?: string };
    const position = reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    addNode(makeNodeFromTemplate(template, position));
  }, [reactFlow, addNode]);

  // ── 连线 ────────────────────────────────────────────────
  const onConnect = useCallback(
    (connection: Connection) => {
      const newEdge: WorkflowEdgeDef = {
        id: `e-${connection.source}-${connection.target}`,
        source: connection.source ?? '',
        target: connection.target ?? '',
      };
      if (!workflow.edges.find((e) => e.source === newEdge.source && e.target === newEdge.target)) {
        updateEdges([...workflow.edges, newEdge]);
      }
    },
    [workflow.edges, updateEdges]
  );

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => selectNode(node.id),
    [selectNode]
  );
  const onPaneClick = useCallback(() => selectNode(null), [selectNode]);

  // 拖拽结束才同步位置到 store（避免拖拽中频繁触发）
  const onNodeDragStop = useCallback(
    (_: React.MouseEvent, node: Node) => updateNodePosition(node.id, node.position),
    [updateNodePosition]
  );

  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      onNodesChange(changes);
      const deletedIds = changes.filter((c) => c.type === 'remove').map((c) => c.id);
      deletedIds.forEach((id) => useWorkflowStore.getState().deleteNode(id));
    },
    [onNodesChange]
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      onEdgesChange(changes);
      const deletedIds = changes.filter((c) => c.type === 'remove').map((c) => c.id);
      if (deletedIds.length > 0) {
        updateEdges(workflow.edges.filter((e) => !deletedIds.includes(e.id)));
      }
    },
    [onEdgesChange, workflow.edges, updateEdges]
  );

  return (
    <div
      ref={canvasRef}
      style={{ width: '100%', height: '100%' }}
      onDrop={onDrop}
      onDragOver={onDragOver}
    >
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        onPaneClick={onPaneClick}
        onNodeDragStop={onNodeDragStop}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        defaultViewport={{ x: 60, y: 60, zoom: 0.85 }}
        minZoom={0.1}
        maxZoom={4}
        deleteKeyCode="Delete"
        panOnScroll={false}
        zoomOnScroll
        style={{ background: '#f1f5f9' }}
      >
        <Background gap={20} color="#cbd5e1" variant={'dots' as Parameters<typeof Background>[0]['variant']} />
        <Controls showInteractive={false} />
        <MiniMap
          nodeColor={(n) => {
            const colors: Record<string, string> = {
              start: '#22c55e',
              end: '#ef4444',
              'agent-node': '#3b82f6',
              condition: '#f59e0b',
              parallel: '#8b5cf6',
            };
            return colors[n.type ?? 'agent-node'] ?? '#3b82f6';
          }}
          style={{ background: '#fff', border: '1px solid #e2e8f0' }}
          zoomable
          pannable
        />
      </ReactFlow>
    </div>
  );
}

// ===== 外部容器（提供 ReactFlowProvider 上下文）=====
export function WorkflowCanvas() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
