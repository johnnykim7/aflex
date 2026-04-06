import { memo } from 'react';
import {
  getBezierPath,
  type EdgeProps,
} from '@xyflow/react';
import { PORT_TYPE_COLORS } from '../../lib/nodeTypes';

function CustomEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps) {
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  const portType = (data?.portType as string) || 'video';
  const color = PORT_TYPE_COLORS[portType] || '#63aaec';
  const isFlowing = data?.flowing === true;

  return (
    <g>
      {/* Glow layer */}
      <path
        d={edgePath}
        fill="none"
        stroke={color}
        strokeWidth={6}
        strokeOpacity={0.15}
        strokeLinecap="round"
      />
      {/* Main stroke */}
      <path
        id={id}
        d={edgePath}
        fill="none"
        stroke={color}
        strokeWidth={selected ? 3 : 2.5}
        strokeOpacity={selected ? 1 : 0.75}
        strokeLinecap="round"
        className={isFlowing ? 'edge-flowing' : ''}
      />
    </g>
  );
}

export default memo(CustomEdge);
