import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { ORGANIZACAO_BASE_PATH, type UnidadeDto } from '@uniplus/shared-data/organizacao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { CatalogoDeUnidadesDoCadastro } from '../../cronograma/catalogos/catalogo-de-unidades-do-cadastro.service';
import { CatalogoDeUnidades } from './catalogo-de-unidades.service';

const BASE = 'http://localhost:5000';
const ROTA_UNIDADES = `${BASE}/api/organizacao/unidades`;
const CGA = { id: 'unidade-cga', sigla: 'CGA', nome: 'Centro de Gestão Acadêmica' } as UnidadeDto;
const ICE = { id: 'unidade-ice', sigla: 'ICE', nome: 'Instituto de Ciências Exatas' } as UnidadeDto;

describe('CatalogoDeUnidades com o cadastro do cronograma', () => {
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ProcessoSeletivoStore,
        CatalogoDeUnidadesDoCadastro,
        CatalogoDeUnidades,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: ORGANIZACAO_BASE_PATH, useValue: BASE },
      ],
    });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('identificação e cronograma pedem as unidades uma vez e mostram a mesma lista na mesma ordem', () => {
    const identificacao = TestBed.inject(CatalogoDeUnidades);
    const cronograma = TestBed.inject(CatalogoDeUnidadesDoCadastro);

    cronograma.carregar();
    const pedidos = controller.match((r) => r.url.startsWith(ROTA_UNIDADES));
    expect(pedidos).toHaveLength(1);
    pedidos[0]?.flush([ICE, CGA]);

    expect(cronograma.opcoes()).toEqual([
      { id: 'unidade-ice', rotulo: 'ICE — Instituto de Ciências Exatas' },
      { id: 'unidade-cga', rotulo: 'CGA — Centro de Gestão Acadêmica' },
    ]);
    expect(identificacao.opcoes()).toEqual(cronograma.opcoes());
  });
});
