import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ESCOLHAS_PERDIDAS } from '../../comum-das-bancas/confirmacao-de-saida';
import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import {
  CADASTRO_DEVOLVIDO,
  DEVOLUCAO_TALVEZ_REGISTRADA,
  MENSAGENS_DA_DEVOLUCAO,
} from '../devolucao/devolucao-do-cadastro';
import { PARECER } from '../parecer/parecer.testing';
import { APURADA, CADASTRO_EM_VOTACAO, TelaDaVotacao, VOTACAO_ABERTA } from './votacao.testing';

const PODE_DEVOLVER = {
  ...CADASTRO_EM_VOTACAO,
  podeDevolver: true,
  impedimentosDaDevolucao: [],
};

const DEVOLVIDO = {
  ...CADASTRO_EM_VOTACAO,
  ultimaDevolucao: { justificativa: 'Conferir a renda.', devolvidaEm: '2027-02-06T12:00:00Z' },
};

describe('CadastroDaVotacaoPage: devolução', () => {
  let tela: TelaDaVotacao;

  beforeEach(() => {
    tela = new TelaDaVotacao();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  async function escreverJustificativa(): Promise<void> {
    await tela.clicar('Devolver para nova análise');
    await tela.escrever(tela.um('sel-devolver-cadastro-dialog textarea'), 'Conferir a renda.');
  }

  it('sem a API dizer que pode, a devolução não aparece', async () => {
    await tela.abrirCom(VOTACAO_ABERTA);

    expect(tela.todos('sel-devolver-cadastro button')).toHaveLength(0);
  });

  it('devolvido o cadastro, relê o cadastro e a votação, que volta a ter votos por dar', async () => {
    await tela.abrirCom(VOTACAO_ABERTA, PODE_DEVOLVER);
    await escreverJustificativa();

    await tela.clicar('Confirmar devolução');
    tela.http
      .expectOne(`${URL_DO_CADASTRO}/devolucoes`)
      .flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();

    await tela.responder(CADASTRO_EM_VOTACAO);
    await tela.responderVotacao({ ...VOTACAO_ABERTA, numeroDaVotacao: 2, votosRegistrados: 0 });
    expect(tela.texto()).toContain('Cadastro devolvido para nova análise.');
    expect(tela.texto()).not.toMatch(/empate|terminou sem decisão/i);
  });

  it('com a votação encerrada e sem parecer, devolve e passa à votação nova, sem o resultado', async () => {
    await tela.abrirCom(APURADA, PODE_DEVOLVER);
    await escreverJustificativa();

    await tela.clicar('Confirmar devolução');
    tela.http
      .expectOne(`${URL_DO_CADASTRO}/devolucoes`)
      .flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responder(CADASTRO_EM_VOTACAO);
    await tela.responderVotacao({ ...VOTACAO_ABERTA, numeroDaVotacao: 3, votosRegistrados: 0 });

    expect(tela.titulos('h2')).not.toContain('Resultado da votação');
    expect(tela.texto()).not.toMatch(/empate|terminou sem decisão/i);
  });

  it('com a justificativa escrita e não enviada, sair pergunta antes', async () => {
    const perguntar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await tela.abrirCom(VOTACAO_ABERTA, PODE_DEVOLVER);
    await escreverJustificativa();

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(perguntar).toHaveBeenCalledExactlyOnceWith(`${ESCOLHAS_PERDIDAS} Sair mesmo assim?`);
  });

  async function devolverSemResposta(): Promise<void> {
    await tela.abrirCom(VOTACAO_ABERTA, PODE_DEVOLVER);
    await escreverJustificativa();
    await tela.clicar('Confirmar devolução');
    tela.http.expectOne(`${URL_DO_CADASTRO}/devolucoes`).error(new ProgressEvent('error'));
    await tela.assentar();
  }

  /** A consulta da situação e a releitura do cadastro e da votação. */
  async function consultaMostra(cadastro = CADASTRO_EM_VOTACAO): Promise<void> {
    await tela.responder(cadastro);
    await tela.responder(cadastro);
    await tela.responderVotacao(VOTACAO_ABERTA);
  }

  it('sem resposta, com o cadastro devolvido, informa e não oferece repetir', async () => {
    await devolverSemResposta();

    await consultaMostra(DEVOLVIDO);

    expect(tela.texto()).toContain(CADASTRO_DEVOLVIDO);
    expect(tela.todos('dialog[open]')).toHaveLength(0);
    tela.http.expectNone(() => true);
  });

  it('sem resposta, com o cadastro não devolvido, mantém a justificativa e libera', async () => {
    await devolverSemResposta();

    await consultaMostra(PODE_DEVOLVER);

    expect(tela.texto()).toContain(MENSAGENS_DA_DEVOLUCAO['nao-registrado']);
    const campo = tela.um<HTMLTextAreaElement>('sel-devolver-cadastro-dialog textarea');
    expect(campo.value).toBe('Conferir a renda.');
    expect(tela.botao('Confirmar devolução').getAttribute('aria-disabled')).not.toBe('true');
  });

  it('com a justificativa mudada guardada para copiar, sair pergunta antes', async () => {
    const perguntar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await devolverSemResposta();
    await consultaMostra(PODE_DEVOLVER);
    const campo = tela.um<HTMLTextAreaElement>('sel-devolver-cadastro-dialog textarea');
    await tela.escrever(campo, 'Conferir também a identidade.');

    await tela.clicar('Consultar de novo');
    await consultaMostra(DEVOLVIDO);

    const copia = tela.um('sel-devolver-cadastro sel-escritos-por-copiar').textContent;
    expect(copia).toContain('Conferir também a identidade.');
    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(perguntar).toHaveBeenCalledExactlyOnceWith(`${ESCOLHAS_PERDIDAS} Sair mesmo assim?`);
  });

  it('sem resposta, com parecer novo, não afirma que não devolveu nem reenvia', async () => {
    await devolverSemResposta();

    await consultaMostra({ ...CADASTRO_EM_VOTACAO, parecerVigente: PARECER });

    expect(tela.texto()).toContain(MENSAGENS_DA_DEVOLUCAO.diferente);
    expect(tela.texto()).not.toContain(MENSAGENS_DA_DEVOLUCAO['nao-registrado']);
    tela.http.expectNone(() => true);
  });

  it('com a devolução em andamento, sair avisa que ela pode ter sido registrada', async () => {
    const perguntar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await tela.abrirCom(VOTACAO_ABERTA, PODE_DEVOLVER);
    await escreverJustificativa();
    await tela.clicar('Confirmar devolução');
    const pedido = tela.http.expectOne(`${URL_DO_CADASTRO}/devolucoes`);

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(perguntar).toHaveBeenCalledExactlyOnceWith(
      `${DEVOLUCAO_TALVEZ_REGISTRADA} Sair mesmo assim?`,
    );
    pedido.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responder(CADASTRO_EM_VOTACAO);
    await tela.responderVotacao(VOTACAO_ABERTA);
  });

  it('acesso perdido com a devolução em andamento, sair não pergunta e o aceite é informado', async () => {
    const perguntar = vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar');
    await tela.abrirCom(VOTACAO_ABERTA, { ...PODE_DEVOLVER, podeRevelarCpf: true });
    await escreverJustificativa();
    await tela.clicar('Confirmar devolução');
    const pedido = tela.http.expectOne(`${URL_DO_CADASTRO}/devolucoes`);
    await tela.clicar('Mostrar CPF');
    const revelacao = tela.http.expectOne(({ url }) => url.endsWith('/cpf/revelacao'));
    await tela.recusar(revelacao, 404, { code: 'uniplus.selecao.avaliacao.nao_encontrada' });

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(true);
    expect(perguntar).not.toHaveBeenCalled();
    pedido.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    expect(tela.um('sel-cadastro-retirado').textContent).toContain(CADASTRO_DEVOLVIDO);
    tela.http.expectNone(() => true);
  });
});
