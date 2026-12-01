export const THEME = {
  bg: '#FAF7F0',
  surface: '#FFFFFF',
  surfaceAlt: '#F3EFE6',
  ink: '#18181B',
  muted: '#52525B',
  subtle: '#71717A',

  // Accent pills inspired by the reference UI
  amber: '#D89E32',
  sage: '#4F7850',
  cream: '#FDF3D7',
  slateBlue: '#4D6E8A',
  berry: '#8E3B46',
  plum: '#5C4B73',

  // Pastel card backgrounds
  pastels: ['#F2E6E8', '#E4EDE4', '#E3ECF2', '#FDF3D7'],
  playerIcons: ['🃏', '🦊', '🐻', '🦉'],

  // Semantic colors on light paper
  winBg: '#DCFCE7',
  winText: '#166534',
  loseBg: '#FEE2E2',
  loseText: '#991B1B',
  badgeBg: '#F2E6E8',
} as const;

export const BRUTAL_BORDER = {
  borderWidth: 2,
  borderColor: THEME.ink,
} as const;

export const BRUTAL_BUTTON = {
  borderWidth: 2,
  borderBottomWidth: 5,
  borderColor: THEME.ink,
} as const;
