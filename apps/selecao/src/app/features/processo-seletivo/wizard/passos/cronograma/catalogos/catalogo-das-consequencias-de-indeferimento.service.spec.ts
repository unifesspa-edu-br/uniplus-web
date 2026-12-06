import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import {
  ConsequenciaDoDescumprimentoCodigo,
  VocabulariosDaComprovacaoApi,
} from '@uniplus/shared-data/selecao';
import { CatalogoDasConsequenciasDeIndeferimento } from './catalogo-das-consequencias-de-indeferimento.service';

describe('CatalogoDasConsequenciasDeIndeferimento', () => {
  it('informa falha, repete a leitura e conserva a resposta', () => {
    const buscar = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error()))
      .mockReturnValue(
        of({
          ok: true,
          data: [
            {
              codigo: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
              rotulo: 'Rótulo',
              descricao: 'Descrição',
            },
          ],
        }),
      );
    TestBed.configureTestingModule({
      providers: [
        CatalogoDasConsequenciasDeIndeferimento,
        {
          provide: VocabulariosDaComprovacaoApi,
          useValue: { listarConsequenciasDeIndeferimento: buscar },
        },
      ],
    });
    const catalogo = TestBed.inject(CatalogoDasConsequenciasDeIndeferimento);
    expect(catalogo.opcoes()).toEqual([{ valor: '', rotulo: 'Não decide sozinha' }]);
    catalogo.carregar();
    expect(catalogo.situacao()).toBe('falhou');
    catalogo.recarregar();
    expect(catalogo.situacao()).toBe('pronto');
    expect(catalogo.opcoes()).toEqual([
      { valor: '', rotulo: 'Não decide sozinha' },
      {
        valor: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
        rotulo: 'Rótulo',
        descricao: 'Descrição',
      },
    ]);
    catalogo.carregar();
    expect(buscar).toHaveBeenCalledTimes(2);
  });
});
