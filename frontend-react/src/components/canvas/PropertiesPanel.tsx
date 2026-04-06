import { useCallback } from 'react';
import { getNodeTypeDef, CATEGORY_COLORS } from '../../lib/nodeTypes';
import type { Node } from '@xyflow/react';

interface PropertiesPanelProps {
  selectedNode: Node | null;
  onUpdateNode: (nodeId: string, params: Record<string, unknown>) => void;
}

export default function PropertiesPanel({ selectedNode, onUpdateNode }: PropertiesPanelProps) {
  const def = selectedNode ? getNodeTypeDef(selectedNode.data.nodeType as string) : null;

  const updateParam = useCallback(
    (key: string, value: unknown) => {
      if (!selectedNode) return;
      const params = { ...(selectedNode.data.params as Record<string, unknown>), [key]: value };
      onUpdateNode(selectedNode.id, params);
    },
    [selectedNode, onUpdateNode],
  );

  if (!selectedNode || !def) {
    return (
      <div className="properties-panel">
        <div className="properties-panel-title">Properties</div>
        <div className="properties-empty">Select a node to view properties</div>
      </div>
    );
  }

  const params = (selectedNode.data.params as Record<string, unknown>) || {};
  const catColor = CATEGORY_COLORS[def.category] || '#888';

  return (
    <div className="properties-panel">
      <div className="properties-panel-title">Properties</div>
      <div className="properties-node-info" style={{ '--node-color': catColor } as React.CSSProperties}>
        <span className="properties-node-icon-wrap">
          <span className="properties-node-icon">{def.icon}</span>
        </span>
        <div className="properties-node-text">
          <span className="properties-node-category">{def.category}</span>
          <span className="properties-node-type">{def.label}</span>
        </div>
      </div>

      <div className="properties-section">
        <div className="properties-section-label">Parameters</div>

        {/* Text input node */}
        {def.type === 'text_input' && (
          <div className="properties-field">
            <label>Text</label>
            <textarea
              className="properties-textarea"
              value={(params.text as string) || ''}
              onChange={(e) => updateParam('text', e.target.value)}
              placeholder="Enter text..."
              rows={4}
            />
          </div>
        )}

        {/* Image / Audio upload */}
        {(def.type === 'image_upload' || def.type === 'audio_upload') && (
          <div className="properties-field">
            <label>Asset ID</label>
            <input
              className="properties-input"
              type="number"
              value={(params.asset_id as number) ?? ''}
              onChange={(e) => updateParam('asset_id', e.target.value ? Number(e.target.value) : null)}
              placeholder="Select asset..."
            />
          </div>
        )}

        {/* Text to Image */}
        {def.type === 'text_to_image' && (
          <>
            <div className="properties-field">
              <label>Model</label>
              <select
                className="properties-select"
                value={(params.model as string) || 'sdxl'}
                onChange={(e) => updateParam('model', e.target.value)}
              >
                <option value="sdxl">SDXL</option>
                <option value="dalle3">DALL-E 3</option>
              </select>
            </div>
            <div className="properties-row">
              <div className="properties-field">
                <label>Width</label>
                <input
                  className="properties-input"
                  type="number"
                  value={(params.width as number) || 1024}
                  onChange={(e) => updateParam('width', Number(e.target.value))}
                />
              </div>
              <div className="properties-field">
                <label>Height</label>
                <input
                  className="properties-input"
                  type="number"
                  value={(params.height as number) || 1024}
                  onChange={(e) => updateParam('height', Number(e.target.value))}
                />
              </div>
            </div>
          </>
        )}

        {/* Image to Image */}
        {def.type === 'image_to_image' && (
          <>
            <div className="properties-field">
              <label>Model</label>
              <select
                className="properties-select"
                value={(params.model as string) || 'sdxl'}
                onChange={(e) => updateParam('model', e.target.value)}
              >
                <option value="sdxl">SDXL</option>
              </select>
            </div>
            <div className="properties-field">
              <label>Strength ({((params.strength as number) || 0.7).toFixed(2)})</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={(params.strength as number) || 0.7}
                onChange={(e) => updateParam('strength', Number(e.target.value))}
                className="properties-slider"
              />
            </div>
          </>
        )}

        {/* Text to Video */}
        {def.type === 'text_to_video' && (
          <>
            <div className="properties-field">
              <label>Model</label>
              <select
                className="properties-select"
                value={(params.model as string) || 'runway'}
                onChange={(e) => updateParam('model', e.target.value)}
              >
                <option value="runway">Runway</option>
              </select>
            </div>
            <div className="properties-row">
              <div className="properties-field">
                <label>Duration</label>
                <select
                  className="properties-select"
                  value={(params.duration as number) || 5}
                  onChange={(e) => updateParam('duration', Number(e.target.value))}
                >
                  <option value={5}>5s</option>
                  <option value={10}>10s</option>
                </select>
              </div>
              <div className="properties-field">
                <label>Ratio</label>
                <select
                  className="properties-select"
                  value={(params.ratio as string) || '16:9'}
                  onChange={(e) => updateParam('ratio', e.target.value)}
                >
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                  <option value="1:1">1:1</option>
                </select>
              </div>
            </div>
          </>
        )}

        {/* Text to Audio */}
        {def.type === 'text_to_audio' && (
          <>
            <div className="properties-field">
              <label>Model</label>
              <select
                className="properties-select"
                value={(params.model as string) || 'suno'}
                onChange={(e) => updateParam('model', e.target.value)}
              >
                <option value="suno">Suno</option>
                <option value="udio">Udio</option>
                <option value="musicgen">MusicGen</option>
              </select>
            </div>
            <div className="properties-field">
              <label>Genre</label>
              <select
                className="properties-select"
                value={(params.genre as string) || 'auto'}
                onChange={(e) => updateParam('genre', e.target.value)}
              >
                <option value="auto">Auto</option>
                <option value="pop">Pop</option>
                <option value="cinematic">Cinematic</option>
                <option value="electronic">Electronic</option>
                <option value="ambient">Ambient</option>
                <option value="hiphop">Hip-Hop</option>
                <option value="classical">Classical</option>
              </select>
            </div>
            <div className="properties-field">
              <label>Duration</label>
              <select
                className="properties-select"
                value={(params.duration as number) || 30}
                onChange={(e) => updateParam('duration', Number(e.target.value))}
              >
                <option value={15}>15s</option>
                <option value={30}>30s</option>
                <option value={60}>60s</option>
                <option value={120}>120s</option>
              </select>
            </div>
          </>
        )}

        {/* Text to Speech */}
        {def.type === 'text_to_speech' && (
          <>
            <div className="properties-field">
              <label>Model</label>
              <select
                className="properties-select"
                value={(params.model as string) || 'elevenlabs'}
                onChange={(e) => updateParam('model', e.target.value)}
              >
                <option value="elevenlabs">ElevenLabs</option>
                <option value="openai_tts">OpenAI TTS</option>
              </select>
            </div>
            <div className="properties-field">
              <label>Voice</label>
              <select
                className="properties-select"
                value={(params.voice as string) || 'default'}
                onChange={(e) => updateParam('voice', e.target.value)}
              >
                <option value="default">Default</option>
                <option value="male_1">Male 1</option>
                <option value="female_1">Female 1</option>
                <option value="narrator">Narrator</option>
              </select>
            </div>
            <div className="properties-field">
              <label>Speed ({((params.speed as number) || 1.0).toFixed(1)}x)</label>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={(params.speed as number) || 1.0}
                onChange={(e) => updateParam('speed', Number(e.target.value))}
                className="properties-slider"
              />
            </div>
          </>
        )}

        {/* Face Swap */}
        {def.type === 'face_swap' && (
          <>
            <div className="properties-field">
              <label>Artist</label>
              <select
                className="properties-select"
                value={(params.artist_id as string) || ''}
                onChange={(e) => updateParam('artist_id', e.target.value || null)}
              >
                <option value="">Select artist...</option>
                <option value="artist_01">Jisoo Kim (Licensed)</option>
                <option value="artist_02">Minho Park (Licensed)</option>
                <option value="artist_03">Yuna Lee (Licensed)</option>
                <option value="artist_04">Jihoon Choi (Licensed)</option>
                <option value="custom">Custom (Upload)</option>
              </select>
            </div>
            <div className="properties-field">
              <label>Mode</label>
              <select
                className="properties-select"
                value={(params.mode as string) || 'full'}
                onChange={(e) => updateParam('mode', e.target.value)}
              >
                <option value="full">Full Face</option>
                <option value="expression">Expression Only</option>
                <option value="lip_sync">Lip Sync</option>
              </select>
            </div>
            <div className="properties-field">
              <label>Blend ({((params.blend as number) || 0.85).toFixed(2)})</label>
              <input
                type="range"
                min={0.3}
                max={1.0}
                step={0.05}
                value={(params.blend as number) || 0.85}
                onChange={(e) => updateParam('blend', Number(e.target.value))}
                className="properties-slider"
              />
            </div>
            <div className="properties-info" style={{ fontSize: 11, opacity: 0.5, marginTop: 4 }}>
              Demo only — requires artist consent for production use
            </div>
          </>
        )}

        {/* Trim */}
        {def.type === 'trim' && (
          <div className="properties-row">
            <div className="properties-field">
              <label>Start (s)</label>
              <input
                className="properties-input"
                type="number"
                min={0}
                step={0.1}
                value={(params.start as number) ?? 0}
                onChange={(e) => updateParam('start', Number(e.target.value))}
              />
            </div>
            <div className="properties-field">
              <label>End (s)</label>
              <input
                className="properties-input"
                type="number"
                min={0}
                step={0.1}
                value={(params.end as number) ?? 5}
                onChange={(e) => updateParam('end', Number(e.target.value))}
              />
            </div>
          </div>
        )}

        {/* Merge */}
        {def.type === 'merge' && (
          <div className="properties-field">
            <label>Mode</label>
            <select
              className="properties-select"
              value={(params.mode as string) || 'concat'}
              onChange={(e) => updateParam('mode', e.target.value)}
            >
              <option value="concat">Concat</option>
              <option value="crossfade">Crossfade</option>
            </select>
          </div>
        )}

        {/* Export */}
        {def.type === 'export' && (
          <>
            <div className="properties-field">
              <label>Format</label>
              <select
                className="properties-select"
                value={(params.format as string) || 'mp4'}
                onChange={(e) => updateParam('format', e.target.value)}
              >
                <option value="mp4">MP4</option>
                <option value="webm">WebM</option>
              </select>
            </div>
            <div className="properties-field">
              <label>Quality</label>
              <select
                className="properties-select"
                value={(params.quality as string) || 'high'}
                onChange={(e) => updateParam('quality', e.target.value)}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </>
        )}

        {/* Preview */}
        {def.type === 'preview' && (
          <div className="properties-info">Preview node shows results inline.</div>
        )}
      </div>

      {/* Port info */}
      <div className="properties-section">
        <div className="properties-section-label">Ports</div>
        {def.inputs.length > 0 && (
          <div className="properties-ports">
            <span className="properties-port-dir">In:</span>
            {def.inputs.map((p) => (
              <span key={p.id} className="properties-port-badge" style={{ '--port-color': portColor(p.type) } as React.CSSProperties}>
                {p.label}
              </span>
            ))}
          </div>
        )}
        {def.outputs.length > 0 && (
          <div className="properties-ports">
            <span className="properties-port-dir">Out:</span>
            {def.outputs.map((p) => (
              <span key={p.id} className="properties-port-badge" style={{ '--port-color': portColor(p.type) } as React.CSSProperties}>
                {p.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function portColor(type: string) {
  const map: Record<string, string> = { text: '#a0e932', image: '#ed8f42', video: '#63aaec', audio: '#feda37' };
  return map[type] || '#888';
}
