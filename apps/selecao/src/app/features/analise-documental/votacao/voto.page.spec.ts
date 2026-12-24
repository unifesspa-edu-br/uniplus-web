import type { TestRequest } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import {
  RespostaDaConferenciaCodigo,
  type VotacaoDto,
  SentidoDoMotivoCodigo,
} from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { TelaDoCadastro, URL_DO_CADASTRO, cadastroAberto } from '../cadastro/cadastro.testing';
import { AVISO_DE_SAIDA_DA_VOTACAO, CadastroDaVotacaoPage } from './cadastro-da-votacao.page';
import { VOTACAO_ABERTA } from './votacao.testing';

const URL_DA_VOTACAO = `${URL_DO_CADASTRO}/votacao`;
const URL_DOS_VOTOS = `${URL_DO_CADASTRO}/votos`;
const ROTA = convertToParamMap({
  id: 'p',
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  avaliacaoId: 'a1',
});
const CADASTRO = cadastroAberto({
  atribuidaAMim: false,
  itensDeConferencia: [{ chave: 'c1', texto: 'Documento legível' }],
});
const confirmarSaida = vi.fn(() => false);

function comParticipacao(
  participacao: Partial<VotacaoDto['minhaParticipacao']>,
  votacao: Partial<VotacaoDto> = {},
): VotacaoDto {
  const minhaParticipacao = { ...VOTACAO_ABERTA.minhaParticipacao, ...participacao };
  return { ...VOTACAO_ABERTA, ...votacao, minhaParticipacao };
}

const COM_MEU_VOTO = comParticipacao({
  meuVoto: {
    sentido: { codigo: SentidoDoMotivoCodigo.FAVORAVEL, rotulo: 'Favorável' },
    marcacoes: [{ chave: 'c1', resposta: RespostaDaConferenciaCodigo.ATENDIDO }],
    observacao: 'Confere.',
  },
});

describe('CadastroDaVotacaoPage: voto', () => {
  let tela: TelaDoCadastro<CadastroDaVotacaoPage>;

  beforeEach(() => {
    confirmarSaida.mockClear();
    tela = new TelaDoCadastro(CadastroDaVotacaoPage, () => CADASTRO, [
      { provide: ActivatedRoute, useValue: { paramMap: of(ROTA) } },
      { provide: ConfirmacaoDeSaida, useValue: { confirmar: confirmarSaida } },
    ]);
  });

  afterEach(() => tela.desmontar());

  function pedidoDaVotacao(): TestRequest {
    return tela.http.expectOne(URL_DA_VOTACAO);
  }

  async function abrirCom(votacao: VotacaoDto, cadastro = CADASTRO): Promise<void> {
    await tela.assentar();
    pedidoDaVotacao().flush(votacao);
    await tela.responder(cadastro);
  }

  async function escolher(seletor: string): Promise<void> {
    tela.um<HTMLInputElement>(seletor).click();
    await tela.assentar();
  }

  const favoravel = () => escolher('sel-formulario-do-voto input[value="FAVORAVEL"]');
  const desfavoravel = () => escolher('sel-formulario-do-voto input[value="DESFAVORAVEL"]');
  const atendido = () => escolher('sel-lista-de-conferencia input[value="ATENDIDO"]');
  const observacao = () => tela.um<HTMLTextAreaElement>('sel-formulario-do-voto textarea');
  const observar = () => tela.escrever(observacao(), 'Minha conferência.');

  async function aceitar(pedido: TestRequest, corpo: object = {}): Promise<void> {
    const registrado = { votoId: 'v1', numeroDaVotacao: 1, votacaoEncerrada: false, ...corpo };
    pedido.flush(registrado, { status: 201, statusText: 'Created' });
    await tela.assentar();
  }

  async function reler(votacao: VotacaoDto): Promise<void> {
    pedidoDaVotacao().flush(votacao);
    await tela.assentar();
  }

  it('registra o voto com a versão vista e relê o cadastro e a votação', async () => {
    await abrirCom(VOTACAO_ABERTA);
    await desfavoravel();
    await atendido();
    await tela.escrever(observacao(), '  Não confere.  ');

    await tela.clicar('Registrar voto');
    const pedido = tela.http.expectOne(URL_DOS_VOTOS);
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    expect(pedido.request.body).toEqual({
      numeroDaVotacao: 1,
      sentido: SentidoDoMotivoCodigo.DESFAVORAVEL,
      marcacoes: [{ chave: 'c1', resposta: RespostaDaConferenciaCodigo.ATENDIDO }],
      observacao: 'Não confere.',
    });
    await aceitar(pedido);

    await tela.responder(CADASTRO);
    await reler(COM_MEU_VOTO);
    expect(tela.texto()).toContain('Voto registrado.');
    expect(tela.botao('Alterar voto')).toBeDefined();
  });

  it('sem lista de conferência, a tela avisa e aceita o voto sem marcações', async () => {
    await abrirCom(VOTACAO_ABERTA, { ...CADASTRO, itensDeConferencia: [] });
    expect(tela.texto()).toContain('Análise sem lista de conferência.');
    await favoravel();
    await observar();

    await tela.clicar('Registrar voto');

    expect(tela.http.expectOne(URL_DOS_VOTOS).request.body).toMatchObject({ marcacoes: [] });
  });

  it('sem sentido e com item sem marcação, aponta os dois e não envia', async () => {
    await abrirCom(VOTACAO_ABERTA);

    await tela.clicar('Registrar voto');

    tela.http.expectNone(URL_DOS_VOTOS);
    expect(tela.texto()).toContain('Escolha o sentido do voto.');
    expect(tela.texto()).toContain('Marque este item.');
    expect(tela.texto()).toContain('Falta marcar 1.');
    expect(tela.texto()).toContain('Informe a observação do voto.');
    expect(document.activeElement).toBe(tela.um('sel-formulario-do-voto input[value="FAVORAVEL"]'));
  });

  it('quem já votou altera o voto a partir do registrado, com a observação já registrada', async () => {
    await abrirCom(COM_MEU_VOTO);
    expect(tela.um<HTMLInputElement>('input[value="FAVORAVEL"]').checked).toBe(true);
    await desfavoravel();

    await tela.clicar('Alterar voto');
    const pedido = tela.http.expectOne(URL_DOS_VOTOS);
    expect(pedido.request.body).toEqual({
      numeroDaVotacao: 1,
      sentido: SentidoDoMotivoCodigo.DESFAVORAVEL,
      marcacoes: [{ chave: 'c1', resposta: RespostaDaConferenciaCodigo.ATENDIDO }],
      observacao: 'Confere.',
    });
    await aceitar(pedido, { votacaoEncerrada: true, novaVotacao: 2 });

    await tela.responder(CADASTRO);
    await reler({ ...VOTACAO_ABERTA, numeroDaVotacao: 2, votacaoAnteriorSemDecisao: 1 });
    expect(tela.texto()).toContain('A votação 1 terminou sem decisão, e a votação 2 está aberta.');
    expect(tela.um<HTMLInputElement>('input[value="DESFAVORAVEL"]').checked).toBe(false);
  });

  it.each([
    ['ausente', {}],
    ['nulo', { meuVoto: null }],
  ])('avisa antes do voto que encerra a votação, com o próprio voto %s', async (_, voto) => {
    await abrirCom({ ...comParticipacao(voto), encerraSozinha: true });

    expect(tela.texto()).toContain('Este é o último voto que falta');
  });

  it('sem poder votar, diz o motivo e não oferece o formulário', async () => {
    const mensagem = 'Você não vota nesta avaliação.';
    await abrirCom(
      comParticipacao({
        podeVotar: false,
        impedimentosDoVoto: [{ codigo: 'uniplus.selecao.votacao.sem_lugar', mensagem }],
      }),
    );

    expect(tela.texto()).toContain(mensagem);
    expect(tela.todos('sel-formulario-do-voto')).toHaveLength(0);
  });

  it('depois de uma recusa, mostra o motivo e relê a votação e o cadastro', async () => {
    const mensagem = 'O voto deste lugar da banca já foi registrado por outra pessoa.';
    await abrirCom(VOTACAO_ABERTA);
    await favoravel();
    await atendido();
    await tela.escrever(observacao(), 'Minha conferência.');
    await tela.clicar('Registrar voto');

    await tela.recusar(tela.http.expectOne(URL_DOS_VOTOS), 409, {
      code: 'uniplus.selecao.votacao.lugar_ja_votou',
      detail: mensagem,
    });
    await reler(comParticipacao({ podeVotar: false }));
    await tela.responder(CADASTRO);

    expect(tela.texto()).toContain(mensagem);
    expect(tela.todos('sel-formulario-do-voto')).toHaveLength(0);
    expect(tela.um('sel-voto-nao-enviado').textContent).toContain('Minha conferência.');
  });

  it('sem observação, ou só com espaços, não envia e indica o campo', async () => {
    await abrirCom(VOTACAO_ABERTA);
    await favoravel();
    await atendido();
    await tela.escrever(observacao(), '   ');

    await tela.clicar('Registrar voto');

    tela.http.expectNone(URL_DOS_VOTOS);
    expect(tela.um('sel-formulario-do-voto ui-textarea .field__error').textContent).toContain(
      'Informe a observação do voto.',
    );
    expect(observacao().getAttribute('aria-invalid')).toBe('true');
  });

  it('leva a recusa de um campo para junto dele', async () => {
    await abrirCom(VOTACAO_ABERTA);
    await favoravel();
    await atendido();
    await observar();
    await tela.clicar('Registrar voto');

    await tela.recusar(tela.http.expectOne(URL_DOS_VOTOS), 422, {
      errors: [
        { code: 'uniplus.validacao.tamanho', field: 'observacao', message: 'Texto longo demais.' },
      ],
    });
    await reler(VOTACAO_ABERTA);

    expect(tela.um('sel-formulario-do-voto ui-textarea .field__error').textContent).toContain(
      'Texto longo demais.',
    );
  });

  it('sem confirmação, trava os campos e repete o mesmo envio com a mesma chave', async () => {
    await abrirCom(VOTACAO_ABERTA);
    await favoravel();
    await atendido();
    await observar();
    await tela.clicar('Registrar voto');
    const primeiro = tela.http.expectOne(URL_DOS_VOTOS);
    await tela.recusar(primeiro, 500, {});

    expect(tela.um<HTMLFieldSetElement>('sel-formulario-do-voto fieldset').disabled).toBe(true);
    expect(observacao().disabled).toBe(true);
    await tela.clicar('Repetir envio');

    const repetido = tela.http.expectOne(URL_DOS_VOTOS);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    await aceitar(repetido);
    await tela.responder(CADASTRO);
    await reler(COM_MEU_VOTO);
  });

  it('aceito depois de o formulário sair da tela, o voto ainda é confirmado', async () => {
    await abrirCom(VOTACAO_ABERTA);
    await favoravel();
    await atendido();
    await observar();
    await tela.clicar('Registrar voto');
    const pedido = tela.http.expectOne(URL_DOS_VOTOS);

    await tela.clicar('Atualizar votação');
    await tela.recusar(pedidoDaVotacao(), 500, {});
    expect(tela.todos('sel-formulario-do-voto')).toHaveLength(0);
    await aceitar(pedido);

    await tela.responder(CADASTRO);
    await reler(COM_MEU_VOTO);
    expect(tela.texto()).toContain('Voto registrado.');
    expect(tela.um<HTMLInputElement>('input[value="FAVORAVEL"]').checked).toBe(true);
  });

  it('quando abre outra votação, conserva o preenchido e avisa', async () => {
    await abrirCom(VOTACAO_ABERTA);
    await desfavoravel();

    await tela.clicar('Atualizar votação');
    await reler({ ...VOTACAO_ABERTA, numeroDaVotacao: 2, votacaoAnteriorSemDecisao: 1 });

    expect(tela.texto()).toContain('A votação mudou');
    expect(tela.um<HTMLInputElement>('input[value="DESFAVORAVEL"]').checked).toBe(true);
    tela.http.expectNone(URL_DOS_VOTOS);
  });

  it('pergunta antes de sair só quando há voto preenchido e não enviado', async () => {
    await abrirCom(VOTACAO_ABERTA);
    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(true);

    await favoravel();

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(confirmarSaida).toHaveBeenCalledExactlyOnceWith(AVISO_DE_SAIDA_DA_VOTACAO);
  });

  it('retirado o cadastro, deixa a observação escrita para copiar', async () => {
    await abrirCom(VOTACAO_ABERTA);
    await tela.escrever(observacao(), 'Texto que eu não quero perder.');

    await tela.clicar('Atualizar votação');
    await tela.recusar(pedidoDaVotacao(), 404, {});

    expect(tela.texto()).toContain('Não foi possível abrir este cadastro');
    expect(tela.um('sel-voto-nao-enviado').textContent).toContain('Texto que eu não quero perder.');
  });

  it('o formulário do voto não tem violação de estrutura nem de nomes', async () => {
    await abrirCom(VOTACAO_ABERTA);

    // O jsdom não desenha: o contraste se confere nas folhas de estilo do shared-ui.
    const resultado = await axe.run(tela.elemento, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations.map((violacao) => violacao.id)).toEqual([]);
  });
});
