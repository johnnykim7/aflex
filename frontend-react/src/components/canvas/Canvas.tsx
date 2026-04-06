import { useCallback, useRef } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  BackgroundVariant,
  type Node,
  type Edge,
  type Connection,
  type OnNodesChange,
  type OnEdgesChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import CustomNode from './CustomNode';
import CustomEdge from './CustomEdge';
import { getNodeTypeDef, CATEGORY_COLORS } from '../../lib/nodeTypes';

const nodeTypes = { custom: CustomNode };
const edgeTypes = { custom: CustomEdge };

interface CanvasProps {
  nodes: Node[];
  edges: Edge[];
  onNodesChange: OnNodesChange;
  onEdgesChange: OnEdgesChange;
  onConnect: (connection: Connection) => void;
  onNodeSelect: (node: Node | null) => void;
  onDrop: (event: React.DragEvent) => void;
  onDragOver: (event: React.DragEvent) => void;
}

export default function Canvas({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onNodeSelect,
  onDrop,
  onDragOver,
}: CanvasProps) {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);

  const handleSelectionChange = useCallback(
    ({ nodes: selectedNodes }: { nodes: Node[] }) => {
      onNodeSelect(selectedNodes.length === 1 ? selectedNodes[0] : null);
    },
    [onNodeSelect],
  );

  return (
    <div className="canvas-wrapper" ref={reactFlowWrapper}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onSelectionChange={handleSelectionChange}
        onDrop={onDrop}
        onDragOver={onDragOver}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={{ type: 'custom' }}
        fitView
        proOptions={{ hideAttribution: true }}
        className="aflix-react-flow"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1.2}
          color="rgba(255,255,255,0.06)"
        />
        <MiniMap
          nodeColor={(n) => {
            const def = getNodeTypeDef(n.data?.nodeType as string);
            if (!def) return '#333';
            return CATEGORY_COLORS[def.category] || '#333';
          }}
          maskColor="rgba(0,0,0,0.75)"
          style={{ background: '#12141c', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}
        />
        <Controls
          showInteractive={false}
          style={{
            background: '#1a1d2e',
            borderRadius: 8,
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        />
      </ReactFlow>
    </div>
  );
}
