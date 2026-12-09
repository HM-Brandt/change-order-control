import { createTheme } from '@mui/material/styles';

/** Visual direction "Job-site signage" (D2). Source of truth for colors, type and layout values. */
export const tokens = {
  color: {
    asphalt: '#1E2328',
    asphaltMuted: '#555E66',
    roadBase: '#F3F4F2',
    signWhite: '#FFFFFF',
    guideGreen: '#00704A',
    guideGreenDark: '#005A3B',
    guideGreenTint: '#E3F1EA',
    workZone: '#C2410C',
    workZoneTint: '#FFF1E8',
    serviceBlue: '#1F5C99',
    serviceBlueTint: '#E6EFF8',
    stopRed: '#B3261E',
    stopRedTint: '#FCE8E6',
    rule: '#D5D9D6',
  },
  font: {
    body: '"Barlow", system-ui, sans-serif',
    display: '"Barlow Semi Condensed", "Barlow", sans-serif',
  },
  radius: {
    base: 4,
    chip: 2,
  },
  layout: {
    gutterBelowMd: 16,
    gutterFromMd: 24,
    touchRowMinHeight: 44,
    touchRowMinHeightBelowMd: 48,
  },
} as const;

const { color, font, radius, layout } = tokens;

const rem = (px: number) => `${px / 16}rem`;

/** Size and line height in px, as written in the type scale. */
const scale = (size: number, lineHeight: number) => ({
  fontSize: rem(size),
  lineHeight: lineHeight / size,
});

const heading = (size: number, lineHeight: number) => ({
  ...scale(size, lineHeight),
  fontFamily: font.display,
  fontWeight: 600,
  letterSpacing: 0,
});

const focusRing = {
  outline: `2px solid ${color.guideGreen}`,
  outlineOffset: 2,
};

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: color.guideGreen,
      dark: color.guideGreenDark,
      light: color.guideGreenTint,
      contrastText: color.signWhite,
    },
    secondary: {
      main: color.asphaltMuted,
      contrastText: color.signWhite,
    },
    success: {
      main: color.guideGreen,
      dark: color.guideGreenDark,
      light: color.guideGreenTint,
      contrastText: color.signWhite,
    },
    warning: {
      main: color.workZone,
      light: color.workZoneTint,
      contrastText: color.signWhite,
    },
    info: {
      main: color.serviceBlue,
      light: color.serviceBlueTint,
      contrastText: color.signWhite,
    },
    error: {
      main: color.stopRed,
      light: color.stopRedTint,
      contrastText: color.signWhite,
    },
    text: {
      primary: color.asphalt,
      secondary: color.asphaltMuted,
    },
    background: {
      default: color.roadBase,
      paper: color.signWhite,
    },
    divider: color.rule,
  },
  typography: {
    fontFamily: font.body,
    fontWeightRegular: 400,
    fontWeightMedium: 500,
    // Only 400–600 are loaded; keeps "bold" from being synthesized.
    fontWeightBold: 600,
    h1: heading(32, 36),
    h2: heading(26, 32),
    h3: heading(22, 28),
    h4: heading(19, 24),
    h5: heading(17, 22),
    h6: heading(15, 20),
    body1: scale(16, 24),
    body2: scale(14, 20),
    caption: scale(13, 18),
    button: {
      fontFamily: font.display,
      fontWeight: 600,
      fontSize: rem(15),
      textTransform: 'none',
      letterSpacing: 0,
    },
    overline: {
      textTransform: 'none',
      letterSpacing: 0,
    },
  },
  shape: {
    borderRadius: radius.base,
  },
  spacing: 8,
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          fontVariantNumeric: 'lining-nums tabular-nums',
        },
        ':focus-visible': focusRing,
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            animationIterationCount: '1 !important',
            transitionDuration: '0.01ms !important',
            scrollBehavior: 'auto !important',
          },
        },
      },
    },
    MuiButtonBase: {
      styleOverrides: {
        // ButtonBase resets `outline`, so the focus ring is set on its focus-visible class.
        root: {
          '&.Mui-focusVisible': focusRing,
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: radius.chip,
        },
      },
    },
    MuiPaper: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        // Flat surfaces get a rule instead of a shadow; menus, popovers and dialogs keep theirs.
        root: {
          variants: [
            {
              props: { variant: 'elevation', elevation: 0 },
              style: { border: `1px solid ${color.rule}` },
            },
          ],
        },
      },
    },
    MuiCard: {
      defaultProps: {
        elevation: 0,
      },
    },
    MuiAppBar: {
      defaultProps: {
        elevation: 0,
        color: 'inherit',
      },
      styleOverrides: {
        root: {
          backgroundColor: color.signWhite,
          color: color.asphalt,
          border: 0,
          borderBottom: `1px solid ${color.rule}`,
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        size: 'small',
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottomColor: color.rule,
        },
        head: {
          backgroundColor: color.roadBase,
          fontWeight: 600,
          color: color.asphaltMuted,
          textTransform: 'none',
        },
      },
    },
    MuiContainer: {
      styleOverrides: {
        root: ({ theme }) => ({
          variants: [
            {
              props: { disableGutters: false },
              style: {
                paddingLeft: layout.gutterBelowMd,
                paddingRight: layout.gutterBelowMd,
                [theme.breakpoints.up('md')]: {
                  paddingLeft: layout.gutterFromMd,
                  paddingRight: layout.gutterFromMd,
                },
              },
            },
          ],
        }),
      },
    },
  },
});
