import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CALENDARIO_ID,
  LEITURA,
  calendarioCom,
  montarDetalhe,
  type PaginaDoDetalhe,
} from './calendario-dias-uteis.testing';

describe('cópia pelo detalhe', () => {
  let pagina: PaginaDoDetalhe;
  beforeEach(async () => {
    ligarRelogioControlado();
    pagina = await montarDetalhe([]);
  });
  afterEach(() => {
    pagina.http.verify();
    vi.useRealTimers();
  });

  it('oferece a cópia junto à orientação quando há cobertura', () => {
    const link = pagina.elemento<HTMLAnchorElement>('a.btn--secondary');
    expect(link.textContent).toContain('Criar calendário a partir deste');
    expect(link.getAttribute('href')).toBe(`/calendario-dias-uteis/novo?copiarDe=${CALENDARIO_ID}`);
    expect(link.previousElementSibling?.textContent).toContain('ampliar');
  });

  it('oferece a cópia no aviso quando não há cobertura', async () => {
    pagina.store.recarregar();
    await pagina.propagar();
    pagina.http.expectOne(LEITURA).flush(calendarioCom([], false, false));
    await pagina.propagar();
    const link = pagina.elemento<HTMLAnchorElement>('ui-alert a');
    expect(link.textContent).toContain('Criar calendário a partir deste');
    expect(link.getAttribute('href')).toBe(`/calendario-dias-uteis/novo?copiarDe=${CALENDARIO_ID}`);
  });
});
