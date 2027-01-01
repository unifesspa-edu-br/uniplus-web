import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import {
  RespostaDaConferenciaCodigo,
  SituacaoDoCadastroCodigo,
} from '@uniplus/shared-data/selecao';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import {
  LISTA_MARCADA,
  TelaDaPreAnalise,
  URL_DAS_CONCLUSOES,
  URL_DO_RASCUNHO,
  URL_DAS_REABERTURAS,
  cadastroEmPreAnalise,
  confirmarSaida,
  preAnalise,
} from './pre-analise.testing';

const CONCLUIR = 'Concluir pré-análise';
const REABRIR = 'Reabrir pré-análise';
const marcado = (parcial = {}) =>
  cadastroEmPreAnalise({
    itensDeConferencia: LISTA_MARCADA,
    rascunhoDaConferencia: {
      versaoDasMarcacoes: 'v1',
      gravadoEm: '2027-02-01T12:00:00Z',
      pedidos: [],
    },
    ...parcial,
  });
const concluida = (parcial = {}) =>
  cadastroEmPreAnalise({
    situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
    preAnalise: preAnalise({
      concluidaEm: '2027-02-01T12:00:00Z',
      podeConcluir: false,
      ...parcial,
    }),
  });

describe('conclusão e reabertura da pré-análise', () => {
  let tela: TelaDaPreAnalise;

  beforeEach(() => {
    ligarRelogioControlado();
    tela = new TelaDaPreAnalise();
  });

  afterEach(() => {
    try {
      tela.desmontar();
    } finally {
      vi.useRealTimers();
    }
  });

  const conclusao = () => tela.um('sel-conclusao-da-pre-analise');

  async function marcarTudoEGravar(): Promise<void> {
    await tela.marcar(0);
    await tela.marcar(1);
    await tela.aguardarAsMarcacoes();
    await tela.gravarRascunho('v1');
  }

  async function confirmarAConclusao(lido = marcado()): Promise<void> {
    await tela.prepararConclusao(lido);
    await tela.clicar('Concluir');
  }

  it('com item sem marcação, recusa, lista o que falta e aponta cada item', async () => {
    await tela.abrir();
    await tela.marcar(0);

    await tela.prepararConclusao(cadastroEmPreAnalise());

    const falta = conclusao().querySelector('[data-recusa-geral]');
    expect(falta?.textContent).toContain('Renda declarada confere');
    expect(falta?.textContent).not.toContain('Documento legível');
    expect(document.activeElement).toBe(falta);
    expect(tela.motivoDo(tela.todos('fieldset')[1])).toContain(
      'Marque este item antes de concluir.',
    );
    tela.http.expectNone(URL_DAS_CONCLUSOES);
    await tela.aguardarAsMarcacoes();
    await tela.gravarRascunho();
  });

  it('espera a gravação em curso e conclui com a versão dela e todas as marcações', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.marcar(1);
    await tela.aguardarAsMarcacoes();
    const gravacao = tela.unicoPedido(URL_DO_RASCUNHO);

    await tela.clicar(CONCLUIR);
    tela.http.expectNone(URL_DO_CADASTRO);
    await tela.gravarRascunho('v1', gravacao);
    await tela.responder(marcado());
    tela.http.expectNone(URL_DAS_CONCLUSOES);
    await tela.clicar('Concluir');
    const envio = tela.unicoPedido(URL_DAS_CONCLUSOES);

    expect(envio.request.headers.get('If-Match')).toBe('"1"');
    expect(envio.request.body).toEqual({
      versaoDasMarcacoes: 'v1',
      marcacoes: [
        { chave: 'c1', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
        { chave: 'c2', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
      ],
      pedidos: [],
    });
    await tela.aceitar(envio);
    await tela.responder(concluida());

    expect(tela.texto()).toContain('Este cadastro deixou de contar no seu limite.');
    expect(tela.botao(REABRIR)).toBeTruthy();
    expect(tela.todos<HTMLFieldSetElement>('fieldset').every((grupo) => grupo.disabled)).toBe(true);
  });

  it('sem lista de conferência, avisa, não mostra a parte e conclui sem marcação', async () => {
    const semLista = cadastroEmPreAnalise({ itensDeConferencia: [] });
    await tela.abrir(semLista);
    expect(tela.texto()).toContain('Análise sem lista de conferência.');
    expect(tela.texto()).not.toContain('Lista de conferência');

    await confirmarAConclusao(semLista);
    const envio = tela.unicoPedido(URL_DAS_CONCLUSOES);

    expect(envio.request.body).toEqual({ marcacoes: [], pedidos: [] });
    await tela.aceitar(envio);
    await tela.responder(concluida());
  });

  it('com itens na lista de conferência, não avisa que falta lista', async () => {
    await tela.abrir();

    expect(tela.texto()).not.toContain('Análise sem lista de conferência.');
  });

  it('enquanto o cadastro carrega, o aviso de análise sem lista não aparece', async () => {
    await tela.assentar();

    expect(tela.texto()).toContain('Carregando o cadastro');
    expect(tela.texto()).not.toContain('Análise sem lista de conferência.');
    await tela.responder(cadastroEmPreAnalise());
  });

  it('na pré-análise já concluída sem lista, o aviso aparece', async () => {
    await tela.abrir({ ...concluida(), itensDeConferencia: [] });

    expect(tela.texto()).toContain('Análise sem lista de conferência.');
    expect(tela.texto()).not.toContain('Lista de conferência');
  });

  it('sem resposta, repete a conclusão com a mesma chave e não grava marcação', async () => {
    await tela.abrir();
    await marcarTudoEGravar();
    await confirmarAConclusao();
    const primeiro = tela.unicoPedido(URL_DAS_CONCLUSOES);
    const chave = primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN);

    primeiro.error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await tela.assentar();
    expect(tela.texto()).toContain('Sem resposta do servidor');
    expect(tela.texto()).not.toContain('Não foi possível concluir a pré-análise');
    confirmarSaida.mockClear();
    tela.fixture.componentInstance.confirmarSaida();
    await tela.clicar('Repetir envio');
    const repetido = tela.unicoPedido(URL_DAS_CONCLUSOES);

    expect(confirmarSaida).toHaveBeenCalledOnce();
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(chave);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    await tela.aceitar(repetido);
    await tela.responder(concluida());
  });

  it('com as marcações mudadas em outra aba, explica, lê de novo e leva o foco', async () => {
    await tela.abrir();
    await marcarTudoEGravar();
    await confirmarAConclusao();

    await tela.recusar(tela.unicoPedido(URL_DAS_CONCLUSOES), 409, {
      code: 'uniplus.selecao.conferencia_da_banca.alterada_em_outra_aba',
    });
    await tela.responder(cadastroEmPreAnalise(), '"2"');

    expect(conclusao().textContent).toContain('mudaram em outra aba');
    expect(document.activeElement?.hasAttribute('data-recusa-geral')).toBe(true);
  });

  it('com recusa da API, o título diz que a conclusão não aconteceu', async () => {
    await tela.abrir();
    await marcarTudoEGravar();
    await confirmarAConclusao();

    await tela.recusar(tela.unicoPedido(URL_DAS_CONCLUSOES), 422, {
      code: 'uniplus.selecao.pre_analise.recusada',
      title: 'A pré-análise não pode ser concluída agora.',
    });

    expect(tela.texto()).toContain('Não foi possível concluir a pré-análise');
  });

  it('mostra em cada item as recusas que a API aponta nas marcações', async () => {
    await tela.abrir();
    await marcarTudoEGravar();
    await confirmarAConclusao();

    await tela.recusar(tela.unicoPedido(URL_DAS_CONCLUSOES), 422, {
      errors: [
        { field: 'marcacoes[0]', code: 'x', message: 'Problema no primeiro.' },
        { field: 'marcacoes[1]', code: 'y', message: 'Problema no segundo.' },
      ],
    });

    const grupos = tela.todos('fieldset');
    expect(tela.motivoDo(grupos[0])).toContain('Problema no primeiro.');
    expect(tela.motivoDo(grupos[1])).toContain('Problema no segundo.');
  });

  it('impedida pela API, a conclusão diz o motivo e não começa', async () => {
    const motivo = 'O cadastro não está com você.';
    await tela.abrir(
      cadastroEmPreAnalise({
        preAnalise: preAnalise({
          podeConcluir: false,
          impedimentosDaConclusao: [{ codigo: 'x', mensagem: motivo }],
        }),
      }),
    );

    await tela.clicar(CONCLUIR);

    expect(tela.motivoDo(tela.botao(CONCLUIR))).toBe(motivo);
    expect(conclusao().querySelector('[data-recusa-geral]')).toBeNull();
    tela.http.expectNone(URL_DAS_CONCLUSOES);
  });

  it('o item sem marcação apontado pela leitura não trava quem já marcou tudo', async () => {
    const semMarcacao = { codigo: 'x', mensagem: 'Falta marcar.', chave: 'c1' };
    await tela.abrir(
      cadastroEmPreAnalise({
        preAnalise: preAnalise({ podeConcluir: false, impedimentosDaConclusao: [semMarcacao] }),
      }),
    );
    await marcarTudoEGravar();

    expect(tela.botao(CONCLUIR).getAttribute('aria-disabled')).toBeNull();
  });

  it('reabre a concluída quando há reenvio para rever', async () => {
    await tela.abrir(concluida({ podeReabrir: true, temReenvioParaRever: true }));
    expect(tela.texto()).toContain('Há reenvio para rever');

    await tela.clicar(REABRIR);
    const envio = tela.unicoPedido(URL_DAS_REABERTURAS);

    expect(envio.request.body).toEqual({});
    expect(envio.request.headers.get('If-Match')).toBe('"1"');
    await tela.aceitar(envio);
    await tela.responder(cadastroEmPreAnalise(), '"2"');
    expect(tela.texto()).toContain('O cadastro não conta de novo no seu limite.');
    expect(tela.botao(CONCLUIR)).toBeTruthy();
  });

  it('mostra as respostas da pré-análise concluída sem permitir alterá-las', async () => {
    const itens = [
      LISTA_MARCADA[0],
      { ...LISTA_MARCADA[1], resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO },
    ];
    await tela.abrir({ ...concluida(), itensDeConferencia: itens });

    const grupos = tela.todos<HTMLFieldSetElement>('sel-lista-de-conferencia fieldset');
    expect(grupos).toHaveLength(itens.length);
    for (const [indice, grupo] of grupos.entries()) {
      expect(grupo.textContent).toContain(itens[indice].texto);
      expect(grupo.disabled).toBe(true);
      expect(grupo.querySelector<HTMLInputElement>('input:checked')?.value).toBe(
        itens[indice].resposta,
      );
      grupo.querySelector<HTMLInputElement>('input:not(:checked)')?.click();
      expect(grupo.querySelector<HTMLInputElement>('input:checked')?.value).toBe(
        itens[indice].resposta,
      );
    }
    await tela.aguardarAsMarcacoes();
    tela.http.expectNone(URL_DO_RASCUNHO);
  });

  it('encerrado o prazo, não oferece reabrir e diz por quê', async () => {
    const impedimento = {
      codigo: 'uniplus.selecao.pre_analise.prazo_encerrado',
      mensagem: 'O prazo do formulário terminou.',
    };
    await tela.abrir(concluida({ impedimentosDaReabertura: [impedimento] }));

    expect(conclusao().querySelector('button.btn--primary')).toBeNull();
    expect(conclusao().textContent).toContain('O prazo do formulário terminou.');
  });

  it('não oferece deferir, indeferir, parecer definitivo, voto nem publicação', async () => {
    await tela.abrir();

    const botoes = tela.todos('button').map((botao) => botao.textContent ?? '');
    expect(botoes.join(' ')).not.toMatch(
      /deferir|aprovar|parecer(?! preliminar)|votar|voto|publicar/i,
    );
  });

  it('abre o cadastro que não traz os dados da pré-análise, sem oferecer atos', async () => {
    await tela.abrir(cadastroEmPreAnalise({ preAnalise: undefined }));

    expect(tela.texto()).toContain('ainda não estão disponíveis');
    expect(tela.todos('sel-pedidos-do-ponto button')).toHaveLength(0);
    expect(tela.todos('sel-conclusao-da-pre-analise button.btn--primary')).toHaveLength(0);
  });

  it('não tem violação de acessibilidade com pedido, lista e conclusão em tela', async () => {
    await tela.abrir();
    vi.useRealTimers();

    const resultado = await axe.run(tela.elemento, {
      rules: { 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations.map((violacao) => violacao.id)).toEqual([]);
  });
});
