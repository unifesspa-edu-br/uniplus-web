import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import {
  RegrasCatalogoApi,
  TipoRegraCodigo,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CatalogoDasRegrasDoPreenchimento } from './catalogo-das-regras-do-preenchimento.service';

describe('CatalogoDasRegrasDoPreenchimento', () => {
  const listar = vi.fn();
  let catalogo: CatalogoDasRegrasDoPreenchimento;
  const headers = new HttpHeaders();

  beforeEach(() => {
    listar.mockReset();
    TestBed.configureTestingModule({
      providers: [
        CatalogoDasRegrasDoPreenchimento,
        { provide: RegrasCatalogoApi, useValue: { listar } },
      ],
    });
    catalogo = TestBed.inject(CatalogoDasRegrasDoPreenchimento);
  });

  it('reúne todas as páginas dos três tipos', () => {
    const regra = { codigo: 'REGRA' } as RegraCatalogoDto;
    listar.mockImplementation(({ cursor }: { cursor?: string }) =>
      of(
        apiOk(
          [regra],
          200,
          cursor ? headers : new HttpHeaders({ Link: '</regras?cursor=proxima>; rel="next"' }),
        ),
      ),
    );
    catalogo.carregar();
    expect(listar.mock.calls.map(([argumento]) => argumento.tipo)).toEqual([
      TipoRegraCodigo.REGRA_OCUPACAO_VAGAS,
      TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO,
      TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO,
      TipoRegraCodigo.REGRA_OCUPACAO_VAGAS,
      TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO,
      TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO,
    ]);
    expect(catalogo.regras()).toHaveLength(6);
    expect(catalogo.situacao()).toBe('pronta');
  });

  it('não consulta o catálogo em modo de consulta', () => {
    catalogo.carregar(true);
    expect(listar).not.toHaveBeenCalled();
    expect(catalogo.regras()).toEqual([]);
    expect(catalogo.situacao()).toBe('pronta');
  });

  it('informa falha sem publicar resultados parciais', () => {
    listar
      .mockReturnValueOnce(
        of(
          apiFailure(
            { type: 'about:blank', title: 'Erro', status: 500, code: 'erro', traceId: 'teste' },
            500,
            headers,
          ),
        ),
      )
      .mockReturnValue(of(apiOk([], 200, headers)));
    catalogo.carregar();
    expect(catalogo.situacao()).toBe('falhou');
    expect(catalogo.regras()).toEqual([]);
  });

  it('informa falha quando a leitura é interrompida por erro', () => {
    listar.mockReturnValue(throwError(() => new Error('erro')));
    catalogo.carregar();
    expect(catalogo.situacao()).toBe('falhou');
  });

  it('mantém o carregamento até todas as respostas chegarem e permite tentar de novo', () => {
    const resposta = new Subject<ReturnType<typeof apiOk<readonly RegraCatalogoDto[]>>>();
    listar.mockReturnValue(resposta);
    catalogo.carregar();
    expect(catalogo.situacao()).toBe('carregando');
    listar.mockReturnValue(of(apiOk([], 200, headers)));
    catalogo.carregar();
    resposta.next(apiOk([{ codigo: 'ANTIGA' } as RegraCatalogoDto], 200, headers));
    resposta.complete();
    expect(catalogo.situacao()).toBe('pronta');
    expect(catalogo.regras()).toEqual([]);
  });
});
