import { NODE_TYPE_DEFINITIONS, NODE_CATEGORIES, CATEGORY_COLORS } from '../../lib/nodeTypes';

interface NodePanelProps {
  onDragStart: (event: React.DragEvent, nodeType: string) => void;
}

export default function NodePanel({ onDragStart }: NodePanelProps) {
  return (
    <div className="node-panel">
      <div className="node-panel-title">Nodes</div>
      {NODE_CATEGORIES.map((cat) => {
        const nodes = NODE_TYPE_DEFINITIONS.filter((n) => n.category === cat.key);
        const catColor = CATEGORY_COLORS[cat.key];
        return (
          <div key={cat.key} className="node-panel-category">
            <div className="node-panel-category-label">
              <span className="node-panel-cat-dot" style={{ background: catColor }} />
              {cat.label}
            </div>
            {nodes.map((nd) => (
              <div
                key={nd.type}
                className="node-drag-item"
                draggable
                onDragStart={(e) => onDragStart(e, nd.type)}
                style={{ '--cat-color': catColor } as React.CSSProperties}
              >
                <span className="node-drag-icon">{nd.icon}</span>
                <span className="node-drag-label">{nd.label}</span>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
