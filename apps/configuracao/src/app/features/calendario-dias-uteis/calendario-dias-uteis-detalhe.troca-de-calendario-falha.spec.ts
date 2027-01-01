import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BASE,
  DIA_ESTADUAL,
  LEITURA,
  calendarioCom,
  montarDetalhe,
  problema,
  type PaginaDoDetalhe,
} from './calendario-dias-uteis.testing';

const OUTRO = '019f41cf-69fd-759a-ac6d-09acabc1b999';
const LEITURA_DO_OUTRO = `${BASE}/api/configuracao/calendarios-dias-uteis/${OUTRO}`;

describe('CalendarioDiasUteisDetalhePage — troca do calendário durante a tentativa', () => {
  let p: PaginaDoDetalhe;

  beforeEach(async () => {
    ligarRelogioControlado();
    p = await montarDetalhe([DIA_ESTADUAL]);
  });
  afterEach(() => {
    for (const req of p.http.match(() => true).filter((r) => !r.cancelled))
      req.flush(...problema(500));
    vi.useRealTimers();
    p.http.verify();
  });

  const tentarNovamente = (): HTMLButtonElement | undefined =>
    Array.from(
      (p.fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
    ).find((botao) => botao.textContent?.includes('Tentar novamente')) as
      | HTMLButtonElement
      | undefined;
  const situacao = (): string =>
    p.elemento('ui-situacao-da-nova-tentativa').textContent?.trim() ?? '';

  it('a primeira falha do calendário novo não é anunciada como nova tentativa repetida', async () => {
    p.store.recarregar();
    await p.propagar();
    p.http.expectOne(LEITURA).flush(...problema(500));
    await p.propagar();

    const tentarA = tentarNovamente();
    expect(tentarA).toBeDefined();
    tentarA?.click();
    await p.propagar();

    p.parametros.next({ id: OUTRO });
    await p.propagar();
    for (const req of p.http.match(LEITURA).filter((r) => !r.cancelled)) {
      req.flush(...problema(500));
    }
    await p.propagar();
    p.http.expectOne(LEITURA_DO_OUTRO).flush(...problema(500));
    await p.propagar();

    expect((p.fixture.nativeElement as HTMLElement).textContent).not.toContain('também falhou');
    expect(situacao()).toBe('');

    const tentarB = tentarNovamente();
    expect(tentarB).toBeDefined();
    tentarB?.click();
    await p.propagar();
    const novaTentativa = p.http.expectOne(LEITURA_DO_OUTRO);
    expect(situacao()).toContain('Tentando novamente');
    novaTentativa.flush(calendarioCom([DIA_ESTADUAL], false));
    await p.propagar();
  });
});
