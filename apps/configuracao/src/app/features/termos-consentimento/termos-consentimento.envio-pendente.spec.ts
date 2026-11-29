import { afterEach, describe, expect, it } from 'vitest';
import {
  CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
} from '../../shared/formulario/recusas.testing';
import {
  CenaDoDetalhe,
  ID,
  LEITURA,
  RASCUNHO,
  montarDetalhe,
  responderComProblema,
  termo,
} from './termos-consentimento.testing';

let cena: CenaDoDetalhe;
afterEach(() => cena.controller.verify());

const EM_PROCESSAMENTO = { type: 'about:blank', status: 409, ...CORPO_DO_PEDIDO_EM_PROCESSAMENTO };

const salvarRascunho = async () => {
  cena.botao('Salvar rascunho').click();
  await cena.propagar();
  return cena.controller.expectOne(RASCUNHO);
};

describe('rascunho do termo — envio sem desfecho', () => {
  it('pedido em processamento trava o rascunho e o reenvio leva a mesma chave e o mesmo corpo', async () => {
    cena = await montarDetalhe(ID);
    const primeira = await salvarRascunho();
    responderComProblema(primeira, {
      type: 'about:blank',
      status: 409,
      ...CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
    });
    await cena.propagar();

    expect(cena.edicao.rascunhoForm.disabled).toBe(true);
    const segunda = await salvarRascunho();
    const chave = (r: typeof primeira) => r.request.headers.get('Idempotency-Key');
    expect(chave(segunda)).toBe(chave(primeira));
    expect(segunda.request.body).toEqual(primeira.request.body);
    responderComProblema(segunda, { type: 'about:blank', status: 500, code: 'x', title: 'Erro' });
  });

  it('falha 503 com causa de campo não marca o campo e mostra o texto geral', async () => {
    cena = await montarDetalhe(ID);
    const corpo = { type: 'about:blank', status: 503, ...falhaDoServidorComCausa('BaseLegal') };
    responderComProblema(await salvarRascunho(), corpo);
    await cena.propagar();

    expect(cena.edicao.rascunhoForm.controls.baseLegal.errors).toBeNull();
    expect(cena.edicao.acaoErro()).toContain(TITULO_DA_FALHA_DO_SERVIDOR);
  });

  it('a releitura com o rascunho pendente não troca os dados, e o reenvio repete os guardados', async () => {
    cena = await montarDetalhe(ID);
    const primeira = await salvarRascunho();
    responderComProblema(primeira, EM_PROCESSAMENTO);
    await cena.propagar();

    cena.edicao.recarregarConfirmado();
    await cena.propagar();
    cena.controller.expectOne(LEITURA).flush(termo({ textoRascunho: 'Texto relido do servidor.' }));
    await cena.propagar();

    const segunda = await salvarRascunho();
    expect(segunda.request.body).toEqual(primeira.request.body);
    responderComProblema(segunda, { type: 'about:blank', status: 500, code: 'x', title: 'Erro' });
  });
});
