import { useColorScheme } from 'react-native';
import type { Ionicons } from '@expo/vector-icons';
import type { AppearanceMode, RangeKey } from './types';

export type IconName = keyof typeof Ionicons.glyphMap;

export const FONT = {
  regular: 'Figtree-Regular',
  medium: 'Figtree-Medium',
  semibold: 'Figtree-SemiBold',
  bold: 'Figtree-Bold',
  heavy: 'Figtree-ExtraBold',
  black: 'Figtree-Black',
} as const;

export const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const PAGE_PADDING = 20;
export const TAB_BAR_HEIGHT = 64;

export const MONTHS_ES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
export const WEEKDAYS_LONG = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export const WEEKDAYS_MIN = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const WEEKDAYS_LETTER = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export interface Palette {
  name: string;
  isDark: boolean;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  bgGlow: string;
  ink: string;
  muted: string;
  faint: string;
  line: string;
  coral: string;
  coralSoft: string;
  aqua: string;
  aquaSoft: string;
  teal: string;
  tealSoft: string;
  amber: string;
  amberSoft: string;
  sky: string;
  positive: string;
  negative: string;
  onAccent: string;
  onCoral: string;
  glassTint: string;
  glassFallback: string;
  glassBorder: string;
  glassOverlay: string;
  glassSheen: string;
  panelFill: string;
  inputFill: string;
  stickyBg: string;
  scrim: string;
  track: string;
  shadow: string;
  // Data roles
  tokenCache: string;
  tokenCacheWrite: string;
  tokenInput: string;
  tokenReasoning: string;
  tokenOutput: string;
}

export const DARK: Palette = {
  name: 'Marea',
  isDark: true,
  bgTop: '#03161C',
  bgMid: '#062A33',
  bgBottom: '#031015',
  bgGlow: '#0B3C44',
  ink: '#F4FBF7',
  muted: '#A6C4C6',
  faint: '#76989B',
  line: 'rgba(255,255,255,0.10)',
  coral: '#FF6B47',
  coralSoft: 'rgba(255,107,71,0.18)',
  aqua: '#63E6D4',
  aquaSoft: 'rgba(99,230,212,0.17)',
  teal: '#1E8C86',
  tealSoft: 'rgba(30,140,134,0.26)',
  amber: '#F6C56A',
  amberSoft: 'rgba(246,197,106,0.18)',
  sky: '#9DD7EC',
  positive: '#63E6D4',
  negative: '#FF6B47',
  onAccent: '#FFFFFF',
  onCoral: '#1A0B07',
  glassTint: 'rgba(10,48,58,0.30)',
  glassFallback: 'rgba(8,36,44,0.86)',
  glassBorder: 'rgba(255,255,255,0.14)',
  glassOverlay: 'rgba(12,48,58,0.42)',
  glassSheen: 'rgba(255,255,255,0.16)',
  panelFill: 'rgba(244,251,247,0.065)',
  inputFill: 'rgba(244,251,247,0.07)',
  stickyBg: 'rgba(4,22,28,0.92)',
  scrim: 'rgba(1,10,13,0.72)',
  track: 'rgba(244,251,247,0.09)',
  shadow: '#000000',
  tokenCache: '#1E8C86',
  tokenCacheWrite: '#9DD7EC',
  tokenInput: '#63E6D4',
  tokenReasoning: '#F6C56A',
  tokenOutput: '#FF6B47',
};

export const LIGHT: Palette = {
  name: 'Amanecer',
  isDark: false,
  bgTop: '#F7FBF7',
  bgMid: '#DCEFEB',
  bgBottom: '#E8F1EA',
  bgGlow: '#C7E8E1',
  ink: '#0B2A30',
  muted: '#4E6E73',
  faint: '#5C7476',
  line: 'rgba(11,42,48,0.10)',
  coral: '#C24122',
  coralSoft: 'rgba(194,65,34,0.12)',
  aqua: '#0B7D74',
  aquaSoft: 'rgba(11,125,116,0.13)',
  teal: '#1F7F79',
  tealSoft: 'rgba(31,127,121,0.16)',
  amber: '#8A5D0E',
  amberSoft: 'rgba(138,93,14,0.13)',
  sky: '#356F85',
  positive: '#0B7D74',
  negative: '#B83A1C',
  onAccent: '#FFFFFF',
  onCoral: '#FFFFFF',
  glassTint: 'rgba(255,255,255,0.28)',
  glassFallback: 'rgba(255,255,255,0.86)',
  glassBorder: 'rgba(255,255,255,0.72)',
  glassOverlay: 'rgba(255,255,255,0.38)',
  glassSheen: 'rgba(255,255,255,0.65)',
  panelFill: 'rgba(11,42,48,0.055)',
  inputFill: 'rgba(11,42,48,0.05)',
  stickyBg: 'rgba(238,247,243,0.92)',
  scrim: 'rgba(4,25,30,0.46)',
  track: 'rgba(11,42,48,0.09)',
  shadow: '#0A2A30',
  tokenCache: '#1F7F79',
  tokenCacheWrite: '#356F85',
  tokenInput: '#0B7D74',
  tokenReasoning: '#8A5D0E',
  tokenOutput: '#C24122',
};

export function resolvePalette(mode: AppearanceMode, system: 'light' | 'dark' | null | undefined): Palette {
  if (mode === 'dark') return DARK;
  if (mode === 'light') return LIGHT;
  return system === 'light' ? LIGHT : DARK;
}

export function useResolvedPalette(mode: AppearanceMode): Palette {
  const system = useColorScheme();
  return resolvePalette(mode, system);
}

export const RANGE_GRADIENTS: Record<RangeKey, [string, string]> = {
  today: ['#FF8A5C', '#FF6B47'],
  '7d': ['#63E6D4', '#2BB8AE'],
  '30d': ['#2BB8AE', '#1E8C86'],
  all: ['#9DD7EC', '#63E6D4'],
};

export function rangeGradient(theme: Palette, range: RangeKey): [string, string] {
  if (theme.isDark) return RANGE_GRADIENTS[range];
  switch (range) {
    case 'today':
      return ['#D95532', '#C24122'];
    case '7d':
      return ['#0B7D74', '#1F7F79'];
    case '30d':
      return ['#1F7F79', '#356F85'];
    default:
      return ['#356F85', '#0B7D74'];
  }
}

const ORB_COLORS: Record<string, [string, string, string]> = {
  deepseek: ['#9BF7EC', '#1F938C', '#0A4A52'],
  claude: ['#FFE0A6', '#E58A3A', '#B23E22'],
  gpt: ['#C8F1FF', '#3E9FBF', '#15506B'],
  qwen: ['#FFC7A8', '#F07A4E', '#A8381F'],
  gemini: ['#B9E6FF', '#5C8FF0', '#2A3F9C'],
  muse: ['#B5F0FF', '#2F7E9B', '#123E55'],
  llama: ['#D8C9FF', '#7A63D9', '#37277A'],
  mistral: ['#FFD59B', '#F2A33C', '#9A5A12'],
};

export function modelOrbColors(modelID: string, providerID = ''): [string, string, string] {
  const id = `${modelID} ${providerID}`.toLowerCase();
  for (const key of Object.keys(ORB_COLORS)) {
    if (id.includes(key)) return ORB_COLORS[key];
  }
  if (id.includes('qwen')) return ORB_COLORS.qwen;
  if (id.includes('haiku') || id.includes('sonnet') || id.includes('opus')) return ORB_COLORS.claude;
  return ['#B8FFF2', '#2BA79E', '#0F5E64'];
}

export function toolIcon(name: string): IconName {
  const n = name.toLowerCase();
  if (n === 'shell' || n === 'bash' || n === 'terminal') return 'terminal-outline';
  if (n === 'read') return 'document-text-outline';
  if (n === 'edit' || n === 'write' || n === 'patch') return 'create-outline';
  if (n === 'grep' || n === 'glob' || n === 'search') return 'search-outline';
  if (n === 'websearch' || n === 'webfetch' || n === 'web') return 'globe-outline';
  if (n === 'execute' || n === 'codemode') return 'code-slash-outline';
  if (n === 'subagent' || n === 'task' || n === 'agent') return 'git-network-outline';
  return 'construct-outline';
}

export function sessionStatusInfo(status: string): { label: string; tone: 'aqua' | 'amber' | 'coral' | 'muted' } {
  switch (status) {
    case 'active':
      return { label: 'En curso', tone: 'coral' };
    case 'failed':
      return { label: 'Fallida', tone: 'coral' };
    case 'interrupted':
      return { label: 'Interrumpida', tone: 'amber' };
    default:
      return { label: 'Completada', tone: 'aqua' };
  }
}

export function finishLabel(finish: string): string {
  switch (finish) {
    case 'tool-calls':
      return 'Llamó herramientas';
    case 'stop':
      return 'Terminó';
    case 'error':
      return 'Error';
    case 'length':
      return 'Límite de longitud';
    case 'content-filter':
      return 'Filtro de contenido';
    default:
      return 'Sin datos';
  }
}

export function toneColor(theme: Palette, tone: 'aqua' | 'amber' | 'coral' | 'muted' | 'teal'): string {
  switch (tone) {
    case 'aqua':
      return theme.aqua;
    case 'amber':
      return theme.amber;
    case 'coral':
      return theme.coral;
    case 'teal':
      return theme.teal;
    default:
      return theme.muted;
  }
}

export const shadowSoft = {
  shadowColor: '#000000',
  shadowOpacity: 0.22,
  shadowRadius: 22,
  shadowOffset: { width: 0, height: 12 },
  elevation: 10,
} as const;
