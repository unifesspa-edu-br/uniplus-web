import { describe, expect, it } from 'vitest';
import {
  ID_AVALIACAO,
  PROCESSO_ID,
  PROBLEM_JSON,
  ROTA_ETAPAS,
  ROTA_FASES,
} from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Motivo da recusa do cronograma', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  for (const destino of ['fases', 'etapas'] as const) {
    async function recusar(status: number, errors: { code: string; message: string }[] = []) {
      tela.store.processoSeletivoId.set(PROCESSO_ID);
      tela.comFases(ID_AVALIACAO);
      tela.comUmaEtapa();
      const gravacao = tela.componente.persistir();
      if (destino === 'etapas') {
        tela.controller
          .expectOne(ROTA_FASES)
          .flush(null, { status: 204, statusText: 'No Content' });
        await tela.proximoPasso();
      }
      tela.controller.expectOne(destino === 'fases' ? ROTA_FASES : ROTA_ETAPAS).flush(
        {
          type: 'about:blank',
          title: 'Recusa',
          detail: 'Detalhe da recusa',
          status,
          code: 'teste',
          traceId: 'teste',
          errors,
        },
        { status, statusText: 'Recusa', headers: PROBLEM_JSON },
      );
      return gravacao;
    }

    it(`${destino}: mostra o detalhe da recusa sem causas`, async () => {
      expect((await recusar(422)).messages).toEqual(['Detalhe da recusa']);
    });
    it(`${destino}: mostra o título na falha do servidor`, async () => {
      expect((await recusar(500)).messages).toEqual(['Recusa']);
    });
    it(`${destino}: mostra a causa quando ela existe`, async () => {
      expect(
        (await recusar(422, [{ code: 'teste', message: 'Causa da recusa' }])).messages,
      ).toEqual(['Causa da recusa (código teste)']);
    });
  }
});
