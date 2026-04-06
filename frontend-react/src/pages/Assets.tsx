import { useState, useEffect, useCallback } from 'react';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import { fetchAssets, uploadAsset, deleteAsset } from '../lib/api';
import type { Asset } from '../lib/types';

type TypeFilter = 'all' | 'image' | 'video' | 'audio';

export default function Assets() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<Asset | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Asset | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const params = typeFilter !== 'all' ? { type: typeFilter } : undefined;
      const data = await fetchAssets(params);
      setAssets(data);
    } catch {
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    document.title = 'Asset Library - AFLIX';
    loadAssets();
  }, [loadAssets]);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        await uploadAsset(file);
      }
      setShowUpload(false);
      loadAssets();
    } catch (err) {
      console.error('Upload failed', err);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (asset: Asset) => {
    try {
      await deleteAsset(asset.id);
      setDeleteConfirm(null);
      loadAssets();
    } catch (err) {
      console.error('Delete failed', err);
    }
  };

  const formatSize = (bytes: number | null) => {
    if (!bytes) return '--';
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  };

  const formatDate = (d: string) => {
    return new Date(d).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
    });
  };

  const typeIcon = (type: string) => {
    if (type === 'image') return '\u{1F5BC}';
    if (type === 'video') return '\u{1F3AC}';
    if (type === 'audio') return '\u{1F3B5}';
    return '\u{1F4C1}';
  };

  const filterButtons: { key: TypeFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'image', label: 'Images' },
    { key: 'video', label: 'Videos' },
    { key: 'audio', label: 'Audio' },
  ];

  return (
    <div className="page-with-sidebar">
      <Header />
      <Sidebar />
      <main className="page-content">
        <div className="assets-page">
          <div className="assets-header">
            <div>
              <h1 className="assets-title">Asset Library</h1>
              <p className="assets-subtitle">Manage your images, videos, and audio files</p>
            </div>
            <div className="assets-header-actions">
              <div className="assets-type-filter">
                {filterButtons.map((f) => (
                  <button
                    key={f.key}
                    className={`assets-filter-btn ${typeFilter === f.key ? 'active' : ''}`}
                    onClick={() => setTypeFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button className="studio-btn primary" onClick={() => setShowUpload(true)}>
                Upload
              </button>
            </div>
          </div>

          {loading ? (
            <div className="assets-loading">Loading assets...</div>
          ) : (
            <div className="asset-grid">
              {assets.map((asset) => (
                <div key={asset.id} className="asset-card" onClick={() => setPreviewAsset(asset)}>
                  <div className="asset-card-thumb">
                    {asset.type === 'image' && asset.url ? (
                      <img src={asset.url} alt={asset.filename} />
                    ) : (
                      <div className="asset-card-icon">{typeIcon(asset.type)}</div>
                    )}
                    <span className={`asset-type-badge asset-type-badge--${asset.type}`}>
                      {asset.type}
                    </span>
                  </div>
                  <div className="asset-card-info">
                    <div className="asset-card-name" title={asset.original_name || asset.filename}>
                      {asset.original_name || asset.filename}
                    </div>
                    <div className="asset-card-meta">
                      <span>{formatSize(asset.size_bytes)}</span>
                      <span>{formatDate(asset.created_at)}</span>
                    </div>
                  </div>
                  <button
                    className="asset-card-delete"
                    onClick={(e) => { e.stopPropagation(); setDeleteConfirm(asset); }}
                    title="Delete asset"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                    </svg>
                  </button>
                </div>
              ))}
              {assets.length === 0 && (
                <div className="asset-grid-empty">
                  No assets found. Upload some files to get started.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Upload modal */}
        {showUpload && (
          <div className="modal-overlay" onClick={() => !uploading && setShowUpload(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Upload Assets</h2>
                <button className="modal-close" onClick={() => !uploading && setShowUpload(false)}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
              <div
                className={`upload-dropzone ${dragActive ? 'active' : ''}`}
                onDragEnter={() => setDragActive(true)}
                onDragLeave={() => setDragActive(false)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleUpload(e.dataTransfer.files);
                }}
              >
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                <p>Drag & drop files here</p>
                <span>or</span>
                <label className="studio-btn secondary upload-browse-btn">
                  Browse Files
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/*,audio/*"
                    style={{ display: 'none' }}
                    onChange={(e) => handleUpload(e.target.files)}
                  />
                </label>
                {uploading && <div className="upload-status">Uploading...</div>}
              </div>
            </div>
          </div>
        )}

        {/* Preview modal */}
        {previewAsset && (
          <div className="modal-overlay" onClick={() => setPreviewAsset(null)}>
            <div className="modal-content modal-content--preview" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>{previewAsset.original_name || previewAsset.filename}</h2>
                <button className="modal-close" onClick={() => setPreviewAsset(null)}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
              <div className="preview-body">
                {previewAsset.type === 'image' && (
                  <img src={previewAsset.url} alt={previewAsset.filename} className="preview-image" />
                )}
                {previewAsset.type === 'video' && (
                  <video src={previewAsset.url} controls className="preview-video" />
                )}
                {previewAsset.type === 'audio' && (
                  <div className="preview-audio-wrap">
                    <div className="preview-audio-icon">{'\u{1F3B5}'}</div>
                    <audio src={previewAsset.url} controls className="preview-audio" />
                  </div>
                )}
              </div>
              <div className="preview-info">
                <div className="preview-info-row">
                  <span>Type</span><span>{previewAsset.type}</span>
                </div>
                <div className="preview-info-row">
                  <span>Size</span><span>{formatSize(previewAsset.size_bytes)}</span>
                </div>
                <div className="preview-info-row">
                  <span>Source</span><span>{previewAsset.source}</span>
                </div>
                <div className="preview-info-row">
                  <span>Created</span><span>{formatDate(previewAsset.created_at)}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Delete confirmation */}
        {deleteConfirm && (
          <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
            <div className="modal-content modal-content--small" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Delete Asset</h2>
              </div>
              <p className="confirm-text">
                Are you sure you want to delete "{deleteConfirm.original_name || deleteConfirm.filename}"?
                This action cannot be undone.
              </p>
              <div className="confirm-actions">
                <button className="studio-btn secondary" onClick={() => setDeleteConfirm(null)}>Cancel</button>
                <button className="studio-btn danger" onClick={() => handleDelete(deleteConfirm)}>Delete</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
