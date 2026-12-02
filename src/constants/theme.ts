/**
 * TeamUp Design System — v2.0 (Dual Theme: Deep Purple Dark Mode + Clean Modern Light Mode)
 * Centralized design tokens: colours, spacing, radii, typography, shadows.
 */

export const DarkColors = {
  // Brand / Primary
  primary: '#7C3AED',          // Electric Violet — buttons, selected nav, CTAs
  primarySoft: '#1E1538',      // Subtle violet tint — chip backgrounds, soft highlights
  primaryNavy: '#FFFFFF',      // Pure white — important headings on black bg
  secondary: '#818CF8',        // Indigo-Lavender — secondary accents, links
  secondarySoft: '#18181B',    // Neutral dark tint — subtle backgrounds

  // App Backgrounds (Pure Black / AMOLED)
  background: '#000000',       // Pure Black — screen bg
  surface: '#111114',          // Elevated dark card / sheet background
  surfaceMuted: '#1A1A1F',     // Inputs, chips, section separators
  surfaceHover: '#222228',     // Pressed / hover state on cards

  // Text
  textPrimary: '#FFFFFF',      // Pure white — main readable text
  textSecondary: '#A1A1AA',    // Crisp zinc grey — supporting text
  textMuted: '#71717A',        // Placeholders, captions, disabled labels

  // Borders & Dividers
  border: '#26262C',           // Subtle neutral dark border
  borderStrong: '#383842',     // Stronger dividers

  // Semantic
  success: '#34D399',          // Mint green
  successSoft: '#064E3B',      // Dark green tint
  warning: '#F59E0B',          // Amber
  warningSoft: '#451A03',      // Dark amber tint
  error: '#F87171',            // Soft red
  errorSoft: '#450A0A',        // Dark red tint
  info: '#38BDF8',             // Sky blue
  infoSoft: '#0C1A2E',         // Dark blue tint

  // Badge text helpers
  badgeText: '#C4B5FD',        // Light violet — text on soft badge bg
  badgeTextTeal: '#6EE7B7',    // Mint — text on success badge bg
} as const;

export const LightColors = {
  // Brand / Primary
  primary: '#4F46E5',          // Indigo — primary actions, selected nav, CTA buttons
  primarySoft: '#EEF2FF',      // Indigo tint — pill backgrounds, soft highlights
  primaryNavy: '#14213D',      // Midnight Navy — important headings
  secondary: '#14B8A6',        // Teal — positive highlights, secondary accents
  secondarySoft: '#CCFBF1',    // Teal tint — tags, chips, success highlights

  // App Backgrounds
  background: '#F8FAFC',       // Soft White — app background
  surface: '#FFFFFF',          // Pure White — cards, modals, sheets
  surfaceMuted: '#F1F5F9',     // Subtle section backgrounds
  surfaceHover: '#F8FAFC',     // Pressed / hover state

  // Text
  textPrimary: '#0F172A',      // Dark Slate — main readable text
  textSecondary: '#475569',    // Slate Grey — supporting text
  textMuted: '#64748B',        // Placeholders, captions

  // Borders & Dividers
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',

  // Semantic
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warning: '#F59E0B',
  warningSoft: '#FEF3C7',
  error: '#DC2626',
  errorSoft: '#FEF2F2',
  info: '#0EA5E9',
  infoSoft: '#E0F2FE',

  // Badge text helpers
  badgeText: '#3730A3',
  badgeTextTeal: '#0F766E',
} as const;

export type ThemeColors = {
  [K in keyof typeof DarkColors]: string;
};

/** Default static export (Dark Mode) for StyleSheet.create() compatibility */
export const Colors = DarkColors;

// ─── Spacing ─────────────────────────────────────────────────────────────────
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 40,
} as const;

// ─── Border Radii ────────────────────────────────────────────────────────────
export const Radii = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

// ─── Shadows ─────────────────────────────────────────────────────────────────
export const Shadows = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 3,
  },
  strong: {
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 5,
  },
  button: {
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
} as const;

// ─── Modern Typography (font metrics only — NO color; colour comes from dynamic styles) ──
export const Typography = {
  /** Screen titles — 30 px extrabold, tight tracking */
  pageTitle: {
    fontSize: 30,
    fontWeight: '800' as const,
    letterSpacing: -0.7,
    lineHeight: 36,
  },
  /** Subtitle below page title */
  pageSubtitle: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 20,
    letterSpacing: -0.1,
  },
  /** Section headings inside a screen */
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  /** Card titles */
  cardTitle: {
    fontSize: 16,
    fontWeight: '600' as const,
    letterSpacing: -0.2,
  },
  /** Body copy */
  body: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 21,
  },
  /** Small supporting / meta text */
  caption: {
    fontSize: 12,
    fontWeight: '500' as const,
    lineHeight: 16,
  },
  /** Button label */
  button: {
    fontSize: 15,
    fontWeight: '700' as const,
    letterSpacing: 0.1,
  },
  /** Label above form inputs */
  label: {
    fontSize: 13,
    fontWeight: '600' as const,
    marginBottom: 4,
  },
} as const;
