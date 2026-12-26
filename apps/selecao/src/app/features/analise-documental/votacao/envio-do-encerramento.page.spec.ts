import type { TestRequest } from '@angular/common/http/testing';
import { SituacaoDaVotacaoCodigo, type VotacaoDto } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EnvioDaVotacaoNaTela, chaveDe } from './envio-sem-resposta.testing';
import { ENCERRAMENTO_TALVEZ_REGISTRADO, MENSAGENS_DO_ENCERRAMENTO } from './textos-da-votacao';
import { comParticipacao } from './votacao.testing';

const CONDUZ = comParticipacao({ conduz: true, podeEncerrar: true });
const ENCERRADA: VotacaoDto = {
  ...CONDUZ,
  situacao: { codigo: SituacaoDaVotacaoCodigo.AGUARDA_PARECER, rotulo: 'Aguarda o parecer final' },
};
const SEGUINTE: VotacaoDto = { ...CONDUZ, numeroDaVotacao: 2, votacaoAnteriorSemDecisao: 1 };
const DEVOLVIDA: VotacaoDto = { ...CONDUZ, numeroDaVotacao: 3 };

describe('envio do encerramento sem resposta', () => {
  let envio: EnvioDaVotacaoNaTela;

  beforeEach(() => {
    envio = new EnvioDaVotacaoNaTela();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    envio.tela.desmontar();
  });

  async function confirmarOEncerramento(): Promise<TestRequest> {
    await envio.tela.clicar('Encerrar votação');
    await envio.marcar('[data-testid="confirm-dialog-confirm"]');
    return envio.pedidoDe('/encerramentos');
  }

  async function enviar(): Promise<TestRequest> {
    await envio.tela.abrirCom(CONDUZ);
    return confirmarOEncerramento();
  }

  it.each([
    ['a votação já não está aberta', ENCERRADA],
    ['abriu a votação seguinte', SEGUINTE],
  ])('quando %s, informa o encerramento sem dizer de quem foi', async (_caso, relida) => {
    await envio.perder(await enviar());

    expect(envio.tela.texto()).toContain(MENSAGENS_DO_ENCERRAMENTO.consultando);
    await envio.consultaMostra(relida);

    expect(envio.tela.texto()).toContain('A votação foi encerrada.');
    expect(envio.tela.texto()).not.toMatch(/você encerrou|encerrada por/i);
    expect(envio.sair()).toBe(true);
    envio.tela.http.expectNone(() => true);
  });

  it('com o encerramento não registrado, libera e repete com a mesma chave', async () => {
    const primeiro = await enviar();
    await envio.perder(primeiro);

    await envio.consultaMostra(CONDUZ);

    expect(envio.tela.texto()).toContain(MENSAGENS_DO_ENCERRAMENTO['nao-registrado']);
    const segundo = await confirmarOEncerramento();
    expect(chaveDe(segundo)).toBe(chaveDe(primeiro));
    expect(segundo.request.body).toEqual(primeiro.request.body);
    segundo.flush({ numeroDaVotacao: 1 }, { status: 201, statusText: 'Created' });
    await envio.tela.assentar();
    await envio.reler(ENCERRADA);
  });

  it('com outra votação sem relação com a enviada, não afirma o resultado', async () => {
    await envio.perder(await enviar());

    await envio.consultaMostra(DEVOLVIDA);

    expect(envio.tela.texto()).toContain(MENSAGENS_DO_ENCERRAMENTO.diferente);
    expect(envio.tela.texto()).not.toContain('Consultar de novo');
    envio.tela.http.expectNone(() => true);
  });

  it('com a consulta sem resposta, o botão espera a nova consulta', async () => {
    await envio.perder(await enviar());
    await envio.tela.recusar(envio.tela.pedidoDaVotacao(), 500, {});

    expect(envio.tela.texto()).toContain(MENSAGENS_DO_ENCERRAMENTO['sem-consulta']);
    const botao = envio.tela.botao('Encerrar votação');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(envio.tela.motivoDo(botao)).toContain('é preciso saber se a votação foi encerrada');
    await envio.tela.clicar('Consultar de novo');
    await envio.consultaMostra(ENCERRADA);
  });

  it('com o envio em andamento, sair avisa que a votação pode ter sido encerrada', async () => {
    const pedido = await enviar();

    expect(envio.sair()).toBe(false);
    expect(envio.confirmar).toHaveBeenCalledExactlyOnceWith(
      `${ENCERRAMENTO_TALVEZ_REGISTRADO} Sair mesmo assim?`,
    );

    await envio.perder(pedido);
    await envio.consultaMostra(ENCERRADA);
  });
});
