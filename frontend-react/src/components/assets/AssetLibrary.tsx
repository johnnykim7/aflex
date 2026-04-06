import type { Asset } from '../../lib/types';

interface AssetLibraryProps {
  assets: Asset[];
  onPreview?: (asset: Asset) => void;
  onDelete?: (asset: Asset) => void;
  compact?: boolean;
}

export default function AssetLibrary({ assets, onPreview, onDelete, compact }: AssetLibraryProps) {
  const formatSize = (bytes: number | null) => {
    if (!bytes) return '--';
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  };

  const formatDate = (d: string) => {
    return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const typeIcon = (type: string) => {
    if (type === 'image') return '\u{1F5BC}';
    if (type === 'video') return '\u{1F3AC}';
    if (type === 'audio') return '\u{1F3B5}';
    return '\u{1F4C1}';
  };

  return (
    <div className={`asset-grid ${compact ? 'asset-grid--compact' : ''}`}>
      {assets.map((asset) => (
        <div key={asset.id} className="asset-card" onClick={() => onPreview?.(asset)}>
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
          {onDelete && (
            <button
              className="asset-card-delete"
              onClick={(e) => { e.stopPropagation(); onDelete(asset); }}
              title="Delete asset"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
              </svg>
            </button>
          )}
        </div>
      ))}
      {assets.length === 0 && (
        <div className="asset-grid-empty">No assets found</div>
      )}
    </div>
  );
}
