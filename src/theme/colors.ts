export const theme = {
  bg: '#0B0B0F',
  surface: '#16161D',
  surface2: '#1E1E27',
  surface3: '#26262F',
  border: '#2A2A35',
  borderSoft: '#22222B',

  text: '#F5F5F7',
  textMuted: '#9A9AA5',
  textFaint: '#6B6B78',

  primary: '#7C5CFC',
  primaryDim: '#5A3FD6',
  primarySoft: 'rgba(124, 92, 252, 0.14)',

  accent: '#4CC2FF',
  danger: '#FF5C5C',
  success: '#3DD68C',
  warning: '#FFB454',

  voice: '#FF6B6B',
} as const;

export type Theme = typeof theme;
