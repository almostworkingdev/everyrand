import { useColorScheme } from 'react-native';

// Palette from the green of the R10 note, same values as the web demo.
const light = {
  bg: '#EDF1EB',
  surface: '#FFFFFF',
  ink: '#13201A',
  muted: '#58695E',
  line: '#D3DDD5',
  green: '#17643F',
  greenSoft: '#DDEBE0',
  onGreen: '#FFFFFF',
  amber: '#9A6310',
  amberSoft: '#F6EAD3',
  red: '#B3392B',
  redSoft: '#F6DFDB',
};

const dark: typeof light = {
  bg: '#0D1410',
  surface: '#16211B',
  ink: '#E5EEE7',
  muted: '#93A69A',
  line: '#29392F',
  green: '#55C38A',
  greenSoft: '#1B3325',
  onGreen: '#0D1410',
  amber: '#E3AE55',
  amberSoft: '#3A2D16',
  red: '#EC7B67',
  redSoft: '#3D1F1A',
};

export const fonts = {
  display: 'BricolageGrotesque_800ExtraBold',
  body: 'InstrumentSans_400Regular',
  bodyMedium: 'InstrumentSans_500Medium',
  bodyBold: 'InstrumentSans_600SemiBold',
};

export type Colors = typeof light;
export type Theme = { c: Colors; dark: boolean };

export function useTheme(): Theme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? { c: dark, dark: true } : { c: light, dark: false };
}
