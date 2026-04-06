import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { getNodeTypeDef, PORT_TYPE_COLORS, CATEGORY_COLORS } from '../../lib/nodeTypes';

const CATEGORY_LABELS: Record<string, string> = {
  input: 'INPUT',
  generation: 'GEN',
  processing: 'EDIT',
  output: 'OUTPUT',
};

function CustomNode({ data, selected }: NodeProps) {
  const def = getNodeTypeDef(data.nodeType as string);
  if (!def) return null;

  const catColor = CATEGORY_COLORS[def.category] || '#888';
  const isRunning = data.taskStatus === 'running';
  const isSucceeded = data.taskStatus === 'succeeded';
  const isFailed = data.taskStatus === 'failed';
  const statusClass = data.taskStatus ? `node-status-${data.taskStatus}` : '';

  return (
    <div
      className={`custom-node ${selected ? 'selected' : ''} ${statusClass}`}
      style={{
        '--node-color': catColor,
        '--node-color-rgb': hexToRgb(catColor),
      } as React.CSSProperties}
    >
      <div className="node-icon-wrap">
        <span className="node-icon">{def.icon}</span>
      </div>
      <div className="node-text-wrap">
        <span className="node-category-label">{CATEGORY_LABELS[def.category] || def.category}</span>
        <span className="node-name">{def.label}</span>
      </div>

      {isRunning && (
        <div className="node-running-badge">
          <span className="node-running-dot" />
          <span>Running</span>
        </div>
      )}
      {isSucceeded && <span className="node-status-icon node-status-ok">&#10003;</span>}
      {isFailed && <span className="node-status-icon node-status-err">&#10007;</span>}

      {def.inputs.map((port, i) => (
        <Handle
          key={port.id}
          type="target"
          position={Position.Left}
          id={port.id}
          style={{
            top: `${((i + 1) / (def.inputs.length + 1)) * 100}%`,
            background: PORT_TYPE_COLORS[port.type] || '#888',
          }}
          className="node-handle"
          title={port.label}
        />
      ))}

      {def.outputs.map((port, i) => (
        <Handle
          key={port.id}
          type="source"
          position={Position.Right}
          id={port.id}
          style={{
            top: `${((i + 1) / (def.outputs.length + 1)) * 100}%`,
            background: PORT_TYPE_COLORS[port.type] || '#888',
          }}
          className="node-handle"
          title={port.label}
        />
      ))}
    </div>
  );
}

function hexToRgb(hex: string): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `${r},${g},${b}`;
}

export default memo(CustomNode);
