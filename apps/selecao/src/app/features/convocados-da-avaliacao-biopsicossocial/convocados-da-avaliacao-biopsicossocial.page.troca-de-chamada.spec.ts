import { afterEach, describe, expect, it } from 'vitest';

import { botaoComTexto, recusar, textoDe } from '../acompanhamento/bancas/dialogos.testing';
import {
  CHAMADAS,
  PESSOAS,
  PRIMEIRA,
  SEGUNDA,
  assentar,
  montar,
  responderLista,
  resumoDa,
  type PaginaMontada,
} from './convocados.testing';

describe('ConvocadosDaAvaliacaoBiopsicossocialPage: troca de chamada na nova tentativa', () => {
  let pagina: PaginaMontada;

  afterEach(() => pagina.http.verify());

  const raiz = (): HTMLElement => pagina.fixture.nativeElement as HTMLElement;
  const seletorDaChamada = (): HTMLSelectElement =>
    raiz().querySelector('select') as HTMLSelectElement;

  async function abrirComResumoFalho(): Promise<void> {
    pagina = montar();
    pagina.http.expectOne(CHAMADAS).flush({ chamadas: [PRIMEIRA, SEGUNDA] });
    await assentar(pagina.fixture);
    recusar(pagina.http.expectOne(resumoDa(SEGUNDA.id)), 503);
    responderLista(pagina, SEGUNDA.id, PESSOAS);
    await assentar(pagina.fixture);
  }

  it('trocar a chamada recomeça o acompanhamento dos totais', async () => {
    await abrirComResumoFalho();

    botaoComTexto(pagina.fixture, 'Tentar novamente').click();
    await assentar(pagina.fixture);
    const retryDaSegunda = pagina.http.expectOne(resumoDa(SEGUNDA.id));

    const seletor = seletorDaChamada();
    seletor.value = PRIMEIRA.id;
    seletor.dispatchEvent(new Event('change'));
    await assentar(pagina.fixture);
    expect(retryDaSegunda.cancelled).toBe(true);
    const resumoDaPrimeira = pagina.http.expectOne(resumoDa(PRIMEIRA.id));
    const pedidoDaLista = pagina.http.expectOne((req) =>
      req.url.includes(`/chamadas/${PRIMEIRA.id}/convocados-da-avaliacao-biopsicossocial/consulta`),
    );
    resumoDaPrimeira.flush(
      { type: 'about:blank', title: 'Recusado', status: 503, code: 'uniplus.erro', traceId: '' },
      {
        status: 503,
        statusText: 'Recusado',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    pedidoDaLista.flush(PESSOAS, { headers: { 'X-Total-Count': String(PESSOAS.length) } });
    await assentar(pagina.fixture);

    expect(textoDe(pagina.fixture)).not.toContain('também falhou');
    expect(botaoComTexto(pagina.fixture, 'Tentar novamente')).toBeTruthy();
  });
});
