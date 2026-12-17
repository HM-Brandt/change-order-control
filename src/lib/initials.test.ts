import { describe, expect, it } from 'vitest';
import { getInitials } from './initials';

// header-title-user-home 1.2 (spec session-auth "Cerrar sesión y usuario actual"): the first letter
// of the first and of the last word, in upper case.
describe('getInitials (header-title-user-home 1.2)', () => {
  it.each([
    ['Glen Harper', 'GH'],
    ['Morgan Reed', 'MR'],
    ['Dana Marie Whitfield', 'DW'],
    ['Dana Marie Whitfield-Montgomery de la Fuente Castellanos', 'DC'],
    ['glen harper', 'GH'],
    ['Glen', 'G'],
    ['boss@example.com', 'B'],
    ['  Glen \t  Harper \n', 'GH'],
    ['élan ñandú', 'ÉÑ'],
    ['', ''],
    ['   ', ''],
  ])('%j gives %j', (name, initials) => {
    expect(getInitials(name)).toBe(initials);
  });

  it('does not cut in half a letter outside the BMP', () => {
    expect(getInitials('𝒢len 𝓗arper')).toBe('𝒢𝓗');
  });
});
