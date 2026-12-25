import { describe, expect, it } from 'vitest';

import type { DocumentoAvaliado } from './documentos-avaliados';
import { documento } from './documentos-avaliados.testing';
import {
  acompanharDocumentos,
  type DocumentosAcompanhados,
  recusaDeDocumentoVale,
} from './vigencia-das-recusas-de-documento';

const CAMPO = 'documentos.exigencia-Renda';
const renda = (situacao: string, ocorrenciaId: string | null = null): DocumentoAvaliado =>
  documento('Renda', { situacao, ocorrenciaId });

/** O que se acompanha depois de cada avaliação concluída, na ordem; a primeira é a da chegada. */
function depoisDe(...avaliacoes: (readonly DocumentoAvaliado[] | null)[]): DocumentosAcompanhados {
  return avaliacoes.reduce<DocumentosAcompanhados>(
    (anteriores, documentos) =>
      acompanharDocumentos(anteriores, documentos && { documentos, regras: regrasDe(documentos) }),
    new Map(),
  );
}

/** Cada documento exigido, solto na estrutura de regras. */
function regrasDe(documentos: readonly DocumentoAvaliado[]) {
  return documentos.map((d) => ({
    forma: 'DOCUMENTO' as const,
    documento: {
      chave: `${d.exigenciaId}:${d.ocorrenciaId ?? ''}`,
      exigidas: [{ chave: `${d.exigenciaId}:${d.ocorrenciaId ?? ''}` }],
    } as never,
  }));
}

const vale = (acompanhados: DocumentosAcompanhados, campo = CAMPO): boolean =>
  recusaDeDocumentoVale(campo, acompanhados);

describe('quanto vale a recusa de um documento', () => {
  it('antes da primeira avaliação concluída, vale', () => {
    expect(vale(depoisDe(null))).toBe(true);
  });

  it.each([
    ['fica igual', [renda('PODE_SER_EXIGIDO')], true],
    ['passa a ser exigido e falta o arquivo', [renda('PENDENTE')], true],
    ['deixa de ser exigido', [renda('NAO_EXIGIDO')], false],
    ['sai da lista', [], false],
  ])('a de um documento sem decisão, quando ele %s', (_caso, depois, esperado) => {
    expect(vale(depoisDe([renda('PODE_SER_EXIGIDO')], depois))).toBe(esperado);
  });

  it('a de um documento pendente sai quando ele é atendido', () => {
    expect(vale(depoisDe([renda('PENDENTE')], [renda('SATISFEITA')]))).toBe(false);
  });

  it('a que chega com a lista refeita continua enquanto o documento não aparece', () => {
    expect(vale(depoisDe(null, [], null))).toBe(true);
    expect(vale(depoisDe([], [renda('PODE_SER_EXIGIDO')]))).toBe(true);
  });

  it('a de quem entrou na lista depois sai quando ele deixa de ser exigido', () => {
    const entrou = depoisDe([], [renda('PODE_SER_EXIGIDO')], [renda('NAO_EXIGIDO')]);

    expect(vale(entrou)).toBe(false);
  });

  it('a de uma pessoa não é julgada pelo documento de outra', () => {
    const acompanhados = depoisDe([renda('PENDENTE', 'um')], [renda('SATISFEITA', 'um')]);

    expect(vale(acompanhados, `${CAMPO}.dois`)).toBe(true);
    expect(vale(acompanhados, `${CAMPO}.um`)).toBe(false);
  });

  it('a sem pessoa vale enquanto o documento de alguma delas está pendente', () => {
    const inicio = [renda('PENDENTE', 'um'), renda('PENDENTE', 'dois')];

    expect(vale(depoisDe(inicio, [renda('SATISFEITA', 'um'), renda('PENDENTE', 'dois')]))).toBe(
      true,
    );
    expect(vale(depoisDe(inicio, [renda('SATISFEITA', 'um'), renda('SATISFEITA', 'dois')]))).toBe(
      false,
    );
  });

  describe('do documento cujo arquivo outro usa', () => {
    const recebe = renda('PODE_SER_EXIGIDO');
    const usa = (situacao: string): DocumentoAvaliado =>
      documento('Vínculo', { situacao, exigenciaDeEnvioId: 'exigencia-Renda' });

    it('vale enquanto quem usa está pendente e sai quando ele é atendido', () => {
      expect(vale(depoisDe([recebe, usa('PENDENTE')]))).toBe(true);
      expect(vale(depoisDe([recebe, usa('PENDENTE')], [recebe, usa('SATISFEITA')]))).toBe(false);
    });

    it('fora da lista, continua como mensagem geral', () => {
      expect(vale(depoisDe([usa('PENDENTE')], [usa('SATISFEITA')]))).toBe(true);
    });
  });
});
