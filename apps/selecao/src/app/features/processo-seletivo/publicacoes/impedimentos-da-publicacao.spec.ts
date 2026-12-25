import { TestBed } from '@angular/core/testing';
import { ArquivosDaPublicacao } from '@uniplus/shared-data/envio-de-documentos';
import { armazenamentoSimulado } from '@uniplus/shared-testing';
import { describe, expect, it, vi } from 'vitest';

import { impedimentosDaPublicacao } from './impedimentos-da-publicacao';
import { recusaDoProblema } from '@uniplus/shared-ui/components';

function arquivos(): ArquivosDaPublicacao {
  return TestBed.runInInjectionContext(
    () =>
      new ArquivosDaPublicacao({
        rotas: () => null,
        upload: armazenamentoSimulado(),
        recusaDaRemocao: recusaDoProblema,
        explicar: () => '',
        aoEditar: vi.fn(),
      }),
  );
}

describe('impedimentosDaPublicacao', () => {
  it('junta a falta de ato para corrigir ao que falta nos arquivos', () => {
    expect(impedimentosDaPublicacao(arquivos(), true)).toEqual([
      'Envie o documento principal, em PDF.',
      'Não há documento publicado que possa ser corrigido por este tipo.',
    ]);
  });
});
