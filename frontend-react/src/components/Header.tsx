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

  return (
    <header className="aflix-header">
      <Link to="/" className="aflix-logo">AFLIX</Link>
      <nav className="aflix-nav">
        <Link to="/browse" className={isActive('/browse') ? 'active' : ''}>BROWSE</Link>
        <Link to="/browse?category=originals" className={isActive('/browse?category=originals') ? 'active' : ''}>ORIGINALS</Link>
        <Link to="/browse?category=awards" className={isActive('/browse?category=awards') ? 'active' : ''}>AWARDS</Link>
        <Link to="/browse?category=creative" className={isActive('/browse?category=creative') ? 'active' : ''}>CREATIVE</Link>
        <Link to="/studio" className={isActive('/studio') ? 'active' : ''}>STUDIO</Link>
      </nav>
      <div className="aflix-prime">PRIME ACCESS</div>
    </header>
  );
}
