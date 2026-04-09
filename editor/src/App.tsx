import { useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { Toolbar } from './components/Toolbar';
import { Sidebar } from './components/Sidebar';
import { WorkflowCanvas } from './components/WorkflowCanvas';
import { ConfigPanel } from './components/ConfigPanel';
import { ExecutionMonitor } from './components/ExecutionMonitor';

type AppTab = 'edit' | 'monitor';

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('edit');

  return (
    <ReactFlowProvider>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        }}
      >
        {/* 顶部工具栏 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            background: '#1e293b',
            borderBottom: '1px solid #334155',
            flexShrink: 0,
          }}
        >
          <Toolbar />
          {/* 模式切换 Tab */}
          <div
            style={{
              display: 'flex',
              marginRight: 20,
              borderLeft: '1px solid #334155',
              paddingLeft: 20,
              gap: 4,
              flexShrink: 0,
            }}
          >
            <TabButton
              label="✏️ 编辑"
              active={activeTab === 'edit'}
              onClick={() => setActiveTab('edit')}
            />
            <TabButton
              label="📊 执行监控"
              active={activeTab === 'monitor'}
              onClick={() => setActiveTab('monitor')}
            />
          </div>
        </div>

        {/* 主体区域 */}
        {activeTab === 'edit' ? (
          <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
            {/* 左侧：预设库 */}
            <div style={{ width: 240, flexShrink: 0 }}>
              <Sidebar />
            </div>
            {/* 中间：工作流画布 */}
            <div style={{ flex: 1 }}>
              <WorkflowCanvas />
            </div>
            {/* 右侧：节点配置 */}
            <div
              style={{
                width: 300,
                flexShrink: 0,
                borderLeft: '1px solid #e2e8f0',
                background: '#fff',
                overflowY: 'auto',
              }}
            >
              <div
                style={{
                  padding: '10px 20px',
                  borderBottom: '1px solid #e2e8f0',
                  fontWeight: 600,
                  fontSize: 13,
                  color: '#475569',
                  background: '#f8fafc',
                }}
              >
                节点配置
              </div>
              <ConfigPanel />
            </div>
          </div>
        ) : (
          <div style={{ flex: 1, overflow: 'hidden' }}>
            <ExecutionMonitor />
          </div>
        )}
      </div>
    </ReactFlowProvider>
  );
}

function TabButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '6px 14px',
        border: 'none',
        borderRadius: 6,
        background: active ? '#3b82f6' : 'transparent',
        color: active ? '#fff' : '#94a3b8',
        cursor: 'pointer',
        fontSize: 13,
        fontWeight: active ? 600 : 400,
        transition: 'all 0.15s',
      }}
    >
      {label}
    </button>
  );
}

export default App;
