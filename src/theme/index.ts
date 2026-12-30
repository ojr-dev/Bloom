// Shared design tokens. Colors come from the watercolor art direction.
export const colors = {
  paper: '#FBF6EE',
  card: '#FFFDF9',
  line: '#EFE4D6',
  ink: '#3B2F2A',
  muted: '#6B5A51',
  accent: '#A8445F',
  petal: '#F4AFC0',
  petalDeep: '#C9617F',
  leaf: '#7AAE7C',
};

export const fonts = {
  heading: 'Outfit_600SemiBold',
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodyBold: 'DMSans_700Bold',
};

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = { sm: 12, md: 16, lg: 24, pill: 999 };

/** Colors a person can give an emotion. Spread around the wheel so blends stay readable. */
export const emotionPalette = [
  '#F2C14E', '#EE9B5F', '#DE6B5B', '#C9617F', '#F4AFC0', '#B07CC6',
  '#7C7FC9', '#5F9BD1', '#6CC0C4', '#7AAE7C', '#B5C96A', '#A98467',
  '#8A93A6', '#4F5D75',
];

/** Colors of the first version's fixed Low to Great scale, kept so old entries look the same. */
export const moodColors = ['#9AA5B8', '#B8A9C9', '#E8C9A0', '#F4AFC0', '#C9617F'];
