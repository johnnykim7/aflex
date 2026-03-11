import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useVideos } from '../hooks/useVideos';
import { uploadVideo } from '../lib/api';

export default function Upload() {
  const navigate = useNavigate();
  const { videos, refresh } = useVideos();
  const [uploadKey, setUploadKey] = useState('');
  const [category, setCategory] = useState('originals');
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState('');
  const [uploading, setUploading] = useState(false);

  const handleUpload = async () => {
    if (!file) {
      setStatus('파일을 선택하세요');
      return;
    }
    setStatus('uploading...');
    setUploading(true);
    try {
      await uploadVideo(file, category, uploadKey || undefined);
      setStatus('upload complete');
      setFile(null);
      // reset file input
      const input = document.getElementById('file-input') as HTMLInputElement;
      if (input) input.value = '';
      await refresh();
    } catch (err: any) {
      if (err.message === 'AUTH_FAILED') {
        setStatus('인증 실패: 업로드 키를 확인하세요');
      } else {
        setStatus('upload error');
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="upload-body" style={{ minHeight: '100vh' }}>
      <header style={{
        padding: '20px 28px',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 20,
      }}>
        <Link to="/" style={{ color: 'inherit', textDecoration: 'none', fontSize: 22, fontWeight: 600 }}>
          AFLIX Upload
        </Link>
        <nav style={{ display: 'flex', gap: 18 }}>
          <Link to="/browse" style={{ color: '#e6e6e6', fontSize: 14, opacity: 0.85 }}>BROWSE</Link>
          <Link to="/browse?category=originals" style={{ color: '#e6e6e6', fontSize: 14, opacity: 0.85 }}>ORIGINALS</Link>
          <Link to="/browse?category=awards" style={{ color: '#e6e6e6', fontSize: 14, opacity: 0.85 }}>AWARDS</Link>
          <Link to="/browse?category=creative" style={{ color: '#e6e6e6', fontSize: 14, opacity: 0.85 }}>CREATIVE</Link>
          <Link to="/studio" style={{ color: '#e6e6e6', fontSize: 14, opacity: 0.85 }}>STUDIO</Link>
        </nav>
      </header>

      <div className="upload-container">
        <div className="upload-card">
          <h3>영상 업로드</h3>
          <label className="upload-muted" style={{ display: 'block', marginTop: 12 }}>
            업로드 키 (서버에 AFLIX_UPLOAD_KEY가 설정된 경우 필요)
          </label>
          <div style={{ height: 8 }} />
          <input
            type="password"
            placeholder="Upload key"
            value={uploadKey}
            onChange={(e) => setUploadKey(e.target.value)}
            style={{
              padding: '10px 12px', borderRadius: 6,
              border: '1px solid rgba(255,255,255,0.12)',
              background: '#111', color: '#e6e6e6', minWidth: 220,
            }}
          />
          <div style={{ height: 12 }} />
          <label className="upload-muted">카테고리</label>
          <div style={{ height: 8 }} />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            style={{
              padding: '10px 12px', borderRadius: 6,
              border: '1px solid rgba(255,255,255,0.12)',
              background: '#111', color: '#e6e6e6', minWidth: 220,
            }}
          >
            <option value="originals">Originals</option>
            <option value="awards">Awards</option>
            <option value="creative">Creative</option>
          </select>
          <div style={{ height: 12 }} />
          <input
            id="file-input"
            type="file"
            accept="video/*"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          <div style={{ height: 12 }} />
          <button className="upload-btn" onClick={handleUpload} disabled={uploading}>
            {uploading ? 'Uploading...' : 'Upload'}
          </button>
          <span className="upload-muted" style={{ marginLeft: 10 }}>{status}</span>
        </div>

        <div className="upload-card">
          <h3>업로드된 영상</h3>
          <button className="upload-btn" onClick={refresh} style={{ marginTop: 8 }}>
            Refresh
          </button>
          <span className="upload-muted" style={{ marginLeft: 10 }}>
            {videos.length > 0 ? `${videos.length}개` : ''}
          </span>
          <div style={{ marginTop: 12 }}>
            {videos.length === 0 ? (
              <div className="upload-muted">영상이 없습니다</div>
            ) : (
              videos.map((v) => (
                <div
                  key={v.id}
                  className="upload-video-item"
                  onClick={() =>
                    navigate(`/watch?file=${encodeURIComponent(v.filename)}${v.category ? `&category=${encodeURIComponent(v.category)}` : ''}`)
                  }
                >
                  {v.filename} {v.category ? `[${v.category}]` : ''}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
