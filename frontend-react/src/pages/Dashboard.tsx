import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import AssetLibrary from '../components/assets/AssetLibrary';
import { fetchProjects, createProject, fetchAssets, seedSamples, seedProjects } from '../lib/api';
import type { Project, Asset } from '../lib/types';

export default function Dashboard() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [recentAssets, setRecentAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    document.title = 'Dashboard - AFLIX';
    Promise.all([
      fetchProjects().catch(() => []),
      fetchAssets({ sort: 'recent', limit: 8 }).catch(() => []),
    ]).then(([p, a]) => {
      setProjects(p);
      setRecentAssets(a);
    }).finally(() => setLoading(false));
  }, []);

  const handleNewProject = async () => {
    setCreating(true);
    try {
      const project = await createProject('Untitled Project');
      navigate(`/projects/${project.id}`);
    } catch (err) {
      console.error('Failed to create project', err);
    } finally {
      setCreating(false);
    }
  };

  const handleSeedAll = async () => {
    setSeeding(true);
    try {
      await Promise.all([seedSamples(), seedProjects()]);
      // Refresh data
      const [p, a] = await Promise.all([
        fetchProjects().catch(() => []),
        fetchAssets({ sort: 'recent', limit: 8 }).catch(() => []),
      ]);
      setProjects(p);
      setRecentAssets(a);
    } catch (err) {
      console.error('Seed failed', err);
    } finally {
      setSeeding(false);
    }
  };

  const formatDate = (d: string) => {
    return new Date(d).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className="page-with-sidebar">
      <Header />
      <Sidebar />
      <main className="page-content">
        <div className="dashboard-page">
          <div className="dashboard-header">
            <div>
              <h1 className="dashboard-title">My Projects</h1>
              <p className="dashboard-subtitle">Create and manage your AI content workflows</p>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="studio-btn secondary"
                onClick={handleSeedAll}
                disabled={seeding}
              >
                {seeding ? 'Seeding...' : 'Demo Data'}
              </button>
              <button
                className="studio-btn primary"
                onClick={handleNewProject}
                disabled={creating}
              >
                {creating ? 'Creating...' : '+ New Project'}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="dashboard-loading">Loading projects...</div>
          ) : (
            <>
              <div className="project-grid">
                {/* New project card */}
                <div className="project-card project-card--new" onClick={handleNewProject}>
                  <div className="project-card-thumb project-card-thumb--new">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  </div>
                  <div className="project-card-info">
                    <div className="project-card-name">New Project</div>
                    <div className="project-card-meta">Start from scratch</div>
                  </div>
                </div>

                {projects.map((project) => (
                  <Link
                    key={project.id}
                    to={`/projects/${project.id}`}
                    className="project-card"
                  >
                    <div className="project-card-thumb">
                      {project.thumbnail_url ? (
                        <img src={project.thumbnail_url} alt={project.title} />
                      ) : (
                        <div className="project-card-placeholder">
                          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <rect x="2" y="3" width="20" height="14" rx="2" />
                            <polygon points="10 8 16 11 10 14 10 8" />
                          </svg>
                        </div>
                      )}
                    </div>
                    <div className="project-card-info">
                      <div className="project-card-name">{project.title}</div>
                      <div className="project-card-meta">
                        Updated {formatDate(project.updated_at)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Recent assets */}
              {recentAssets.length > 0 && (
                <div className="dashboard-section">
                  <div className="dashboard-section-header">
                    <h2 className="dashboard-section-title">Recent Assets</h2>
                    <Link to="/assets" className="dashboard-section-link">
                      View All
                    </Link>
                  </div>
                  <AssetLibrary assets={recentAssets} compact />
                </div>
              )}

              {/* Quick actions */}
              <div className="dashboard-section">
                <h2 className="dashboard-section-title">Quick Actions</h2>
                <div className="dashboard-actions">
                  <Link to="/assets" className="dashboard-action-card">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
                    </svg>
                    <span>Asset Library</span>
                  </Link>
                  <Link to="/studio" className="dashboard-action-card">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                    </svg>
                    <span>AI Studio (v1)</span>
                  </Link>
                  <Link to="/browse" className="dashboard-action-card">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="2" y="3" width="20" height="14" rx="2" />
                      <line x1="8" y1="21" x2="16" y2="21" />
                      <line x1="12" y1="17" x2="12" y2="21" />
                    </svg>
                    <span>Browse Content</span>
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
