import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  useNodesState,
  useEdgesState,
  addEdge,
  type Node,
  type Edge,
  type Connection,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import Header from '../components/Header';
import Canvas from '../components/canvas/Canvas';
import NodePanel from '../components/canvas/NodePanel';
import PropertiesPanel from '../components/canvas/PropertiesPanel';
import Timeline from '../components/timeline/Timeline';
import {
  fetchProject,
  updateProject,
  fetchWorkflow,
  saveWorkflow,
  createJob,
  fetchJob,
  fetchProjectAssets,
  fetchProjectJobs,
} from '../lib/api';
import { getNodeTypeDef } from '../lib/nodeTypes';
import type { Project as ProjectType, Asset, Job } from '../lib/types';

type BottomTab = 'results' | 'timeline' | 'log';

let nodeIdCounter = 0;
function getNextNodeId() {
  nodeIdCounter += 1;
  return `node_${Date.now()}_${nodeIdCounter}`;
}

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const projectId = Number(id);

  const [project, setProject] = useState<ProjectType | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState('');

  // Canvas state
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);

  // Job state
  const [_currentJob, setCurrentJob] = useState<Job | null>(null);
  const [jobStatus, setJobStatus] = useState<string>('idle');
  const jobPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Bottom panel
  const [bottomOpen, setBottomOpen] = useState(false);
  const [bottomTab, setBottomTab] = useState<BottomTab>('results');
  const [projectAssets, setProjectAssets] = useState<Asset[]>([]);
  const [projectJobs, setProjectJobs] = useState<Job[]>([]);

  // Auto-save
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  nodesRef.current = nodes;
  edgesRef.current = edges;

  // Load project
  useEffect(() => {
    if (!projectId) return;
    setLoading(true);
    Promise.all([
      fetchProject(projectId).catch(() => null),
      fetchWorkflow(projectId).catch(() => ({ nodes: [], edges: [] })),
      fetchProjectAssets(projectId).catch(() => []),
      fetchProjectJobs(projectId).catch(() => []),
    ]).then(([proj, wf, assets, jobs]) => {
      if (!proj) {
        navigate('/dashboard');
        return;
      }
      setProject(proj);
      setTitleValue(proj.title);
      if (wf.nodes.length > 0) {
        setNodes(wf.nodes);
        setEdges(wf.edges);
      }
      setProjectAssets(assets);
      setProjectJobs(jobs);
    }).finally(() => setLoading(false));

    return () => {
      if (jobPollRef.current) clearInterval(jobPollRef.current);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [projectId]);

  // Auto-save workflow with debounce
  const triggerSave = useCallback(() => {
    setSaveStatus('unsaved');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      setSaveStatus('saving');
      try {
        await saveWorkflow(projectId, {
          nodes: nodesRef.current,
          edges: edgesRef.current,
        });
        setSaveStatus('saved');
      } catch {
        setSaveStatus('unsaved');
      }
    }, 2000);
  }, [projectId]);

  // Track changes for auto-save
  useEffect(() => {
    if (!loading && project) {
      triggerSave();
    }
  }, [nodes, edges]);

  // Connection handler
  const onConnect = useCallback(
    (connection: Connection) => {
      // Determine port type from source handle
      const sourceNode = nodesRef.current.find((n) => n.id === connection.source);
      const sourceDef = sourceNode ? getNodeTypeDef(sourceNode.data.nodeType as string) : null;
      const sourcePort = sourceDef?.outputs.find((p) => p.id === connection.sourceHandle);
      const portType = sourcePort?.type || 'video';

      setEdges((eds) =>
        addEdge({ ...connection, type: 'custom', data: { portType } }, eds),
      );
    },
    [],
  );

  // Drag and drop
  const onDragStart = useCallback((event: React.DragEvent, nodeType: string) => {
    event.dataTransfer.setData('application/reactflow', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  }, []);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const nodeType = event.dataTransfer.getData('application/reactflow');
      if (!nodeType) return;

      const def = getNodeTypeDef(nodeType);
      if (!def) return;

      const bounds = (event.target as HTMLElement).closest('.react-flow')?.getBoundingClientRect();
      if (!bounds) return;

      const position = {
        x: event.clientX - bounds.left - 80,
        y: event.clientY - bounds.top - 30,
      };

      const newNode: Node = {
        id: getNextNodeId(),
        type: 'custom',
        position,
        data: {
          nodeType,
          params: { ...def.defaultParams },
          taskStatus: null,
          preview: null,
        },
      };

      setNodes((nds) => [...nds, newNode]);
    },
    [],
  );

  // Update node params from properties panel
  const handleUpdateNode = useCallback(
    (nodeId: string, params: Record<string, unknown>) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, params } } : n,
        ),
      );
    },
    [],
  );

  // Title editing
  const handleTitleBlur = async () => {
    setEditingTitle(false);
    if (project && titleValue !== project.title) {
      try {
        const updated = await updateProject(projectId, { title: titleValue });
        setProject(updated);
      } catch {
        setTitleValue(project.title);
      }
    }
  };

  // Run workflow
  const handleRun = async () => {
    try {
      setJobStatus('running');
      const job = await createJob(projectId);
      setCurrentJob(job);

      // Update node statuses
      if (job.node_tasks) {
        setNodes((nds) =>
          nds.map((n) => {
            const task = job.node_tasks.find((t) => t.node_id === n.id);
            return task
              ? { ...n, data: { ...n.data, taskStatus: task.status } }
              : n;
          }),
        );
      }

      // Poll for updates
      jobPollRef.current = setInterval(async () => {
        try {
          const updated = await fetchJob(job.id);
          setCurrentJob(updated);

          // Update node statuses
          if (updated.node_tasks) {
            setNodes((nds) =>
              nds.map((n) => {
                const task = updated.node_tasks.find((t) => t.node_id === n.id);
                return task
                  ? { ...n, data: { ...n.data, taskStatus: task.status } }
                  : n;
              }),
            );
          }

          if (updated.status === 'succeeded' || updated.status === 'failed' || updated.status === 'cancelled') {
            if (jobPollRef.current) clearInterval(jobPollRef.current);
            jobPollRef.current = null;
            setJobStatus(updated.status);
            // Refresh assets
            fetchProjectAssets(projectId).then(setProjectAssets).catch(() => {});
            fetchProjectJobs(projectId).then(setProjectJobs).catch(() => {});
          }
        } catch {
          // ignore poll errors
        }
      }, 2000);
    } catch (err) {
      console.error('Failed to run', err);
      setJobStatus('failed');
    }
  };

  if (loading) {
    return (
      <div className="project-page">
        <Header />
        <div className="project-loading">Loading project...</div>
      </div>
    );
  }

  return (
    <div className="project-page">
      <Header />
      <div className="project-header-bar">
        <div className="project-header-left">
          <button className="project-back-btn" onClick={() => navigate('/dashboard')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          {editingTitle ? (
            <input
              className="project-title-input"
              value={titleValue}
              onChange={(e) => setTitleValue(e.target.value)}
              onBlur={handleTitleBlur}
              onKeyDown={(e) => { if (e.key === 'Enter') handleTitleBlur(); }}
              autoFocus
            />
          ) : (
            <h1
              className="project-title-display"
              onClick={() => setEditingTitle(true)}
              title="Click to edit"
            >
              {project?.title || 'Untitled'}
            </h1>
          )}
          <span className={`project-save-indicator project-save-indicator--${saveStatus}`}>
            {saveStatus === 'saved' && 'Saved'}
            {saveStatus === 'saving' && 'Saving...'}
            {saveStatus === 'unsaved' && 'Unsaved'}
          </span>
        </div>
        <div className="project-header-right">
          <span className={`project-run-status project-run-status--${jobStatus}`}>
            {jobStatus === 'idle' && 'Ready'}
            {jobStatus === 'running' && 'Running...'}
            {jobStatus === 'succeeded' && 'Completed'}
            {jobStatus === 'failed' && 'Failed'}
          </span>
          <button
            className="studio-btn primary"
            onClick={handleRun}
            disabled={jobStatus === 'running' || nodes.length === 0}
          >
            {jobStatus === 'running' ? 'Running...' : 'Run'}
          </button>
        </div>
      </div>

      <div className="canvas-layout">
        <NodePanel onDragStart={onDragStart} />

        <Canvas
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeSelect={setSelectedNode}
          onDrop={onDrop}
          onDragOver={onDragOver}
        />

        <PropertiesPanel
          selectedNode={selectedNode}
          onUpdateNode={handleUpdateNode}
        />
      </div>

      {/* Bottom panel toggle */}
      <div className="bottom-panel-toggle" onClick={() => setBottomOpen(!bottomOpen)}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          style={{ transform: bottomOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}
        >
          <path d="M18 15l-6-6-6 6" />
        </svg>
        <span>{bottomOpen ? 'Hide' : 'Show'} Panel</span>
      </div>

      {bottomOpen && (
        <div className="bottom-panel">
          <div className="bottom-panel-tabs">
            {(['results', 'timeline', 'log'] as BottomTab[]).map((t) => (
              <button
                key={t}
                className={`bottom-panel-tab ${bottomTab === t ? 'active' : ''}`}
                onClick={() => setBottomTab(t)}
              >
                {t === 'results' && 'Results'}
                {t === 'timeline' && 'Timeline'}
                {t === 'log' && 'Log'}
              </button>
            ))}
          </div>
          <div className="bottom-panel-content">
            {bottomTab === 'results' && (
              <div className="bottom-results">
                {projectAssets.length === 0 ? (
                  <div className="bottom-empty">No results yet. Run the workflow to generate outputs.</div>
                ) : (
                  <div className="bottom-asset-grid">
                    {projectAssets.map((a) => (
                      <div key={a.id} className="bottom-asset-item">
                        {a.type === 'image' && a.url ? (
                          <img src={a.url} alt={a.filename} />
                        ) : (
                          <div className="bottom-asset-icon">
                            {a.type === 'video' ? '\u{1F3AC}' : '\u{1F3B5}'}
                          </div>
                        )}
                        <span className="bottom-asset-name">{a.filename}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {bottomTab === 'timeline' && (
              <Timeline assets={projectAssets} />
            )}
            {bottomTab === 'log' && (
              <div className="bottom-log">
                {projectJobs.length === 0 ? (
                  <div className="bottom-empty">No job history yet.</div>
                ) : (
                  <div className="bottom-job-list">
                    {projectJobs.map((job) => (
                      <div key={job.id} className="bottom-job-item">
                        <div className="bottom-job-header">
                          <span className="bottom-job-id">Job #{job.id}</span>
                          <span className={`bottom-job-status bottom-job-status--${job.status}`}>
                            {job.status}
                          </span>
                          <span className="bottom-job-date">
                            {new Date(job.created_at).toLocaleString()}
                          </span>
                        </div>
                        {job.node_tasks && job.node_tasks.length > 0 && (
                          <div className="bottom-task-list">
                            {job.node_tasks.map((task) => (
                              <div key={task.id} className="bottom-task-item">
                                <span className={`bottom-task-status bottom-task-status--${task.status}`} />
                                <span className="bottom-task-type">{task.node_type}</span>
                                <span className="bottom-task-node">{task.node_id}</span>
                                {task.error_message && (
                                  <span className="bottom-task-error">{task.error_message}</span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        {job.error_message && (
                          <div className="bottom-job-error">{job.error_message}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
