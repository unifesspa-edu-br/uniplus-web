import { describe, expect, it } from 'vitest';
import { temFormatoDataHoraComFuso } from './data-br.util';

describe('temFormatoDataHoraComFuso', () => {
  it('reconhece o formato com zona explícita', () => {
    expect(temFormatoDataHoraComFuso('2026-01-02T03:04:05Z')).toBe(true);
    expect(temFormatoDataHoraComFuso('2026-01-02T03:04:05.123-03:00')).toBe(true);
    expect(temFormatoDataHoraComFuso('2026-01-02T03:04:05')).toBe(false);
    expect(temFormatoDataHoraComFuso(' 2026-01-02T03:04:05Z')).toBe(false);
  });
});
