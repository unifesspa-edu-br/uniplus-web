import type { TestRequest } from '@angular/common/http/testing';
import {
  RespostaDaConferenciaCodigo,
  SentidoDoMotivoCodigo,
  type VotacaoDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { dadosGuardados } from '../cadastro/dados-guardados.testing';
import { EnvioDaVotacaoNaTela, chaveDe } from './envio-sem-resposta.testing';
import {
  MENSAGENS_DO_VOTO,
  VOTO_REGISTRADO,
  VOTO_REGISTRADO_SEM_AS_MUDANCAS,
  VOTO_SEM_ACESSO,
  VOTO_TALVEZ_REGISTRADO,
} from './textos-da-votacao';
import { CADASTRO_EM_VOTACAO, VOTACAO_ABERTA, comParticipacao } from './votacao.testing';

const OBSERVACAO = 'Minha conferência.';
const COM_O_ENVIADO = comParticipacao({
  podeVotar: true,
  meuVoto: {
    sentido: { codigo: SentidoDoMotivoCodigo.FAVORAVEL, rotulo: 'Favorável' },
    marcacoes: [
      { chave: 'c1', texto: 'Item conferido', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
    ],
    observacao: OBSERVACAO,
  },
});
const SEGUINTE: VotacaoDto = {
  ...VOTACAO_ABERTA,
  numeroDaVotacao: 2,
  votacaoAnteriorSemDecisao: 1,
};

describe('envio do voto sem resposta', () => {
  let envio: EnvioDaVotacaoNaTela;

  beforeEach(() => {
    envio = new EnvioDaVotacaoNaTela();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    envio.tela.desmontar();
  });

  const observacao = () => envio.tela.um<HTMLTextAreaElement>('sel-formulario-do-voto textarea');
  const botao = () => envio.tela.botao('Registrar voto');

  async function enviar(): Promise<TestRequest> {
    await envio.tela.abrirCom(VOTACAO_ABERTA);
    await envio.marcar('sel-formulario-do-voto input[value="FAVORAVEL"]');
    await envio.marcar('sel-lista-de-conferencia input[value="ATENDIDO"]');
    await envio.tela.escrever(observacao(), OBSERVACAO);
    await envio.tela.clicar('Registrar voto');
    return envio.pedidoDe('/votos');
  }

  it('consulta a API e, com o voto registrado, informa sem deixar envio pendente', async () => {
    await envio.perder(await enviar());

    expect(envio.tela.texto()).toContain(MENSAGENS_DO_VOTO.consultando);
    expect(botao().getAttribute('aria-disabled')).toBe('true');
    expect(envio.tela.motivoDo(botao())).toContain('é preciso saber se o voto foi registrado');
    expect(observacao().disabled).toBe(true);
    await envio.consultaMostra(COM_O_ENVIADO);

    expect(envio.tela.texto()).toContain(VOTO_REGISTRADO);
    expect(envio.tela.texto()).not.toContain(MENSAGENS_DO_VOTO.consultando);
    expect(envio.sair()).toBe(true);
    envio.tela.http.expectNone(() => true);
  });

  it('com o voto não registrado, mantém o preenchido e repete com a mesma chave', async () => {
    const primeiro = await enviar();
    await envio.perder(primeiro);

    await envio.consultaMostra(VOTACAO_ABERTA);

    expect(envio.tela.texto()).toContain(MENSAGENS_DO_VOTO['nao-registrado']);
    expect(document.activeElement?.getAttribute('role')).toBe('status');
    expect(observacao().value).toBe(OBSERVACAO);
    await envio.tela.clicar('Registrar voto');
    const segundo = envio.pedidoDe('/votos');
    expect(chaveDe(segundo)).toBe(chaveDe(primeiro));
    expect(segundo.request.body).toEqual(primeiro.request.body);
    segundo.flush({ votoId: 'v1', numeroDaVotacao: 1 }, { status: 201, statusText: 'Created' });
    await envio.tela.assentar();
    await envio.reler(COM_O_ENVIADO);
  });

  it('com a votação já trocada, não dá o voto por registrado nem convida a repetir', async () => {
    await envio.perder(await enviar());

    await envio.consultaMostra(SEGUINTE);

    expect(envio.tela.texto()).toContain(MENSAGENS_DO_VOTO.diferente);
    expect(envio.tela.texto()).not.toContain(MENSAGENS_DO_VOTO['nao-registrado']);
    expect(envio.tela.texto()).not.toContain('Consultar de novo');
    envio.tela.http.expectNone(() => true);
  });

  it('com a consulta também sem resposta, só consulta de novo', async () => {
    await envio.perder(await enviar());
    await envio.tela.recusar(envio.tela.pedidoDaVotacao(), 500, {});

    expect(envio.tela.texto()).toContain(MENSAGENS_DO_VOTO['sem-consulta']);
    expect(botao().getAttribute('aria-disabled')).toBe('true');
    await envio.tela.clicar('Consultar de novo');
    await envio.consultaMostra(COM_O_ENVIADO);

    expect(envio.tela.texto()).toContain(VOTO_REGISTRADO);
  });

  it('o que muda depois do envio não é dado como registrado nem sai da tela', async () => {
    await envio.perder(await enviar());
    await envio.consultaMostra(VOTACAO_ABERTA);
    await envio.tela.escrever(observacao(), 'Revi o documento.');

    await envio.tela.clicar('Consultar de novo');
    await envio.consultaMostra(COM_O_ENVIADO);

    expect(envio.tela.texto()).toContain(VOTO_REGISTRADO_SEM_AS_MUDANCAS);
    expect(observacao().value).toBe('Revi o documento.');
    expect(envio.sair()).toBe(false);
  });

  it('com o envio em andamento, sair avisa que o voto pode ter sido registrado', async () => {
    const pedido = await enviar();

    expect(envio.sair()).toBe(false);
    expect(envio.confirmar).toHaveBeenCalledExactlyOnceWith(
      `${VOTO_TALVEZ_REGISTRADO} Sair mesmo assim?`,
    );

    await envio.perder(pedido);
    await envio.consultaMostra(COM_O_ENVIADO);
  });

  it.each([
    ['a repetição é recusada por fim do acesso', true],
    ['a consulta é recusada', false],
  ])('quando %s, descarta o que foi lido e sai sem perguntar', async (_caso, naRepeticao) => {
    await envio.perder(await enviar());
    if (naRepeticao) {
      await envio.consultaMostra(VOTACAO_ABERTA);
      await envio.tela.clicar('Registrar voto');
      const recusa = { code: 'uniplus.selecao.avaliacao.nao_atribuida_a_voce' };
      await envio.tela.recusar(envio.pedidoDe('/votos'), 409, recusa);
    } else {
      await envio.tela.recusar(envio.tela.pedidoDaVotacao(), 404, {});
    }

    expect(envio.tela.um('sel-cadastro-retirado').textContent).toContain(VOTO_SEM_ACESSO);
    const lidos = [CADASTRO_EM_VOTACAO.nome ?? '', CADASTRO_EM_VOTACAO.numeroInscricao];
    expect(dadosGuardados(envio.tela.fixture.componentRef, lidos)).toEqual([]);
    expect(envio.tela.um('sel-escritos-nao-enviados').textContent).toContain(OBSERVACAO);
    expect(envio.sair()).toBe(true);
    expect(envio.confirmar).not.toHaveBeenCalled();
    envio.tela.http.expectNone(() => true);
  });
});
