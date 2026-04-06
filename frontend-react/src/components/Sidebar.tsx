import { Link, useLocation } from 'react-router-dom';

export default function Sidebar() {
  const location = useLocation();
  const path = location.pathname;
  const search = location.search;
  const full = path + search;

  const isActive = (href: string) => full === href;
  const isProjectActive = path.startsWith('/projects/');

  return (
    <aside className="aflix-sidebar">
      <div className="sidebar-section">
        <div className="sidebar-section-title">Getting Started</div>
        <Link to="/" className={`sidebar-link ${isActive('/') ? 'active' : ''}`}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          Home
        </Link>
        <Link to="/dashboard" className={`sidebar-link ${isActive('/dashboard') ? 'active' : ''}`}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
          Dashboard
        </Link>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-title">Content</div>
        <Link to="/browse" className={`sidebar-link ${isActive('/browse') ? 'active' : ''}`}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
          Browse All
        </Link>
        <div className="sidebar-submenu">
          <Link to="/browse?category=originals" className={`sidebar-link ${isActive('/browse?category=originals') ? 'active' : ''}`}>Originals</Link>
          <Link to="/browse?category=awards" className={`sidebar-link ${isActive('/browse?category=awards') ? 'active' : ''}`}>Awards</Link>
          <Link to="/browse?category=creative" className={`sidebar-link ${isActive('/browse?category=creative') ? 'active' : ''}`}>Creative</Link>
        </div>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-title">Create</div>
        <Link to="/studio" className={`sidebar-link ${isActive('/studio') ? 'active' : ''}`}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          AI Studio
        </Link>
        <Link to="/upload" className={`sidebar-link ${isActive('/upload') ? 'active' : ''}`}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          Upload
        </Link>
        <Link to="/assets" className={`sidebar-link ${isActive('/assets') ? 'active' : ''}`}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/></svg>
          Asset Library
        </Link>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-title">My Projects</div>
        <Link to="/dashboard" className={`sidebar-link ${isProjectActive ? 'active' : ''}`}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>
          All Projects
        </Link>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-title">Coming Soon</div>
        <span className="sidebar-link disabled">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          Governance
        </span>
      </div>
    </aside>
  );
}
