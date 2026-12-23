import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { ArquivosDaPublicacao } from './arquivos-da-publicacao';

function arquivos(): ArquivosDaPublicacao {
  return TestBed.runInInjectionContext(
    () =>
      new ArquivosDaPublicacao({
        processoId: () => null,
        servicoDeAnexos: { abrirEnvio: vi.fn(), listarDocumentos: vi.fn() },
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
    expect(arquivos().impedimentos(false)).toEqual(['Envie o documento principal, em PDF.']);
  });

  it('junta a falta de ato para corrigir ao que falta nos arquivos', () => {
    expect(arquivos().impedimentos(true)).toEqual([
      'Envie o documento principal, em PDF.',
      'Não há documento publicado que possa ser corrigido por este tipo.',
    ]);
  });
});
