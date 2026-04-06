import { Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing';
import Browse from './pages/Browse';
import Watch from './pages/Watch';
import Upload from './pages/Upload';
import Studio from './pages/Studio';
import Dashboard from './pages/Dashboard';
import ProjectPage from './pages/Project';
import Assets from './pages/Assets';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/browse" element={<Browse />} />
      <Route path="/watch" element={<Watch />} />
      <Route path="/upload" element={<Upload />} />
      <Route path="/studio" element={<Studio />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/projects/:id" element={<ProjectPage />} />
      <Route path="/assets" element={<Assets />} />
    </Routes>
  );
}
