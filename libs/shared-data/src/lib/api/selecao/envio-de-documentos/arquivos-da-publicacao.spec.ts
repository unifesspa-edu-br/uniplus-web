import { TestBed } from '@angular/core/testing';
import { armazenamentoSimulado } from '@uniplus/shared-testing';
import { describe, expect, it, vi } from 'vitest';

import { ArquivosDaPublicacao } from './arquivos-da-publicacao';
import { recusaSimulada } from './documentos-a-publicar.testing';

function arquivos(): ArquivosDaPublicacao {
  return TestBed.runInInjectionContext(
    () =>
      new ArquivosDaPublicacao({
        rotas: () => null,
        upload: armazenamentoSimulado(),
        recusaDaRemocao: recusaSimulada,
        explicar: () => '',
        aoEditar: vi.fn(),
      }),
  );
}

const ESCOLHIDO = {
  id: 'escolhido',
  nomeArquivo: 'edital.pdf',
  nome: 'edital',
  progress: 0,
  fase: 'confirmado',
} as const;

/** Um arquivo já selado pelo servidor e já composto no ato: conta como confirmado. */
function anexoDoAto(i: number) {
  return {
    id: `anexo-${i}`,
    nomeArquivo: `lista-${i}.pdf`,
    nome: `lista ${i}`,
    progress: 100,
    fase: 'confirmado' as const,
    documentoAPublicarId: `documento-${i}`,
  };
}

function principalDoAto() {
  return {
    id: 'principal',
    nomeArquivo: 'resultado.pdf',
    nome: 'resultado',
    progress: 100,
    fase: 'confirmado' as const,
    documentoAPublicarId: 'principal-documento',
  };
}

describe('ArquivosDaPublicacao', () => {
  it('descarta o documento principal e os anexos', () => {
    const publicacao = arquivos();
    publicacao.principal.arquivos.set([ESCOLHIDO]);
    publicacao.anexos.arquivos.set([ESCOLHIDO]);

    publicacao.descartar();

    expect(publicacao.principal.arquivos()).toEqual([]);
    expect(publicacao.anexos.arquivos()).toEqual([]);
  });

  it('pede o documento principal quando nada foi escolhido', () => {
    expect(arquivos().impedimentos()).toEqual(['Envie o documento principal, em PDF.']);
  });

  it('aceita 22 anexos, o limite do ato', () => {
    const publicacao = arquivos();
    publicacao.principal.arquivos.set([principalDoAto()]);
    publicacao.anexos.arquivos.set(Array.from({ length: 22 }, (_, i) => anexoDoAto(i)));

    expect(publicacao.impedimentos()).toEqual([]);
  });

  it('avisa o excesso de anexos do ato com 23', () => {
    const publicacao = arquivos();
    publicacao.principal.arquivos.set([principalDoAto()]);
    publicacao.anexos.arquivos.set(Array.from({ length: 23 }, (_, i) => anexoDoAto(i)));

    expect(publicacao.impedimentos()).toEqual(['O documento aceita no máximo 22 anexos.']);
  });
});
