import type { HttpTestingController } from '@angular/common/http/testing';
import {
  ExigenciaDoCalculoCodigo,
  type ImpedimentosDaPublicacaoDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DO_PROCESSO,
  FALHA_DO_SERVIDOR,
  FALTA_O_DOCUMENTO,
  IMPEDIMENTOS,
  TelaDoResultado,
} from './resultado-da-classificacao.page.testing';

describe('ResultadoDaClassificacaoPage', () => {
  let tela: TelaDoResultado;
  let controller: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    tela = new TelaDoResultado();
    controller = tela.controller;
  });

  afterEach(() => {
    controller.verify();
    vi.useRealTimers();
  });

  const texto = (): string => tela.texto();
  const estabilizar = () => tela.estabilizar();
  const responder = (url: string, corpo: object, status?: number) =>
    tela.responder(url, corpo, status);
  const clicar = (rotulo: string) => tela.clicar(rotulo);
  const abrir = (impedimentos: ImpedimentosDaPublicacaoDto) => tela.abrir(impedimentos);

  it('mostra o item e o que falta para publicar', async () => {
    await abrir(FALTA_O_DOCUMENTO);

    expect(texto()).toContain('Resultado preliminar');
    expect(texto()).toContain('O documento do resultado não foi gerado.');
  });

  it('confere de novo e mostra o que mudou, sem tirar da tela o que já estava', async () => {
    await abrir(FALTA_O_DOCUMENTO);

    await clicar('Conferir de novo');
    expect(texto()).toContain('Conferindo de novo…');
    expect(texto()).toContain('O documento do resultado não foi gerado.');
    await clicar('Conferir de novo');
    await responder(IMPEDIMENTOS, { ...FALTA_O_DOCUMENTO, impedimentosDaPrimeiraPublicacao: [] });

    expect(texto()).toContain('O cálculo e o documento não impedem a publicação');
  });

  it('descarta a resposta do item anterior', async () => {
    await abrir(FALTA_O_DOCUMENTO);
    await clicar('Conferir de novo');
    const atrasada = controller.expectOne(IMPEDIMENTOS);

    tela.fixture.componentRef.setInput('produtoId', 'produto-2');
    await estabilizar();
    atrasada.flush({ ...FALTA_O_DOCUMENTO, impedimentosDaPrimeiraPublicacao: [] });
    await responder(`${DO_PROCESSO}/produtos-previstos`, { fases: [], etapasSemFase: [] });
    await responder(
      `${DO_PROCESSO}/produtos-previstos/produto-2/impedimentos-da-publicacao`,
      FALTA_O_DOCUMENTO,
    );

    expect(texto()).toContain('O documento do resultado não foi gerado.');
    expect(texto()).not.toContain('não impedem a publicação');
  });

  it('tira da tela o que já mostrava quando conferir de novo passa a ser recusado', async () => {
    await abrir(FALTA_O_DOCUMENTO);

    await clicar('Conferir de novo');
    await responder(IMPEDIMENTOS, { ...FALHA_DO_SERVIDOR, status: 404 }, 404);

    expect(texto()).toContain('Não é possível conferir este item');
    expect(texto()).not.toContain('O que falta para publicar');
  });

  it('avisa que o resultado sem cálculo no sistema é publicado de outra forma', async () => {
    await abrir({
      ...FALTA_O_DOCUMENTO,
      exigencia: {
        codigo: ExigenciaDoCalculoCodigo.SEM_CALCULO_NO_SISTEMA,
        rotulo: 'Sem cálculo no sistema',
      },
      causas: [{ codigo: 'r', mensagem: 'A regra deste processo não tem cálculo.' }],
    });

    expect(texto()).toContain('A regra deste processo não tem cálculo.');
  });

  it('não oferece nova tentativa quando a recusa não vai mudar', async () => {
    await tela.criar();
    await responder(`${DO_PROCESSO}/produtos-previstos`, { fases: [], etapasSemFase: [] });
    await responder(IMPEDIMENTOS, { ...FALHA_DO_SERVIDOR, status: 404 }, 404);

    expect(texto()).toContain('Não é possível conferir este item');
    expect(texto()).not.toContain('Tentar novamente');
  });

  it('diz que o item já foi publicado, e se foi sem o cálculo', async () => {
    await abrir({ ...FALTA_O_DOCUMENTO, calculoId: null, impedimentosDaPrimeiraPublicacao: null });

    expect(texto()).toContain('Este resultado já foi publicado neste ciclo');
    expect(texto()).toContain('Foi publicado sem o cálculo do sistema.');
  });

  it.each([
    [[], 'Quem configura o processo faz a retificação.'],
    [['selecao:processos:configurar'], 'Retificar o edital'],
  ])('na configuração incompleta, com as permissões %j, mostra «%s»', async (tem, esperado) => {
    tela.permissoes = tem;

    await abrir({
      ...FALTA_O_DOCUMENTO,
      exigencia: {
        codigo: ExigenciaDoCalculoCodigo.CONFIGURACAO_INCOMPLETA,
        rotulo: 'Falta configurar o edital',
      },
      causas: [{ codigo: 'c', mensagem: 'Falta declarar a ordem de ocupação.' }],
    });

    expect(texto()).toContain('Falta declarar a ordem de ocupação.');
    expect(texto()).toContain(esperado);
  });

  it('deixa conferir de novo quando a leitura falha', async () => {
    await tela.criar();
    const falha = {
      type: 'about:blank',
      title: 'Indisponível',
      status: 500,
      code: 'x',
      traceId: 't',
    };
    await responder(`${DO_PROCESSO}/produtos-previstos`, falha, 500);
    await responder(IMPEDIMENTOS, falha, 500);

    expect(texto()).toContain('Não foi possível conferir o que falta para publicar');
  });
});
