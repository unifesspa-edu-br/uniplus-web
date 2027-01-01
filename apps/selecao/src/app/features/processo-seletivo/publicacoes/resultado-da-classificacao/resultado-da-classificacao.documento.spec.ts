import type { HttpTestingController } from '@angular/common/http/testing';
import {
  ExigenciaDoCalculoCodigo,
  SituacaoDoDocumentoDoResultadoCodigo,
  type ImpedimentosDaPublicacaoDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import {
  DOCUMENTOS,
  DO_PROCESSO,
  FALHA_DO_SERVIDOR,
  IMPEDIMENTOS,
  SEM_DOCUMENTO,
  TelaDoResultado,
  comDocumento,
  documento,
} from './resultado-da-classificacao.page.testing';

describe('ResultadoDaClassificacaoPage, documento gerado', () => {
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
  const estabilizar = (esperaEmMs?: number) => tela.estabilizar(esperaEmMs);
  const responder = (url: string, corpo: object, status?: number) =>
    tela.responder(url, corpo, status);
  const clicar = (rotulo: string) => tela.clicar(rotulo);
  const abrir = (impedimentos: ImpedimentosDaPublicacaoDto) => tela.abrir(impedimentos);

  it('acompanha a geração até o documento ficar pronto e avisa que a conferência é antiga', async () => {
    await abrir(SEM_DOCUMENTO);
    await clicar('Gerar documento');
    const pedido = controller.expectOne(DOCUMENTOS);
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    pedido.flush(documento('EM_GERACAO', 'Em geração'), { status: 202, statusText: 'Accepted' });
    await estabilizar();
    expect(texto()).toContain('Documento: Em geração.');
    expect(texto()).not.toContain('Gerar documento');

    await estabilizar(5000);
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));

    expect(texto()).toContain('Anexo I – Classificação, parte 1 de 2 (2 KB)');
    expect(texto()).toContain('Esta conferência pode estar desatualizada.');
  });

  it('mostra cada causa da recusa de gerar e deixa pedir de novo', async () => {
    await abrir(SEM_DOCUMENTO);
    await clicar('Gerar documento');

    await responder(
      DOCUMENTOS,
      {
        type: 'about:blank',
        title: 'Não é possível gerar o documento',
        status: 422,
        code: 'uniplus.selecao.classificacao.calculo_defasado',
        traceId: 't',
        errors: [
          { code: 'a', message: 'O cálculo está desatualizado.' },
          { code: 'b', message: 'Há 3 inscrições sem parecer.' },
        ],
      },
      422,
    );

    expect(texto()).toContain('O cálculo está desatualizado.');
    expect(texto()).toContain('Há 3 inscrições sem parecer.');
    expect(texto()).toContain('Gerar documento');
  });

  it('mostra a orientação da API na recusa sem lista de causas', async () => {
    await abrir(SEM_DOCUMENTO);
    await clicar('Gerar documento');

    await responder(
      DOCUMENTOS,
      {
        type: 'about:blank',
        title: 'Cálculo desatualizado',
        detail: 'Calcule de novo antes de gerar.',
        status: 422,
        code: 'uniplus.selecao.classificacao.calculo_defasado',
        traceId: 't',
      },
      422,
    );

    expect(texto()).toContain('Calcule de novo antes de gerar.');
  });

  it('lê o documento já pedido e oferece gerar de novo o que ficou desatualizado', async () => {
    const pronto = { codigo: SituacaoDoDocumentoDoResultadoCodigo.PRONTO, rotulo: 'Pronto' };
    await abrir({
      ...SEM_DOCUMENTO,
      documento: { id: 'documento-1', situacao: pronto, atual: false },
    });
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));

    expect(texto()).toContain('Os dados mudaram depois que o documento foi gerado');
    expect(texto()).toContain('Gerar de novo');
    expect(texto()).not.toContain('Arquivos para assinar');
  });

  it('não diz que falta gerar enquanto o documento pedido não foi lido', async () => {
    await abrir(comDocumento('PRONTO'));

    expect(texto()).toContain('Consultando o documento…');
    expect(texto()).not.toContain('Gerar');
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));
  });

  it('esquece o documento que a nova conferência não traz mais', async () => {
    await abrir(comDocumento('PRONTO'));
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));

    await clicar('Conferir de novo');
    expect(texto()).toContain('Anexo I – Classificação');
    await responder(IMPEDIMENTOS, SEM_DOCUMENTO);

    expect(texto()).not.toContain('Anexo I – Classificação');
    expect(texto()).toContain('Nenhum documento foi gerado.');
  });

  it('não confere enquanto a geração é pedida, e deixa o foco no documento', async () => {
    await abrir(SEM_DOCUMENTO);
    await clicar('Gerar documento');
    expect(document.activeElement?.id).toBe('resultado-documento-titulo');
    const botao = tela.botao('Conferir de novo');
    const descricao = botao?.getAttribute('aria-describedby');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(descricao).toBeTruthy();
    expect(tela.host().querySelector(`#${descricao}`)?.textContent).toContain(
      'Aguarde o pedido do documento terminar.',
    );

    await clicar('Conferir de novo');

    const pedido = controller.expectOne(DOCUMENTOS);
    pedido.flush(documento('DESCARTADO', 'Descartado'), { status: 202, statusText: 'Accepted' });
    await estabilizar();
    expect(texto()).toContain('Os dados mudaram durante a geração');
    expect(texto()).toContain('Gerar de novo');
  });

  it('avisa que há um documento mais recente, sem oferecer gerar', async () => {
    await abrir(comDocumento('PRONTO'));

    await responder(`${DOCUMENTOS}/documento-1`, documento('SUBSTITUIDO', 'Substituído'));

    expect(texto()).toContain('Há um documento mais recente. Use Conferir de novo para vê-lo.');
    expect(tela.botao('Gerar de novo')).toBeUndefined();
    expect(tela.botao('Gerar documento')).toBeUndefined();
  });

  it('não oferece agir sobre a situação que a tela não conhece', async () => {
    await abrir(comDocumento('PRONTO'));

    await responder(`${DOCUMENTOS}/documento-1`, documento('OUTRA_SITUACAO', 'Outra situação'));

    expect(texto()).toContain('Documento: Outra situação.');
    expect(tela.botao('Gerar de novo')).toBeUndefined();
  });

  it('não oferece gerar de novo o documento pronto e atual', async () => {
    await abrir(comDocumento('PRONTO'));

    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));

    expect(tela.botao('Gerar de novo')).toBeUndefined();
  });

  it('mostra por que a geração falhou e oferece gerar de novo', async () => {
    await abrir(comDocumento('FALHOU'));

    await responder(`${DOCUMENTOS}/documento-1`, {
      ...documento('FALHOU', 'Não foi possível gerar'),
      falha: { codigo: 'TEMPO_ESGOTADO', rotulo: 'O tempo de geração se esgotou' },
    });

    expect(texto()).toContain('O tempo de geração se esgotou');
    expect(texto()).toContain('Gerar de novo');
  });

  it('para de acompanhar depois de três consultas sem resposta e deixa atualizar', async () => {
    await abrir(comDocumento('EM_GERACAO'));
    await responder(`${DOCUMENTOS}/documento-1`, documento('EM_GERACAO', 'Em geração'));

    for (const espera of [5000, 10_000, 15_000]) {
      await estabilizar(espera);
      await responder(`${DOCUMENTOS}/documento-1`, FALHA_DO_SERVIDOR, 500);
    }

    expect(texto()).toContain('A geração ainda não terminou');
    await clicar('Atualizar a situação');
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));
    expect(texto()).toContain('Documento: Pronto.');
  });

  it('descarta a resposta do item anterior', async () => {
    await abrir(comDocumento('PRONTO'));
    const atrasada = controller.expectOne(`${DOCUMENTOS}/documento-1`);

    tela.fixture.componentRef.setInput('produtoId', 'produto-2');
    await estabilizar();
    atrasada.flush(documento('PRONTO', 'Pronto'));
    await responder(`${DO_PROCESSO}/produtos-previstos`, { fases: [], etapasSemFase: [] });
    await responder(
      `${DO_PROCESSO}/produtos-previstos/produto-2/impedimentos-da-publicacao`,
      SEM_DOCUMENTO,
    );

    expect(texto()).toContain('Nenhum documento foi gerado.');
    expect(texto()).not.toContain('Anexo I – Classificação');
  });

  it('tira da tela o que já mostrava quando conferir de novo passa a ser recusado', async () => {
    await abrir(comDocumento('PRONTO'));
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));

    await clicar('Conferir de novo');
    await responder(IMPEDIMENTOS, { ...FALHA_DO_SERVIDOR, status: 404 }, 404);

    expect(texto()).toContain('Não é possível conferir este item');
    expect(texto()).not.toContain('Documento do resultado');
    expect(texto()).not.toContain('O que falta para publicar');
  });

  it('não deixa a resposta atrasada de um item trocar a chave do pedido de outro', async () => {
    await abrir(SEM_DOCUMENTO);
    await clicar('Gerar documento');
    const doPrimeiro = controller.expectOne(DOCUMENTOS);
    const outro = `${DO_PROCESSO}/produtos-previstos/produto-2`;
    tela.fixture.componentRef.setInput('produtoId', 'produto-2');
    await estabilizar();
    await responder(`${DO_PROCESSO}/produtos-previstos`, { fases: [], etapasSemFase: [] });
    await responder(`${outro}/impedimentos-da-publicacao`, SEM_DOCUMENTO);
    await clicar('Gerar documento');
    const incerto = controller.expectOne(`${outro}/documentos-do-resultado`);
    incerto.flush(FALHA_DO_SERVIDOR, {
      status: 500,
      statusText: 'erro',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await estabilizar();

    doPrimeiro.flush(documento('PRONTO', 'Pronto'), { status: 200, statusText: 'OK' });
    await estabilizar();
    await clicar('Gerar documento');
    const repetido = controller.expectOne(`${outro}/documentos-do-resultado`);

    const chave = (pedido: typeof incerto) => pedido.request.headers.get('Idempotency-Key');
    expect(chave(repetido)).toBe(chave(incerto));
    repetido.flush(documento('PRONTO', 'Pronto'), { status: 200, statusText: 'OK' });
    await estabilizar();
  });

  it('gera de novo com outra chave o documento que a conferência revelou depois da falta de resposta', async () => {
    await abrir(SEM_DOCUMENTO);
    await clicar('Gerar documento');
    const perdido = controller.expectOne(DOCUMENTOS);
    perdido.error(new ProgressEvent('error'));
    await estabilizar();
    await clicar('Conferir de novo');
    await responder(IMPEDIMENTOS, comDocumento('FALHOU'));
    await responder(`${DOCUMENTOS}/documento-1`, documento('FALHOU', 'Não foi possível gerar'));

    await clicar('Gerar de novo');
    const seguinte = controller.expectOne(DOCUMENTOS);

    const chave = (pedido: typeof perdido) => pedido.request.headers.get('Idempotency-Key');
    expect(chave(seguinte)).not.toBe(chave(perdido));
    seguinte.flush(documento('PRONTO', 'Pronto'));
    await estabilizar();
  });

  it('avisa que o resultado sem cálculo no sistema é publicado de outra forma', async () => {
    await abrir({
      ...SEM_DOCUMENTO,
      exigencia: {
        codigo: ExigenciaDoCalculoCodigo.SEM_CALCULO_NO_SISTEMA,
        rotulo: 'Sem cálculo no sistema',
      },
      causas: [{ codigo: 'r', mensagem: 'A regra deste processo não tem cálculo.' }],
    });

    expect(texto()).toContain('A regra deste processo não tem cálculo.');
    expect(texto()).not.toContain('Documento do resultado');
  });

  it('não oferece nova tentativa quando a recusa não vai mudar', async () => {
    await tela.criar();
    await responder(`${DO_PROCESSO}/produtos-previstos`, { fases: [], etapasSemFase: [] });
    await responder(IMPEDIMENTOS, { ...FALHA_DO_SERVIDOR, status: 404 }, 404);

    expect(texto()).toContain('Não é possível conferir este item');
    expect(texto()).not.toContain('Tentar novamente');
  });

  it('baixa o arquivo pelo endereço temporário que a API entrega', async () => {
    const baixados: string[] = [];
    const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      baixados.push(this.href);
    });
    onTestFinished(() => clique.mockRestore());
    await abrir(comDocumento('PRONTO'));
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));

    await clicar('Baixar anexo-i.pdf');
    await responder(`${DOCUMENTOS}/documento-1/arquivos/arquivo-1/acesso`, {
      url: 'https://arquivos.exemplo/anexo-i.pdf',
      expiraEm: '2027-01-26T09:20:00Z',
    });

    expect(baixados).toEqual(['https://arquivos.exemplo/anexo-i.pdf']);
  });

  it('mostra quem assina como a consulta do documento informa', async () => {
    await abrir(comDocumento('PRONTO'));

    await responder(`${DOCUMENTOS}/documento-1`, {
      ...documento('PRONTO', 'Pronto'),
      assinantes: [{ posicao: 2, nome: 'Marlene Teste' }],
    });

    expect(texto()).toContain('1º: Marlene Teste');
  });

  it('não oferece baixar os arquivos a quem não pode, e diz o motivo', async () => {
    await abrir({ ...comDocumento('PRONTO'), contaPodeAbrirArquivos: false });
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));
    await responder(`${DOCUMENTOS}/documento-1`, {
      ...documento('PRONTO', 'Pronto'),
      contaPodeAbrirArquivos: false,
    });

    expect(texto()).toContain('Você não tem acesso ao conteúdo desta lista');
    expect(tela.botao('Baixar anexo-i.pdf')).toBeUndefined();
  });

  it('não oferece baixar quando o documento nega acesso aos arquivos', async () => {
    await abrir(comDocumento('PRONTO'));
    await responder(`${DOCUMENTOS}/documento-1`, {
      ...documento('PRONTO', 'Pronto'),
      contaPodeAbrirArquivos: false,
    });
    await responder(`${DOCUMENTOS}/documento-1`, {
      ...documento('PRONTO', 'Pronto'),
      contaPodeAbrirArquivos: false,
    });

    expect(texto()).toContain('Você não tem acesso ao conteúdo desta lista');
    expect(tela.botao('Baixar anexo-i.pdf')).toBeUndefined();
  });

  it.each([403, 404])('retira o documento quando a releitura recebe %i', async (status) => {
    await abrir(comDocumento('PRONTO'));
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));
    await clicar('Conferir de novo');
    await responder(IMPEDIMENTOS, comDocumento('PRONTO'));
    await responder(`${DOCUMENTOS}/documento-1`, { ...FALHA_DO_SERVIDOR, status }, status);

    expect(texto()).toContain('Indisponível');
    expect(texto()).not.toContain('Documento: Pronto.');
    expect(texto()).not.toContain('Consultando o documento…');
    expect(texto()).not.toContain('Anexo I – Classificação');
    expect(tela.botao('Gerar documento')).toBeUndefined();
    expect(tela.botao('Gerar de novo')).toBeUndefined();
  });

  it('mantém o documento quando a releitura recebe erro do servidor', async () => {
    await abrir(comDocumento('PRONTO'));
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));
    await clicar('Conferir de novo');
    await responder(IMPEDIMENTOS, comDocumento('PRONTO'));
    await responder(`${DOCUMENTOS}/documento-1`, FALHA_DO_SERVIDOR, 500);

    expect(texto()).toContain('Indisponível');
    expect(texto()).toContain('Documento: Pronto.');
    expect(texto()).toContain('Anexo I – Classificação');
  });
});
