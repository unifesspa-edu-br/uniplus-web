import type { TestRequest } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { SituacaoDaVotacaoCodigo } from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { EncerramentoDaVotacaoComponent } from './encerramento-da-votacao.component';
import {
  CADASTRO_EM_VOTACAO,
  TelaDaVotacao,
  VOTACAO_ABERTA,
  comParticipacao,
} from './votacao.testing';

const URL_DOS_ENCERRAMENTOS = `${URL_DO_CADASTRO}/encerramentos`;
const CONDUZ = comParticipacao({ conduz: true, podeEncerrar: true });
const ENCERRADA = {
  ...CONDUZ,
  situacao: { codigo: SituacaoDaVotacaoCodigo.AGUARDA_PARECER, rotulo: 'Aguarda o parecer final' },
} as const;
const FALTAM = {
  codigo: 'uniplus.selecao.votacao.faltam_votos',
  mensagem: 'Falta 1 voto para encerrar a votação.',
};
const PRESIDENCIA = {
  codigo: 'uniplus.selecao.banca.votos_insuficientes_para_encerrar',
  mensagem: 'Aguarde os votos que faltam.',
};

describe('CadastroDaVotacaoPage: encerramento', () => {
  let tela: TelaDaVotacao;

  beforeEach(() => {
    const confirmacao = { provide: ConfirmacaoDeSaida, useValue: { confirmar: () => false } };
    tela = new TelaDaVotacao([confirmacao]);
  });

  afterEach(() => tela.desmontar());

  const secao = () => tela.todos('sel-encerramento-da-votacao section');
  const pergunta = () =>
    tela.um('sel-encerramento-da-votacao dialog').textContent?.replace(/\s+/g, ' ') ?? '';

  it('anuncia o impedimento somente a quem conduz e conserva o mínimo alcançado', async () => {
    await tela.abrirCom(comParticipacao({ conduz: true }, { faltam: 0 }));
    const estado = tela.um('sel-situacao-da-votacao [role="status"]');
    await tela.clicar('Atualizar votação');
    await tela.responderVotacao(
      comParticipacao({ conduz: true, impedimentosDoEncerramento: [PRESIDENCIA] }, { faltam: 0 }),
    );
    expect(estado.textContent).toContain('Falta o voto da presidência.');
    expect(tela.um('sel-situacao-da-votacao').textContent).toContain('Mínimo de votos alcançado');
    await tela.clicar('Atualizar votação');
    await tela.responderVotacao(comParticipacao({}, { faltam: 0 }));
    expect(tela.texto()).not.toContain('Falta o voto da presidência.');
    await tela.clicar('Atualizar votação');
    await tela.responderVotacao({ ...CONDUZ, faltam: 0 });
    expect(tela.texto()).not.toContain('Falta o voto da presidência.');
    await tela.clicar('Atualizar votação');
    await tela.responderVotacao(ENCERRADA);
    expect(tela.texto()).not.toContain('Falta o voto da presidência.');
  });

  async function confirmar(): Promise<void> {
    tela.um<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]').click();
    await tela.assentar();
  }

  async function encerrar(): Promise<TestRequest> {
    await tela.clicar('Encerrar votação');
    await confirmar();
    return tela.http.expectOne(URL_DOS_ENCERRAMENTOS);
  }

  async function aceitar(pedido: TestRequest, corpo: object = {}): Promise<void> {
    const encerrada = { votacaoId: 'v1', numeroDaVotacao: 1, ...corpo };
    pedido.flush(encerrada, { status: 201, statusText: 'Created' });
    await tela.assentar();
  }

  it('confirma dizendo quantos faltam votar e encerra sem a versão do cadastro', async () => {
    await tela.abrirCom(CONDUZ);

    await tela.clicar('Encerrar votação');
    expect(pergunta()).toContain('1 integrante ainda não votou.');
    tela.http.expectNone(URL_DOS_ENCERRAMENTOS);
    await confirmar();
    const pedido = tela.http.expectOne(URL_DOS_ENCERRAMENTOS);
    expect(pedido.request.headers.has('If-Match')).toBe(false);
    expect(pedido.request.body).toEqual({ numeroDaVotacao: 1 });
    await aceitar(pedido);

    await tela.responder(CADASTRO_EM_VOTACAO);
    await tela.responderVotacao(ENCERRADA);
    expect(tela.texto()).toContain('A votação foi encerrada.');
    expect(secao()).toHaveLength(0);
  });

  it.each([
    ['outra votação começa', { ...CONDUZ, numeroDaVotacao: 2, votacaoAnteriorSemDecisao: 1 }],
    ['outra pessoa encerra a votação', ENCERRADA],
  ])('fecha a confirmação quando %s, sem enviar nada', async (_caso, relida) => {
    await tela.abrirCom(CONDUZ);
    await tela.clicar('Encerrar votação');

    await tela.clicar('Atualizar votação');
    await tela.responderVotacao(relida);

    expect(tela.um<HTMLDialogElement>('sel-encerramento-da-votacao dialog').open).toBe(false);
    expect(secao()[0]?.textContent).toContain('A votação mudou durante a confirmação');
    expect(document.activeElement?.textContent).toContain('Nada foi enviado.');
    tela.http.expectNone(URL_DOS_ENCERRAMENTOS);
  });

  it('relida a mesma votação, a confirmação fica aberta e encerra a perguntada', async () => {
    await tela.abrirCom(CONDUZ);
    await tela.clicar('Encerrar votação');

    await tela.clicar('Atualizar votação');
    await tela.responderVotacao({ ...CONDUZ, votosRegistrados: 2, faltam: 0 });
    await confirmar();

    const pedido = tela.http.expectOne(URL_DOS_ENCERRAMENTOS);
    expect(pedido.request.body).toEqual({ numeroDaVotacao: 1 });
    await aceitar(pedido);
    await tela.responder(CADASTRO_EM_VOTACAO);
    await tela.responderVotacao(ENCERRADA);
  });

  it('cancelada a confirmação, nada é enviado', async () => {
    await tela.abrirCom(CONDUZ);
    await tela.clicar('Encerrar votação');

    tela.um<HTMLButtonElement>('[data-testid="confirm-dialog-cancel"]').click();
    await tela.assentar();

    tela.http.expectNone(URL_DOS_ENCERRAMENTOS);
  });

  it('com o encerramento em curso, a saída pede confirmação; respondido, não pede', async () => {
    await tela.abrirCom(CONDUZ);
    const pedido = await encerrar();

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);

    await aceitar(pedido);
    await tela.responder(CADASTRO_EM_VOTACAO);
    await tela.responderVotacao(ENCERRADA);
    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(true);
  });

  it('sem decisão, anuncia a votação seguinte e oferece o voto de novo', async () => {
    await tela.abrirCom(CONDUZ);

    await aceitar(await encerrar(), { novaVotacao: 2 });

    await tela.responder(CADASTRO_EM_VOTACAO);
    await tela.responderVotacao({ ...CONDUZ, numeroDaVotacao: 2, votacaoAnteriorSemDecisao: 1 });
    expect(tela.texto()).toContain('A votação 1 terminou sem decisão, e a votação 2 está aberta.');
    expect(tela.botao('Registrar voto')).toBeDefined();
  });

  it('avisa na confirmação quando o próprio voto foi preenchido e não enviado', async () => {
    await tela.abrirCom(CONDUZ);
    tela.um<HTMLInputElement>('sel-formulario-do-voto input[value="FAVORAVEL"]').click();
    await tela.assentar();

    await tela.clicar('Encerrar votação');

    expect(pergunta()).toContain('O que você preencheu no seu voto não foi enviado.');
  });

  it('quem conduz e ainda não pode encerrar lê o motivo, sem o botão', async () => {
    await tela.abrirCom(comParticipacao({ conduz: true, impedimentosDoEncerramento: [FALTAM] }));

    expect(secao()[0]?.textContent).toContain(FALTAM.mensagem);
    expect(tela.todos('sel-encerramento-da-votacao section button')).toHaveLength(0);
  });

  it('mostra o mínimo alcançado e o impedimento em suas seções', async () => {
    await tela.abrirCom(
      comParticipacao({ conduz: true, impedimentosDoEncerramento: [PRESIDENCIA] }, { faltam: 0 }),
    );
    expect(secao()[0]?.textContent).toContain('Falta o voto da presidência.');
    expect(tela.um('sel-situacao-da-votacao').textContent).toContain('Mínimo de votos alcançado');
  });

  it('informa que falta o voto da presidência na recusa do encerramento', async () => {
    await tela.abrirCom(CONDUZ);
    await tela.recusar(await encerrar(), 422, {
      code: PRESIDENCIA.codigo,
      detail: PRESIDENCIA.mensagem,
    });
    expect(secao()[0]?.textContent).toContain('Falta o voto da presidência.');
    await tela.responderVotacao(CONDUZ);
  });

  it('quem não conduz não vê o encerramento', async () => {
    await tela.abrirCom(comParticipacao({ impedimentosDoEncerramento: [FALTAM] }));

    expect(secao()).toHaveLength(0);
  });

  it('recusado, mostra o motivo e relê a votação; o voto enviado depois tira o aviso', async () => {
    await tela.abrirCom(CONDUZ);
    await tela.recusar(await encerrar(), 422, { code: FALTAM.codigo, detail: FALTAM.mensagem });
    await tela.responderVotacao(CONDUZ);
    expect(secao()[0]?.textContent).toContain('Não foi possível encerrar a votação');

    tela.um<HTMLInputElement>('sel-formulario-do-voto input[value="FAVORAVEL"]').click();
    tela.um<HTMLInputElement>('sel-lista-de-conferencia input[value="ATENDIDO"]').click();
    await tela.assentar();
    await tela.escrever(tela.um('sel-formulario-do-voto textarea'), 'Minha conferência.');
    await tela.clicar('Registrar voto');

    expect(secao()[0]?.textContent).not.toContain('Não foi possível encerrar a votação');
    tela.http.expectOne(`${URL_DO_CADASTRO}/votos`);
  });

  it('sem confirmar o acesso, a confirmação se fecha e o encerramento fica indisponível', async () => {
    await tela.abrirCom(CONDUZ);
    await tela.clicar('Encerrar votação');

    const encerramento = tela.fixture.debugElement.query(
      By.directive(EncerramentoDaVotacaoComponent),
    );
    void encerramento.injector.get(LeituraDoCadastro).conferirAcesso();
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});

    const dialogo = tela.um<HTMLDialogElement>('sel-encerramento-da-votacao dialog');
    expect(dialogo.open).toBe(false);
    const botao = tela.botao('Encerrar votação');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(botao)).toBe('Confirme o seu acesso a este cadastro antes de encerrar.');
    await tela.clicar('Encerrar votação');
    expect(dialogo.open).toBe(false);
  });

  it('o encerramento e a confirmação não têm violação de estrutura nem de nomes', async () => {
    await tela.abrirCom(comParticipacao({ conduz: true, podeEncerrar: true }, VOTACAO_ABERTA));
    await tela.clicar('Encerrar votação');

    // O jsdom não desenha: o contraste se confere nas folhas de estilo do shared-ui.
    const resultado = await axe.run(tela.elemento, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations.map((violacao) => violacao.id)).toEqual([]);
  });
});
