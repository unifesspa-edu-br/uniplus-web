import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  SELECAO_BASE_PATH,
  SituacaoDoDocumentoDoResultadoCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';

import { documentoCom } from '../resultado-da-classificacao/arquivos-para-assinar.testing';
import { DocumentoGerado } from './documento-gerado.service';

const ITEM = { processoSeletivoId: 'p1', produtoId: 'produto-1' };
const EM_GERACAO = {
  codigo: SituacaoDoDocumentoDoResultadoCodigo.EM_GERACAO,
  rotulo: 'Em geração',
};

function criar(): DocumentoGerado {
  TestBed.configureTestingModule({
    providers: [
      DocumentoGerado,
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: 'http://api' },
    ],
  });
  return TestBed.inject(DocumentoGerado);
}

describe('DocumentoGerado: o documento que veio com outra consulta', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify({ ignoreCancelled: true }));

  it('passa a ser o mostrado, sem outra consulta', () => {
    const gerado = criar();
    gerado.abrir(ITEM);

    gerado.mostrar(documentoCom({ id: 'doc-2' }));

    expect(gerado.documento()?.id).toBe('doc-2');
  });

  it('não volta a em geração o que já saiu dela', () => {
    const gerado = criar();
    gerado.abrir(ITEM);
    gerado.mostrar(documentoCom());

    gerado.mostrar(documentoCom({ situacao: EM_GERACAO }));

    expect(gerado.documento()?.situacao.codigo).toBe(SituacaoDoDocumentoDoResultadoCodigo.PRONTO);
  });

  it('adota o documento em geração de outro identificador', () => {
    const gerado = criar();
    gerado.abrir(ITEM);
    gerado.mostrar(documentoCom());

    gerado.mostrar(documentoCom({ id: 'doc-2', situacao: EM_GERACAO }));

    expect(gerado.documento()?.id).toBe('doc-2');
    expect(gerado.documento()?.situacao).toEqual(EM_GERACAO);
  });

  it('não vale com um pedido de geração em curso', () => {
    const gerado = criar();
    gerado.abrir(ITEM);
    void gerado.gerar();

    gerado.mostrar(documentoCom({ id: 'doc-2' }));

    expect(gerado.documento()).toBeNull();
    expect(gerado.pedindo()).toBe(true);
    const pedido = TestBed.inject(HttpTestingController).expectOne({ method: 'POST' });
    expect(pedido.request.url).toContain('/produtos-previstos/produto-1/documentos-do-resultado');
  });
});
