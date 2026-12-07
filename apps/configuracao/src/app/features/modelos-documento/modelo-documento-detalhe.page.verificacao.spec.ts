import { TestBed } from '@angular/core/testing';
import { SituacaoDoArquivoDoModeloCodigo } from '@uniplus/shared-data/configuracao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModeloDocumentoDetalhePage } from './modelo-documento-detalhe.page';
import {
  ARQUIVO,
  MODELO,
  criarStoreFalsa,
  criarTipos,
  prepararPagina,
} from './modelos-documento.testing';

const store = { ...criarStoreFalsa(), reconsultar: vi.fn() };
const tipos = criarTipos([]);

beforeEach(() => {
  vi.useFakeTimers();
  store.reconsultar.mockReset().mockResolvedValue(undefined);
  store.abrir.mockImplementation(async () => {
    store.modeloAberto.set({
      ...MODELO,
      arquivos: [
        {
          ...ARQUIVO,
          situacao: {
            codigo: SituacaoDoArquivoDoModeloCodigo.EM_VERIFICACAO,
            rotulo: 'Em verificação',
          },
        },
      ],
    });
  });
  tipos.carregar.mockResolvedValue(undefined);
  store.modeloAberto.set(null);
  prepararPagina(ModeloDocumentoDetalhePage, store, tipos);
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers();
});

describe('acompanhamento no detalhe do modelo', () => {
  it('recomeça ao abrir e para ao destruir a página', async () => {
    const fixture = TestBed.createComponent(ModeloDocumentoDetalhePage);
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.abrir).toHaveBeenCalledOnce();
    expect(store.reconsultar).toHaveBeenCalledOnce();
    fixture.destroy();
    await vi.advanceTimersByTimeAsync(30000);
    expect(store.reconsultar).toHaveBeenCalledOnce();
  });
});
