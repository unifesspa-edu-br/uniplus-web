import { signal } from '@angular/core';
import axe from 'axe-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { DocumentoAvaliado } from './documentos-avaliados';
import {
  arquivoVerificado,
  bloco,
  configurarOBloco,
  documento,
  entradasDoBloco,
  montarOBloco,
  naTela,
  nestaFase,
} from './documentos-da-inscricao.testing';
import {
  type AlteracoesDosArquivos,
  campoDaExigencia,
  type EnvioDeDocumentos,
} from './envio-de-documentos';
import { PermissaoDeEdicao } from './permissao-de-edicao';

const ENVIO: EnvioDeDocumentos = {
  arquivos: signal([]),
  nomesEscolhidos: signal<ReadonlyMap<string, string>>(new Map()),
  alteracoes: signal<AlteracoesDosArquivos>(new Map()),
  mudancas: signal(0),
  ocupado: signal(false),
  oQueSeEnvia: 'a inscrição' as const,
  enviar: vi.fn(),
  remover: vi.fn(),
  baixar: vi.fn(),
};

const LAUDO = 'Laudo médico';
const HISTORICO = 'Histórico escolar';
const ESCOLA_PUBLICA = 'escola-publica';

const comArquivo = (nome: string): DocumentoAvaliado =>
  documento(nome, { arquivos: [arquivoVerificado(`arquivo-${nome}`)] });

/** O documento que usa o arquivo enviado no histórico. */
const peloHistorico = (ocorrenciaId: string | null = null): DocumentoAvaliado =>
  documento('Escola pública', {
    exigenciaId: `exigencia-${ESCOLA_PUBLICA}`,
    exigenciaDeEnvioId: `exigencia-${HISTORICO}`,
    ocorrenciaId,
    acoes: { podeEnviarArquivo: false },
  });

const permissao = (...exigencias: string[]): PermissaoDeEdicao =>
  new PermissaoDeEdicao(
    new Set(exigencias.map((nome) => campoDaExigencia(`exigencia-${nome}`, null))),
    'Seu cadastro está em análise.',
  );

describe('documentos com permissão de edição', () => {
  beforeEach(configurarOBloco);

  const montar = (
    documentos: DocumentoAvaliado[],
    permitido: PermissaoDeEdicao | null,
  ): HTMLElement => {
    const entradas = entradasDoBloco(naTela(nestaFase(...documentos)), ENVIO, null);
    const fixture = montarOBloco({ ...entradas, permissao: permitido });
    return bloco(fixture.nativeElement as HTMLElement);
  };
  const cartao = (tela: HTMLElement, nome: string) =>
    [...tela.querySelectorAll<HTMLElement>('li')].find((li) =>
      li.querySelector('h4')?.textContent?.startsWith(nome),
    ) as HTMLElement;
  const zonaDeEnvio = (item: HTMLElement) =>
    item.querySelector('button.uni-uploader__drop') as HTMLButtonElement;
  const acoesDoArquivo = (item: HTMLElement) =>
    [...item.querySelectorAll('.uni-uploader__item-actions button')].map((b) =>
      b.textContent?.trim(),
    );
  const descricoes = (tela: HTMLElement, elemento: HTMLElement) =>
    (elemento.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter(Boolean)
      .map((id) => tela.querySelector(`[id="${id}"]`)?.textContent?.trim());

  it('sem a permissão, o envio e a remoção seguem o que a API permite', () => {
    const tela = montar([comArquivo(LAUDO)], null);

    expect(zonaDeEnvio(cartao(tela, LAUDO)).disabled).toBe(false);
    expect(acoesDoArquivo(cartao(tela, LAUDO))).toEqual(['Baixar', 'Remover']);
    expect(tela.textContent).not.toContain('Só para leitura.');
  });

  it('o documento não pedido não se troca, diz o porquê e ainda se baixa', () => {
    const tela = montar([comArquivo(LAUDO)], permissao());
    const laudo = cartao(tela, LAUDO);

    expect(zonaDeEnvio(laudo).disabled).toBe(true);
    expect(descricoes(tela, zonaDeEnvio(laudo))).toContain('Só para leitura.');
    expect(acoesDoArquivo(laudo)).toEqual(['Baixar']);
  });

  it('o documento pedido se troca e é destacado', () => {
    const tela = montar([comArquivo(LAUDO), comArquivo(HISTORICO)], permissao(LAUDO));
    const laudo = cartao(tela, LAUDO);

    expect(zonaDeEnvio(laudo).disabled).toBe(false);
    expect(descricoes(tela, zonaDeEnvio(laudo))).toEqual(['Correção pedida']);
    expect(acoesDoArquivo(laudo)).toEqual(['Baixar', 'Remover']);
    expect(zonaDeEnvio(cartao(tela, HISTORICO)).disabled).toBe(true);
  });

  it('o pedido a quem usa o arquivo libera quem o recebe', () => {
    const tela = montar([comArquivo(HISTORICO), peloHistorico()], permissao(ESCOLA_PUBLICA));
    const recebe = cartao(tela, HISTORICO);
    const atalho = cartao(tela, 'Escola pública').querySelector(
      '.documentos-da-inscricao__de-outro button',
    ) as HTMLElement;

    expect(zonaDeEnvio(recebe).disabled).toBe(false);
    expect(descricoes(tela, zonaDeEnvio(recebe))).toEqual(['Correção pedida']);
    expect(descricoes(tela, atalho)).toEqual(['Correção pedida']);
  });

  it('o pedido do documento de outra pessoa não libera o arquivo', () => {
    const pedido = campoDaExigencia(`exigencia-${ESCOLA_PUBLICA}`, 'p2');
    const tela = montar(
      [comArquivo(HISTORICO), peloHistorico('p2')],
      new PermissaoDeEdicao(new Set([pedido]), 'Seu cadastro está em análise.'),
    );

    expect(zonaDeEnvio(cartao(tela, HISTORICO)).disabled).toBe(true);
  });

  it('não apresenta violação de acessibilidade com documento em leitura e pedido', async () => {
    const tela = montar([comArquivo(LAUDO), comArquivo(HISTORICO)], permissao(LAUDO));

    // O contraste depende dos estilos globais do design system, que o teste de unidade não carrega.
    const resultado = await axe.run(tela, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      rules: { 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations.map((v) => v.id)).toEqual([]);
  });
});
