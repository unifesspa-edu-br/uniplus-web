import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { apiOk } from '@uniplus/shared-core/http';
import { TiposDocumentoApi } from '@uniplus/shared-data/configuracao';
import { TiposParaModelosService } from './tipos-para-modelos.service';

describe('tipos para modelos', () => {
  it('reúne todas as páginas e identifica as opções pelo nome e código', async () => {
    const listar = vi
      .fn()
      .mockReturnValueOnce(
        of(
          apiOk(
            [{ id: '1', nome: 'Certidão', codigo: 'CERT' }],
            200,
            new HttpHeaders({ Link: '</tipos?cursor=seguinte&direction=next>; rel="next"' }),
          ),
        ),
      )
      .mockReturnValueOnce(
        of(apiOk([{ id: '2', nome: 'Diploma', codigo: 'DIP' }], 200, new HttpHeaders())),
      );
    TestBed.configureTestingModule({
      providers: [TiposParaModelosService, { provide: TiposDocumentoApi, useValue: { listar } }],
    });
    const servico = TestBed.inject(TiposParaModelosService);
    await servico.carregar();
    expect(listar).toHaveBeenCalledTimes(2);
    expect(listar).toHaveBeenLastCalledWith({ cursor: 'seguinte' });
    expect(servico.grupos()[0].options.map((opcao) => opcao.label)).toEqual([
      'Certidão (CERT)',
      'Diploma (DIP)',
    ]);
  });

  it('permite tentar novamente quando uma página falha', async () => {
    const listar = vi
      .fn()
      .mockImplementationOnce(() => {
        throw new Error();
      })
      .mockReturnValue(of(apiOk([{ id: '1', nome: 'Tipo', codigo: 'T' }], 200, new HttpHeaders())));
    TestBed.configureTestingModule({
      providers: [TiposParaModelosService, { provide: TiposDocumentoApi, useValue: { listar } }],
    });
    const servico = TestBed.inject(TiposParaModelosService);
    await servico.carregar();
    expect(servico.erro()).toBe(true);
    await servico.carregar();
    expect(servico.erro()).toBe(false);
  });
});
