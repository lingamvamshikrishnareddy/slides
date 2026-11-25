export interface ThemePreset {
  name: string;
  bg: string;
  text: string;
  primary: string;
  secondary: string;
  accent: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  { name: 'Clean Light', bg: '#ffffff', text: '#0f172a', primary: '#2563eb', secondary: '#64748b', accent: '#38bdf8' },
  { name: 'Modern Navy', bg: '#0f172a', text: '#f8fafc', primary: '#38bdf8', secondary: '#94a3b8', accent: '#818cf8' },
  { name: 'Minimal Warm', bg: '#fefce8', text: '#292524', primary: '#d97706', secondary: '#78716c', accent: '#f59e0b' },
  { name: 'Forest Emerald', bg: '#064e3b', text: '#ecfdf5', primary: '#34d399', secondary: '#6ee7b7', accent: '#a7f3d0' },
  { name: 'Slate Monochrome', bg: '#1e293b', text: '#ffffff', primary: '#94a3b8', secondary: '#64748b', accent: '#cbd5e1' },
  { name: 'Sunset Crimson', bg: '#4c0519', text: '#fff1f2', primary: '#f43f5e', secondary: '#fb7185', accent: '#fda4af' },
  { name: 'Royal Purple', bg: '#2e1065', text: '#faf5ff', primary: '#a855f7', secondary: '#c084fc', accent: '#e9d5ff' },
  { name: 'Cyberpunk Neon', bg: '#09090b', text: '#f4f4f5', primary: '#06b6d4', secondary: '#ec4899', accent: '#e11d48' }
];

export const FONT_FAMILIES = [
  'Inter',
  'Roboto',
  'Arial',
  'Georgia',
  'Playfair Display',
  'Oswald',
  'Fira Code',
  'Poppins',
  'Montserrat'
];

export const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 60, 72, 96];

export const STOCK_IMAGES = [
  {
    title: 'Modern Architecture',
    category: 'Architecture',
    url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80'
  },
  {
    title: 'Technology & Code',
    category: 'Tech',
    url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=800&q=80'
  },
  {
    title: 'Minimalist Workspace',
    category: 'Business',
    url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80'
  },
  {
    title: 'Vibrant Gradient',
    category: 'Abstract',
    url: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=800&q=80'
  },
  {
    title: 'Mountain Sunrise',
    category: 'Nature',
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80'
  },
  {
    title: 'Team Collaboration',
    category: 'Business',
    url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80'
  }
];

export const SLIDE_LAYOUT_PRESETS = [
  { id: 'title', name: 'Title Slide', desc: 'Large title with subtitle' },
  { id: 'title_content', name: 'Title and Content', desc: 'Slide header with body content' },
  { id: 'two_column', name: 'Two Columns', desc: 'Side-by-side comparison' },
  { id: 'blank', name: 'Blank', desc: 'Empty canvas for custom design' }
];
