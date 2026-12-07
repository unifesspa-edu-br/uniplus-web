import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  ModelosDocumentoApi,
  SituacaoDoArquivoDoModeloCodigo,
} from '@uniplus/shared-data/configuracao';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EnvioDeArquivoDoModeloService } from './envio-de-arquivo-do-modelo.service';
import { ModeloDocumentoDetalhePage } from './modelo-documento-detalhe.page';
import { ModelosDocumentoStore } from './modelos-documento.store';
import {
  ARQUIVO,
  MODELO,
  acompanharTipos,
  criarTipos,
  falhaDeRede,
  ok,
} from './modelos-documento.testing';
import { TiposParaModelosService } from './tipos-para-modelos.service';

const api = { obter: vi.fn() };
const mensagem = 'Arquivo em verificação. Isso costuma levar poucos segundos.';
const verificando = {
  ...MODELO,
  arquivos: [
    {
      ...ARQUIVO,
      mensagem,
      situacao: {
        codigo: SituacaoDoArquivoDoModeloCodigo.EM_VERIFICACAO,
        rotulo: 'Em verificação',
      },
    },
  ],
};

describe('consulta da situação no detalhe do modelo', () => {
  let store: ModelosDocumentoStore;

  beforeEach(() => {
    vi.useFakeTimers();
    api.obter.mockReset().mockReturnValue(of(ok(verificando)));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        ModelosDocumentoStore,
        { provide: ModelosDocumentoApi, useValue: api },
        {
          provide: PermissoesService,
          useValue: { garantir: async () => undefined, temAlguma: () => true },
        },
        { provide: EnvioDeArquivoDoModeloService, useValue: {} },
      ],
    });
    TestBed.overrideComponent(ModeloDocumentoDetalhePage, {
      set: {
        providers: [
          { provide: ModelosDocumentoStore, useFactory: () => store },
          { provide: TiposParaModelosService, useFactory: () => acompanharTipos(criarTipos()) },
          {
            provide: ActivatedRoute,
            useValue: { snapshot: { paramMap: convertToParamMap({ id: MODELO.id }) } },
          },
        ],
      },
    });
    store = TestBed.inject(ModelosDocumentoStore);
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  async function abrir(): Promise<void> {
    const fixture = TestBed.createComponent(ModeloDocumentoDetalhePage);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  }

  it.each([
    [SituacaoDoArquivoDoModeloCodigo.CONFIRMADO, null],
    [
      SituacaoDoArquivoDoModeloCodigo.RECUSADO,
      'Este PDF está protegido por senha. Envie o arquivo sem senha.',
    ],
    [
      SituacaoDoArquivoDoModeloCodigo.REENVIO_NECESSARIO,
      'Não recebemos este arquivo. Envie-o novamente.',
    ],
  ])('atualiza a situação %s recebida na consulta', async (codigo, mensagemDaApi) => {
    const arquivo = { ...ARQUIVO, situacao: { codigo, rotulo: codigo }, mensagem: mensagemDaApi };
    api.obter
      .mockReturnValueOnce(of(ok(verificando)))
      .mockReturnValueOnce(of(ok({ ...MODELO, arquivos: [arquivo] })));
    await abrir();
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.obter).toHaveBeenCalledTimes(2);
    expect(store.modeloAberto()?.arquivos).toEqual([arquivo]);
    await vi.advanceTimersByTimeAsync(10000);
    expect(api.obter).toHaveBeenCalledTimes(2);
  });

  it('mantém a verificação após falha e confirma na consulta seguinte', async () => {
    api.obter
      .mockReturnValueOnce(of(ok(verificando)))
      .mockReturnValueOnce(of(falhaDeRede()))
      .mockReturnValueOnce(of(ok({ ...MODELO, arquivos: [ARQUIVO] })));
    await abrir();
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.modeloAberto()).toEqual(verificando);
    expect(store.erro()).toBeNull();
    await vi.advanceTimersByTimeAsync(2000);
    expect(api.obter).toHaveBeenCalledTimes(3);
    expect(store.modeloAberto()?.arquivos).toEqual([ARQUIVO]);
  });
});
