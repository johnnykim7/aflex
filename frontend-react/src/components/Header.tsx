import { Link, useLocation } from 'react-router-dom';

export default function Header() {
  const location = useLocation();
  const path = location.pathname;
  const search = location.search;

  const isActive = (href: string) => {
    if (href === '/browse' && path === '/browse' && !search) return true;
    if (href.includes('?')) {
      return path + search === href;
    }
    return path === href;
  };

  const isLanding = path === '/';

  return (
    <header className={`aflix-header ${isLanding ? 'aflix-header--landing' : ''}`}>
      <div className="aflix-header-left">
        <Link to="/" className="aflix-logo">
          <svg viewBox="0 0 28 28" fill="none" className="aflix-logo-icon">
            <rect width="28" height="28" rx="6" fill="#ff1f1f"/>
            <path d="M8 20l6-14 6 14" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            <circle cx="14" cy="9" r="2" fill="#fff"/>
          </svg>
          <span>AFLIX</span>
        </Link>
      </div>

      {isLanding && (
        <div className="aflix-header-search">
          <div className="aflix-search-wrapper">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input type="text" placeholder="Search content..." />
          </div>
        </div>
      )}

      {!isLanding && (
        <nav className="aflix-nav">
          <Link to="/dashboard" className={isActive('/dashboard') ? 'active' : ''}>DASHBOARD</Link>
          <Link to="/browse" className={isActive('/browse') ? 'active' : ''}>BROWSE</Link>
          <Link to="/browse?category=originals" className={isActive('/browse?category=originals') ? 'active' : ''}>ORIGINALS</Link>
          <Link to="/browse?category=awards" className={isActive('/browse?category=awards') ? 'active' : ''}>AWARDS</Link>
          <Link to="/browse?category=creative" className={isActive('/browse?category=creative') ? 'active' : ''}>CREATIVE</Link>
          <Link to="/assets" className={isActive('/assets') ? 'active' : ''}>ASSETS</Link>
          <Link to="/studio" className={isActive('/studio') ? 'active' : ''}>STUDIO</Link>
        </nav>
      )}

      <div className="aflix-header-actions">
        <Link to="/studio" className="aflix-header-action-link">Open Studio</Link>
      </div>
    </header>
  );
}
