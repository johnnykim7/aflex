import type { NodeTypeDefinition } from './types';

export const NODE_TYPE_DEFINITIONS: NodeTypeDefinition[] = [
  // Input
  {
    type: 'text_input',
    label: 'Text Input',
    category: 'input',
    icon: 'T',
    inputs: [],
    outputs: [{ id: 'text_out', type: 'text', label: 'Text' }],
    defaultParams: { text: '' },
  },
  {
    type: 'image_upload',
    label: 'Image Upload',
    category: 'input',
    icon: '\u{1F5BC}',
    inputs: [],
    outputs: [{ id: 'image_out', type: 'image', label: 'Image' }],
    defaultParams: { asset_id: null },
  },
  {
    type: 'audio_upload',
    label: 'Audio Upload',
    category: 'input',
    icon: '\u{1F3B5}',
    inputs: [],
    outputs: [{ id: 'audio_out', type: 'audio', label: 'Audio' }],
    defaultParams: { asset_id: null },
  },

  // Generation
  {
    type: 'text_to_image',
    label: 'Text to Image',
    category: 'generation',
    icon: '\u{1F3A8}',
    inputs: [{ id: 'prompt_in', type: 'text', label: 'Prompt' }],
    outputs: [{ id: 'image_out', type: 'image', label: 'Image' }],
    defaultParams: { model: 'sdxl', width: 1024, height: 1024, style: 'auto' },
  },
  {
    type: 'image_to_image',
    label: 'Image to Image',
    category: 'generation',
    icon: '\u{1F504}',
    inputs: [
      { id: 'image_in', type: 'image', label: 'Source Image' },
      { id: 'prompt_in', type: 'text', label: 'Prompt' },
    ],
    outputs: [{ id: 'image_out', type: 'image', label: 'Image' }],
    defaultParams: { model: 'sdxl', strength: 0.7 },
  },
  {
    type: 'text_to_video',
    label: 'Text to Video',
    category: 'generation',
    icon: '\u{1F3AC}',
    inputs: [{ id: 'prompt_in', type: 'text', label: 'Prompt' }],
    outputs: [{ id: 'video_out', type: 'video', label: 'Video' }],
    defaultParams: { model: 'runway', duration: 5, ratio: '16:9' },
  },
  {
    type: 'text_to_audio',
    label: 'Text to Audio',
    category: 'generation',
    icon: '\u{1F3B6}',
    inputs: [{ id: 'prompt_in', type: 'text', label: 'Prompt' }],
    outputs: [{ id: 'audio_out', type: 'audio', label: 'Audio' }],
    defaultParams: { model: 'suno', duration: 30, genre: 'auto' },
  },
  {
    type: 'text_to_speech',
    label: 'Text to Speech',
    category: 'generation',
    icon: '\u{1F5E3}',
    inputs: [{ id: 'text_in', type: 'text', label: 'Text' }],
    outputs: [{ id: 'audio_out', type: 'audio', label: 'Audio' }],
    defaultParams: { model: 'elevenlabs', voice: 'default', speed: 1.0 },
  },

  {
    type: 'face_swap',
    label: 'Face Swap',
    category: 'generation',
    icon: '\u{1F3AD}',
    inputs: [
      { id: 'video_in', type: 'video', label: 'Video' },
      { id: 'face_in', type: 'image', label: 'Face Image' },
    ],
    outputs: [{ id: 'video_out', type: 'video', label: 'Video' }],
    defaultParams: { artist_id: null, mode: 'full', blend: 0.85 },
  },

  // Processing
  {
    type: 'trim',
    label: 'Trim',
    category: 'processing',
    icon: '\u2702',
    inputs: [{ id: 'video_in', type: 'video', label: 'Video' }],
    outputs: [{ id: 'video_out', type: 'video', label: 'Video' }],
    defaultParams: { start: 0, end: 5 },
  },
  {
    type: 'merge',
    label: 'Merge',
    category: 'processing',
    icon: '\u229E',
    inputs: [
      { id: 'video_a', type: 'video', label: 'Video A' },
      { id: 'video_b', type: 'video', label: 'Video B' },
    ],
    outputs: [{ id: 'video_out', type: 'video', label: 'Video' }],
    defaultParams: { mode: 'concat' },
  },

  // Output
  {
    type: 'preview',
    label: 'Preview',
    category: 'output',
    icon: '\u{1F441}',
    inputs: [
      { id: 'media_in', type: 'video', label: 'Media' },
    ],
    outputs: [],
    defaultParams: {},
  },
  {
    type: 'export',
    label: 'Export',
    category: 'output',
    icon: '\u{1F4E4}',
    inputs: [
      { id: 'media_in', type: 'video', label: 'Media' },
    ],
    outputs: [],
    defaultParams: { format: 'mp4', quality: 'high', save_to_assets: true },
  },
];

export const NODE_CATEGORIES = [
  { key: 'input' as const, label: 'Input' },
  { key: 'generation' as const, label: 'Generation' },
  { key: 'processing' as const, label: 'Processing' },
  { key: 'output' as const, label: 'Output' },
];

export function getNodeTypeDef(type: string): NodeTypeDefinition | undefined {
  return NODE_TYPE_DEFINITIONS.find((d) => d.type === type);
}

export const PORT_TYPE_COLORS: Record<string, string> = {
  text: '#a0e932',
  image: '#ed8f42',
  video: '#63aaec',
  audio: '#feda37',
};

export const CATEGORY_COLORS: Record<string, string> = {
  input: '#a0e932',
  generation: '#ed8f42',
  processing: '#ff5e66',
  output: '#db78ea',
};
