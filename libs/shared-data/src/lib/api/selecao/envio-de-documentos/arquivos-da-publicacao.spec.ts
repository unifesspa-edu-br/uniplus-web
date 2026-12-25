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
});
