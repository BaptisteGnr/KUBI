import { useColorScheme } from 'react-native';

export const LIGHT_COLORS = {
  background: '#F8FAFC',
  card: '#FFFFFF',
  cardSecondary: '#F1F5F9',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
  primary: '#6059e9',
  primarySoft: '#EFF6FF',
  primaryBorder: '#BFDBFE',
  primaryText: '#1E3A8A',
};

export const DARK_COLORS = {
  background: '#000000',     // Vrai noir OLED (super propre sur iPhone)
  card: '#121214',           // Gris très sombre pour détacher les cartes
  cardSecondary: '#1C1C1E',
  text: '#F8FAFC',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  border: '#27272A',
  primary: '#534cde',        // Bleu légèrement plus lumineux sur fond noir
  primarySoft: '#172554',
  primaryBorder: '#1E3A8A',
  primaryText: '#93C5FD',
};

// Hook prêt à l'emploi dans n'importe quel écran
export function useThemeColors() {
  const scheme = useColorScheme();
  return scheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
}