import { useColorScheme } from 'react-native';

export const LIGHT_COLORS = {
  background: '#F7F7FA',
  card: '#FFFFFF',
  cardSecondary: '#F1F5F9',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
  primary: '#6059E9',
  primarySoft: '#F0EFFF',
  primaryBorder: '#D8D4FF',
  primaryText: '#4B43B5',
};

export const DARK_COLORS = {
  background: '#000000',     // Vrai noir OLED (super propre sur iPhone)
  card: '#121214',           // Gris très sombre pour détacher les cartes
  cardSecondary: '#1C1C1E',
  text: '#F8FAFC',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  border: '#27272A',
  primary: '#817AF4',
  primarySoft: '#211F3F',
  primaryBorder: '#403B70',
  primaryText: '#C4BFFF',
};

export const SPACING = {
  screen: 20,
  card: 16,
  section: 18,
  small: 8,
};

export const RADIUS = {
  card: 18,
  control: 12,
  pill: 20,
};

// Hook prêt à l'emploi dans n'importe quel écran
export function useThemeColors() {
  const scheme = useColorScheme();
  return scheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
}