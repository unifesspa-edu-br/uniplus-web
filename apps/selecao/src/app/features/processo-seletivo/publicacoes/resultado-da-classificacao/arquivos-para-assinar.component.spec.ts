import type { DocumentoDoResultadoDto } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ArquivosNaTela,
  arquivo,
  documentoCom,
  planilha,
  CHAMADA,
  DA_CHAMADA,
  DO_DOCUMENTO,
} from './arquivos-para-assinar.testing';

describe('ArquivosParaAssinarComponent: o que mostra', () => {
  let tela: ArquivosNaTela;

  beforeEach(() => {
    vi.useFakeTimers();
    tela = new ArquivosNaTela();
  });

  afterEach(() => {
    // Restaurados antes da conferência: se ela falhar, o teste seguinte começa limpo.
    vi.restoreAllMocks();
    vi.useRealTimers();
    tela.controller.verify();
  });

  const host = () => tela.host();
  const texto = () => tela.texto();
  const botoes = () => tela.botoes();
  const botao = (nome: string) => tela.botao(nome);
  const estabilizar = (esperaEmMs?: number) => tela.estabilizar(esperaEmMs);
  const abrir = (documento?: DocumentoDoResultadoDto, podeBaixar?: boolean) =>
    tela.abrir(documento, podeBaixar);

  const passos = (): string[] =>
    Array.from(host().querySelectorAll('ol li')).map((item) =>
      (item.textContent ?? '').replace(/\s+/g, ' ').trim(),
    );

  it('mostra como assinar antes dos botões de baixar, e cada botão a cita', async () => {
    await abrir();

    const orientacao = host().querySelector('#resultado-como-assinar') as HTMLElement;
    const lido = (orientacao.textContent ?? '').replace(/\s+/g, ' ');
    expect(lido).toContain('Como assinar');
    expect(passos()).toEqual([
      'Baixe cada PDF. Não junte arquivos nem imprima em PDF.',
      'Assine no gov.br. Se mais de uma pessoa assina, uma assina depois da outra, sempre sobre o último arquivo assinado.',
      'Envie aqui o PDF assinado de cada arquivo da lista. Quando todos estiverem recebidos, volte às publicações e clique em Publicar, no item do resultado.',
    ]);
    const botoesDeDownload = botoes().filter((alvo) =>
      (alvo.getAttribute('aria-label') ?? alvo.textContent?.trim() ?? '').startsWith('Baixar'),
    );
    for (const alvo of botoesDeDownload) {
      expect(alvo.getAttribute('aria-describedby')).toContain('resultado-como-assinar');
      expect(orientacao.compareDocumentPosition(alvo) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(
        0,
      );
    }
    expect(botoesDeDownload).toHaveLength(4);
  });

  it('numera quem assina pela ordem, ainda que a posição na lista da fase pule números', async () => {
    await abrir(
      documentoCom({
        assinantes: [
          { posicao: 7, nome: 'Renato Teste' },
          { posicao: 2, nome: 'Marlene Teste' },
          { posicao: 5, nome: 'Diogo Teste' },
        ],
      }),
    );

    const nomes = Array.from(host().querySelectorAll('ul.orientacao__assinantes li')).map((li) =>
      li.textContent?.trim(),
    );
    expect(nomes).toEqual(['1º: Marlene Teste', '2º: Diogo Teste', '3º: Renato Teste']);
  });

  it.each([
    ['não vêm', undefined],
    ['vêm vazios', []],
  ])('não lista quem assina quando os assinantes %s', async (_caso, assinantes) => {
    await abrir(documentoCom({ assinantes }));

    expect(texto()).not.toContain('Quem assina, na ordem');
  });

  it('mostra o nome e o tamanho de cada arquivo, e omite o tamanho que não veio', async () => {
    const semTamanho = { ...arquivo(2), tamanhoEmBytes: undefined as unknown as number };
    await abrir(documentoCom({ arquivos: [arquivo(1), semTamanho] }));

    const linhas = Array.from(host().querySelectorAll('ul.arquivos > li > .arquivos__dados')).map(
      (dados) => (dados.textContent ?? '').replace(/\s+/g, ' ').trim(),
    );
    expect(linhas).toEqual([
      'anexo-i-parte-1.pdf Anexo I – Classificação, parte 1 de 3 (2 KB)',
      'anexo-i-parte-2.pdf Anexo I – Classificação, parte 2 de 3',
    ]);
  });

  it('só oferece baixar todos, e avisa da autorização do navegador, com mais de um arquivo', async () => {
    await abrir(documentoCom({ arquivos: [arquivo(1)] }));

    expect(botao('Baixar todos')).toBeUndefined();
    expect(texto()).not.toContain('pedir autorização');

    tela.fixture.componentRef.setInput('documento', documentoCom());
    await estabilizar();
    tela.controller.expectOne(DO_DOCUMENTO).flush(documentoCom());
    await estabilizar();

    const todos = botao('Baixar todos') as HTMLButtonElement;
    expect(todos.getAttribute('aria-describedby')).toContain('resultado-aviso-de-varios-downloads');
    expect(texto()).toContain('O navegador pode pedir autorização para baixar vários arquivos.');
  });

  it('diz que a planilha não se assina, e só dela', async () => {
    await abrir(documentoCom({ arquivos: [arquivo(1), planilha(2)] }));

    expect(texto().split('Planilha: não se assina.')).toHaveLength(2);
    expect(botao('Baixar todos')).toBeDefined();
  });

  it('após publicar oferece somente as planilhas no download conjunto', async () => {
    await abrir(documentoCom({ arquivos: [arquivo(1), planilha(2), planilha(3)] }));
    tela.fixture.componentRef.setInput('publicado', true);
    await estabilizar();

    expect(botao('Baixar anexo-i-parte-1.pdf')).toBeUndefined();
    expect(botao('Baixar anexo-i-parte-2.ods')?.getAttribute('aria-describedby')).toBeNull();
    expect(texto()).not.toContain('Como assinar');
    expect(host().querySelector('input[type="file"]')).toBeNull();
    await tela.clicar('Baixar todos');
    tela.controller.expectOne(`${DO_DOCUMENTO}/arquivos/planilha-2/acesso`).flush({
      url: 'https://arquivos.exemplo/planilha-2.ods',
      expiraEm: '2027-01-26T09:20:00Z',
    });
    await estabilizar();
    await estabilizar(1000);
    tela.controller.expectOne(`${DO_DOCUMENTO}/arquivos/planilha-3/acesso`).flush({
      url: 'https://arquivos.exemplo/planilha-3.ods',
      expiraEm: '2027-01-26T09:20:00Z',
    });
    await estabilizar();
    expect(tela.baixados).toEqual([
      'https://arquivos.exemplo/planilha-2.ods',
      'https://arquivos.exemplo/planilha-3.ods',
    ]);
  });

  it('diz por que a conta não baixa, sem oferecer botão', async () => {
    await abrir(documentoCom(), false);
    tela.controller.expectOne(DO_DOCUMENTO).flush(documentoCom({ contaPodeAbrirArquivos: false }));
    await estabilizar();

    expect(texto()).toContain('Você não tem acesso ao conteúdo desta lista');
    expect(botoes()).toEqual([]);
    expect(texto()).toContain('anexo-i-parte-1.pdf');
  });

  it('na chamada, oferece os arquivos sem pedir assinatura nem envio', async () => {
    await tela.abrir(documentoCom(), true, CHAMADA);

    expect(texto()).toContain('Arquivos da lista');
    expect(texto()).not.toContain('Como assinar');
    expect(host().querySelector('input[type="file"]')).toBeNull();
    expect(botao('Baixar todos')).toBeDefined();
    // Sem envio, nada relê o documento.
    tela.controller.expectNone(() => true);
  });

  it('na chamada, baixa pelo acesso da lista daquela chamada', async () => {
    await tela.abrir(documentoCom(), true, CHAMADA);

    await tela.clicar('Baixar anexo-i-parte-1.pdf');
    tela.controller
      .expectOne(`${DA_CHAMADA}/documentos-do-resultado/documento-1/arquivos/arquivo-1/acesso`)
      .flush({ url: 'https://arquivos.exemplo/lista.pdf', expiraEm: '2027-01-26T09:20:00Z' });
    await estabilizar();

    expect(tela.baixados).toEqual(['https://arquivos.exemplo/lista.pdf']);
  });
});
