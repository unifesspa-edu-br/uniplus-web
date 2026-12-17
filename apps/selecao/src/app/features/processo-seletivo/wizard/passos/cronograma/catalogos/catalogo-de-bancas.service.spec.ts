import { TestBed } from '@angular/core/testing';
import { TipoDeBancaCodigo, TiposBancaApi } from '@uniplus/shared-data/configuracao';
import type { TipoBancaDto } from '@uniplus/shared-data/configuracao';
import { describe, expect, it, vi } from 'vitest';

import { CatalogoDeBancas } from './catalogo-de-bancas.service';
import { pagina } from './catalogos.testing';

const tipo = (id: string, codigo: string, nome: string) =>
  ({ id, codigo: { codigo: codigo as TipoDeBancaCodigo, rotulo: nome }, nome }) as TipoBancaDto;

describe('CatalogoDeBancas', () => {
  it('oferece todos os tipos do cadastro, sem filtrar por fase, inclusive o da homologação das inscrições', async () => {
    const homologacao = tipo(
      'b1',
      'BANCA_HOMOLOGACAO_INSCRICOES',
      'Banca de homologação das inscrições',
    );
    const entrevista = tipo('b2', 'BANCA_ENTREVISTA', 'Banca de entrevista');
    TestBed.configureTestingModule({
      providers: [
        CatalogoDeBancas,
        {
          provide: TiposBancaApi,
          useValue: { listar: vi.fn(() => pagina([homologacao, entrevista])) },
        },
      ],
    });
    const catalogo = TestBed.inject(CatalogoDeBancas);

    catalogo.carregar();
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(catalogo.bancas().map((banca) => banca.nome)).toEqual([
      'Banca de homologação das inscrições',
      'Banca de entrevista',
    ]);
    expect(catalogo.bancaPorId().get('b1')?.codigo.codigo).toBe('BANCA_HOMOLOGACAO_INSCRICOES');
  });
});
