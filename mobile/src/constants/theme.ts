/**
 * Design Tokens diekstrak dari referensi.html (khusus tema visual gelap).
 * Tidak menyertakan fitur smart-home di luar Smart Temp Monitor.
 */
export const theme = {
  colors: {
    outerBackground: '#0B0C0E',
    background: '#121316',
    surface: '#1C1E23',
    surfaceBorder: 'rgba(255, 255, 255, 0.055)',
    surfaceElevated: '#262930',
    surfaceActive: '#282C35',
    surfaceHover: '#2F333C',
    toggleTrack: '#14161A',
    toggleThumbOff: '#4A4E59',
    navbarBg: '#1A1C21',
    navbarBorder: 'rgba(255, 255, 255, 0.05)',

    primary: '#6495ED',
    humidityAccent: '#1EE3CF',
    fanActive: '#FFD015',

    textPrimary: '#FFFFFF',
    textSecondary: '#C8CCD4',
    textMuted: '#8E929B',

    statusNormal: '#7BE85B',
    statusNormalBg: 'rgba(123, 232, 91, 0.14)',
    statusOnline: '#18E0D1',
    statusOnlineBg: 'rgba(24, 224, 209, 0.14)',
    statusWarning: '#FFC815',
    statusWarningBg: 'rgba(255, 200, 21, 0.14)',
    statusOrange: '#FF6B00',
    statusDanger: '#FF331F',
    statusDangerDot: '#FF3B30',
    statusDangerBg: 'rgba(255, 51, 31, 0.16)',

    // Gradasi busur suhu (kiri -> kanan) seperti referensi.html
    tempGradient: {
      c0: '#18E0D1',
      c28: '#7BE85B',
      c56: '#FFC815',
      c80: '#FF6B00',
      c100: '#FF331F',
    },
  },

  radius: {
    card: 28,
    cardCompact: 26,
    badge: 14,
    pill: 999,
  },

  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
  },

  layout: {
    maxMobileWidth: 420,
  },
} as const;

export type AppTheme = typeof theme;
