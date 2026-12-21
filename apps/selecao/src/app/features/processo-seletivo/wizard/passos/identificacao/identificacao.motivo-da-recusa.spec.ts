import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  type CenarioDeRecusas,
  montarCenarioDeRecusas,
  recusa,
  URL_DA_CRIACAO,
} from './identificacao-recusas.testing';

describe('Motivo da recusa da identificação', () => {
  let cenario: CenarioDeRecusas;
  beforeEach(async () => {
    cenario = await montarCenarioDeRecusas();
  });
  afterEach(() => cenario.controller.verify());

  async function recusar(status: number, errors: { code: string; message: string }[] = []) {
    const resultado = cenario.componente.persistir();
    const resposta = recusa(status, errors, 'Recusa');
    cenario.controller
      .expectOne(URL_DA_CRIACAO)
      .flush({ ...resposta.body, detail: 'Detalhe da recusa' }, resposta.opts);
    return resultado;
  }

  it('mostra o detalhe da recusa sem causas', async () => {
    expect((await recusar(422)).messages).toEqual(['Detalhe da recusa']);
  });
  it('mostra o título na falha do servidor', async () => {
    const mensagens = (await recusar(500)).messages;
    expect(mensagens).toContain('Recusa');
    expect(mensagens?.join(' ')).not.toContain('Detalhe da recusa');
  });
  it('mostra a causa quando ela existe', async () => {
    expect((await recusar(422, [{ code: 'teste', message: 'Causa da recusa' }])).messages).toEqual([
      'Causa da recusa (código teste)',
    ]);
  });
});
