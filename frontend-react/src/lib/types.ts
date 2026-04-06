// v3 Types

export interface Project {
  id: number;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkflowData {
  nodes: any[]; // React Flow nodes
  edges: any[]; // React Flow edges
}

export interface Asset {
  id: number;
  project_id: number | null;
  type: 'image' | 'video' | 'audio';
  filename: string;
  original_name: string | null;
  size_bytes: number | null;
  metadata: Record<string, unknown> | null;
  source: 'upload' | 'generated' | 'export';
  url: string;
  created_at: string;
}

export interface Job {
  id: number;
  project_id: number;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  error_message: string | null;
  node_tasks: NodeTask[];
  created_at: string;
}

export interface NodeTask {
  id: number;
  job_id: number;
  node_id: string;
  node_type: string;
  status: 'pending' | 'running' | 'succeeded' | 'failed' | 'cancelled' | 'skipped';
  output_data: Record<string, unknown> | null;
  error_message: string | null;
}

// Node system types
export type NodeCategory = 'input' | 'generation' | 'processing' | 'output';
export type PortType = 'text' | 'image' | 'video' | 'audio';

export interface NodeTypeDefinition {
  type: string;
  label: string;
  category: NodeCategory;
  icon: string;
  inputs: { id: string; type: PortType; label: string }[];
  outputs: { id: string; type: PortType; label: string }[];
  defaultParams: Record<string, unknown>;
}
