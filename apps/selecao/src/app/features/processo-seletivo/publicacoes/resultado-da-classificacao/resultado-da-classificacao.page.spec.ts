import type { HttpTestingController } from '@angular/common/http/testing';
import {
  ExigenciaDoCalculoCodigo,
  type ImpedimentosDaPublicacaoDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { planilha } from './arquivos-para-assinar.testing';
import {
  DO_PROCESSO,
  DOCUMENTOS,
  FALHA_DO_SERVIDOR,
  IMPEDIMENTOS,
  SEM_DOCUMENTO,
  TelaDoResultado,
  comDocumento,
  documento,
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
    vi.useRealTimers();
    controller.verify();
  });

  const texto = (): string => tela.texto();
  const responder = (url: string, corpo: object, status?: number) =>
    tela.responder(url, corpo, status);
  const clicar = (rotulo: string) => tela.clicar(rotulo);
  const abrir = (impedimentos: ImpedimentosDaPublicacaoDto) => tela.abrir(impedimentos);

  it('mostra o item, o que falta e o pedido do documento', async () => {
    await abrir(SEM_DOCUMENTO);

    expect(texto()).toContain('Resultado preliminar');
    expect(texto()).toContain('O documento do resultado não foi gerado.');
    expect(texto()).toContain('Nenhum documento foi gerado.');
    expect(texto()).toContain('Gerar documento');
  });

  it('confere de novo e mostra o que mudou, sem tirar da tela o que já estava', async () => {
    await abrir(SEM_DOCUMENTO);

    await clicar('Conferir de novo');
    expect(texto()).toContain('Conferindo de novo…');
    const botao = tela.botao('Conferir de novo');
    const descricao = botao?.getAttribute('aria-describedby');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(descricao).toBeTruthy();
    expect(tela.host().querySelector(`#${descricao}`)?.textContent).toContain(
      'Conferindo de novo…',
    );
    expect(texto()).toContain('O documento do resultado não foi gerado.');
    await clicar('Conferir de novo');
    await responder(IMPEDIMENTOS, { ...SEM_DOCUMENTO, impedimentosDaPrimeiraPublicacao: [] });

    expect(texto()).toContain('O cálculo e o documento não impedem a publicação');
  });

  it('anuncia o que a nova conferência trouxe', async () => {
    await abrir(SEM_DOCUMENTO);
    const anuncio = () => tela.host().querySelector('#resultado-conferencia-anuncio')?.textContent;
    expect(anuncio()?.trim()).toBe('');

    await clicar('Conferir de novo');
    await responder(IMPEDIMENTOS, { ...SEM_DOCUMENTO, impedimentosDaPrimeiraPublicacao: [] });

    expect(anuncio()).toContain('Conferência atualizada: o cálculo e o documento não impedem');
  });

  it('leva o foco à recusa que tira o botão da tela', async () => {
    await abrir(SEM_DOCUMENTO);
    document.body.append(tela.host());
    tela.botao('Conferir de novo')?.focus();

    await clicar('Conferir de novo');
    await responder(IMPEDIMENTOS, { ...FALHA_DO_SERVIDOR, status: 403 }, 403);

    expect(document.activeElement?.textContent).toContain('Não é possível conferir este item');
    tela.host().remove();
  });

  it('não anuncia dados carregados quando a nova tentativa termina em recusa', async () => {
    await tela.criar();
    document.body.append(tela.host());
    await responder(`${DO_PROCESSO}/produtos-previstos`, { fases: [], etapasSemFase: [] });
    await responder(IMPEDIMENTOS, FALHA_DO_SERVIDOR, 500);

    await clicar('Tentar novamente');
    await responder(IMPEDIMENTOS, { ...FALHA_DO_SERVIDOR, status: 404 }, 404);

    expect(texto()).not.toContain('Dados carregados');
    expect(document.activeElement?.textContent).toContain('Não é possível conferir este item');
    tela.host().remove();
  });

  it('mostra também o que impede publicar quando não há cálculo no sistema', async () => {
    await abrir({
      ...SEM_DOCUMENTO,
      exigencia: {
        codigo: ExigenciaDoCalculoCodigo.SEM_CALCULO_NO_SISTEMA,
        rotulo: 'Sem cálculo no sistema',
      },
      causas: [{ codigo: 'r', mensagem: 'A regra deste processo não tem cálculo.' }],
      impedimentosDaPrimeiraPublicacao: [{ codigo: 'i', mensagem: 'A fase ainda não começou.' }],
    });

    expect(texto()).toContain('A regra deste processo não tem cálculo.');
    expect(texto()).toContain('A fase ainda não começou.');
  });

  it('oferece a volta às publicações a quem só publica documentos da fase', async () => {
    tela.permissoes = ['selecao:documentos-da-fase:publicar'];
    await abrir(SEM_DOCUMENTO);

    expect(texto()).toContain('Voltar às publicações');
  });

  it('diz que o item já foi publicado e não oferece gerar', async () => {
    await abrir({ ...SEM_DOCUMENTO, calculoId: null, impedimentosDaPrimeiraPublicacao: null });

    expect(texto()).toContain('Este resultado já foi publicado neste ciclo');
    expect(texto()).toContain('Foi publicado sem o cálculo do sistema.');
    expect(texto()).not.toContain('Gerar documento');
  });

  it('mantém a planilha e explica a indisponibilidade dos PDFs após publicar', async () => {
    await abrir({ ...comDocumento('PRONTO'), impedimentosDaPrimeiraPublicacao: null });
    const pronto = documento('PRONTO', 'Pronto');
    await responder(`${DOCUMENTOS}/documento-1`, {
      ...pronto,
      arquivos: [...pronto.arquivos, planilha(2)],
    });

    const explicacao =
      'Os PDFs gerados e os assinados que não foram publicados não estão mais disponíveis.';
    expect(texto()).toContain(explicacao);
    const alertas = Array.from(tela.host().querySelectorAll('[role="alert"]'));
    expect(alertas.some((alerta) => alerta.textContent?.includes(explicacao))).toBe(false);
    expect(tela.botao('Baixar anexo-i.pdf')).toBeUndefined();
    expect(tela.botao('Baixar anexo-i-parte-2.ods')).toBeDefined();
    expect(texto()).not.toContain('Como assinar');
    expect(texto()).not.toContain('O que falta para os arquivos assinados');
    expect(tela.host().querySelector('input[type="file"]')).toBeNull();
  });

  it.each([
    [[], 'Quem configura o processo faz a retificação.'],
    [['selecao:processos:configurar'], 'Retificar o edital'],
  ])('na configuração incompleta, com as permissões %j, mostra «%s»', async (tem, esperado) => {
    tela.permissoes = tem;

    await abrir({
      ...SEM_DOCUMENTO,
      exigencia: {
        codigo: ExigenciaDoCalculoCodigo.CONFIGURACAO_INCOMPLETA,
        rotulo: 'Falta configurar o edital',
      },
      causas: [{ codigo: 'c', mensagem: 'Falta declarar a ordem de ocupação.' }],
    });

    expect(texto()).toContain('Falta declarar a ordem de ocupação.');
    expect(texto()).toContain(esperado);
    expect(texto()).not.toContain('Documento do resultado');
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
