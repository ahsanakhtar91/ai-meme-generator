/** App colors: a near-black navy base, layered surfaces and one cyan accent. */
const ColorPalette = {
  background: '#070A14', // Screen background
  surface: '#0D1220', // Header, composer, drawer
  surfaceRaised: '#151B2C', // User bubbles, chips, cards
  surfacePressed: '#1D2438', // Pressed state of surfaces

  border: 'rgba(255, 255, 255, 0.07)', // Hairlines between areas
  borderStrong: 'rgba(255, 255, 255, 0.12)', // Outlines of inputs and chips

  accent: '#00D4FF', // Primary actions and highlights
  accentMuted: 'rgba(0, 212, 255, 0.16)',
  accentSoft: 'rgba(0, 212, 255, 0.08)',
  onAccent: '#03141C', // Icons and text drawn on the accent

  textPrimary: '#F2F5FA',
  textSecondary: '#A3ABBD',
  textMuted: '#6B7489',

  danger: '#FF6B7A',
  dangerSoft: 'rgba(255, 107, 122, 0.1)',
  success: '#3DDC97',
};

/**
 * Font family names. The Aeonik files are embedded by the expo-font config
 * plugin, so they are referenced by their PostScript names.
 */
export const Fonts = {
  regular: 'Aeonik-Regular',
  medium: 'Aeonik-Medium',
};

export const Radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  pill: 999,
};

export default ColorPalette;
