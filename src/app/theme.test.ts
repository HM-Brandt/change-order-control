import { describe, expect, it } from 'vitest';
import { theme, tokens } from './theme';

describe('theme (D2, light only)', () => {
  it('uses the light palette', () => {
    expect(theme.palette.mode).toBe('light');
  });

  it('uses guide green as primary and work-zone orange as warning', () => {
    expect(theme.palette.primary.main).toBe('#00704A');
    expect(theme.palette.warning.main).toBe('#C2410C');
  });

  it('sets Barlow as the base font family', () => {
    expect(theme.typography.fontFamily).toContain('Barlow');
  });

  it('builds the theme from the exported tokens', () => {
    expect(tokens.color.guideGreen).toBe('#00704A');
    expect(tokens.color.workZone).toBe('#C2410C');
    expect(tokens.font.body).toContain('Barlow');
    expect(theme.palette.primary.main).toBe(tokens.color.guideGreen);
    expect(theme.palette.warning.main).toBe(tokens.color.workZone);
    expect(theme.typography.fontFamily).toBe(tokens.font.body);
  });
});
