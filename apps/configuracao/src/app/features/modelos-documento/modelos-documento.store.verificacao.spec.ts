import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { type ApiResult } from '@uniplus/shared-core/http';
import { ModelosDocumentoApi, type ModeloDeDocumentoDto } from '@uniplus/shared-data/configuracao';
import { EnvioDeArquivoDoModeloService } from './envio-de-arquivo-do-modelo.service';
import { ModelosDocumentoStore } from './modelos-documento.store';
import { falhaDeRede, MODELO, ok } from './modelos-documento.testing';

const api = { obter: vi.fn() };
const permissoes = { temAlguma: vi.fn() };

describe('reconsulta do modelo', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    permissoes.temAlguma.mockReturnValue(true);
    TestBed.configureTestingModule({
      providers: [
        ModelosDocumentoStore,
        { provide: ModelosDocumentoApi, useValue: api },
        { provide: PermissoesService, useValue: permissoes },
        { provide: EnvioDeArquivoDoModeloService, useValue: {} },
      ],
    });
  });

  it('atualiza o modelo quando a resposta continua atual', async () => {
    const atualizado = { ...MODELO, nome: 'Atualizado' };
    api.obter.mockReturnValue(of(ok(atualizado)));
    const store = TestBed.inject(ModelosDocumentoStore);
    store.modeloAberto.set(MODELO);
    await store.reconsultar(MODELO.id);
    expect(store.modeloAberto()).toBe(atualizado);
  });

  it('descarta uma resposta anterior a outra alteração', async () => {
    const resposta = new Subject<ApiResult<ModeloDeDocumentoDto>>();
    api.obter.mockReturnValue(resposta);
    const store = TestBed.inject(ModelosDocumentoStore);
    store.modeloAberto.set(MODELO);
    const consulta = store.reconsultar(MODELO.id);
    const alterado = { ...MODELO, nome: 'Alterado' };
    store.modeloAberto.set(alterado);
    resposta.next(ok(MODELO));
    await consulta;
    expect(store.modeloAberto()).toBe(alterado);
  });

  it('não registra falha da consulta', async () => {
    api.obter.mockReturnValue(of(falhaDeRede()));
    const store = TestBed.inject(ModelosDocumentoStore);
    store.modeloAberto.set(MODELO);
    await store.reconsultar(MODELO.id);
    expect(store.erro()).toBeNull();
    expect(store.acessoNegado()).toBe(false);
    expect(store.modeloAberto()).toBe(MODELO);
  });

  it('não consulta sem permissão e descarta resposta após perdê-la', async () => {
    const resposta = new Subject<ApiResult<ModeloDeDocumentoDto>>();
    api.obter.mockReturnValue(resposta);
    const store = TestBed.inject(ModelosDocumentoStore);
    store.modeloAberto.set(MODELO);
    const consulta = store.reconsultar(MODELO.id);
    permissoes.temAlguma.mockReturnValue(false);
    resposta.next(ok({ ...MODELO, nome: 'Atualizado' }));
    await consulta;
    await store.reconsultar(MODELO.id);
    expect(api.obter).toHaveBeenCalledTimes(1);
    expect(store.modeloAberto()).toBe(MODELO);
  });
});
