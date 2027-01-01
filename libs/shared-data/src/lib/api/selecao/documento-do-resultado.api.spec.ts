import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DocumentoDoResultadoApi } from './documento-do-resultado.api';
import type { DocumentoDoResultadoDto } from './documento-do-resultado.contrato';
import {
  AnexoDoResultadoCodigo,
  FormatoDeDocumentoCodigo,
  SituacaoDoDocumentoDoResultadoCodigo,
} from './schema';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const ITEM = { processoSeletivoId: 'processo-1', produtoId: 'produto-1' };
const DO_ITEM = `${BASE}/api/selecao/processos-seletivos/processo-1/produtos-previstos/produto-1`;
const documento: DocumentoDoResultadoDto = {
  id: 'documento-1',
  calculoId: 'calculo-1',
  situacao: { codigo: SituacaoDoDocumentoDoResultadoCodigo.PRONTO, rotulo: 'Pronto' },
  falha: null,
  pedidoEm: '2027-01-01T00:00:00Z',
  geradoEm: '2027-01-01T00:01:00Z',
  contaPodeAbrirArquivos: true,
  assinantes: [],
  arquivos: [
    {
      id: 'arquivo-1',
      nome: 'resultado.pdf',
      anexo: { codigo: AnexoDoResultadoCodigo.CLASSIFICACAO, rotulo: 'Classificação' },
      formato: { codigo: FormatoDeDocumentoCodigo.PDF, rotulo: 'PDF' },
      parte: 1,
      totalDePartes: 1,
      tamanhoEmBytes: 10,
      colunas: [{ cabecalho: 'Nota final', identificaPessoa: false }],
      assinado: null,
      assinadoConfirmado: { id: 'assinado-1', confirmadoEm: '2027-01-01T00:02:00Z' },
    },
  ],
};

describe('DocumentoDoResultadoApi', () => {
  let api: DocumentoDoResultadoApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(DocumentoDoResultadoApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  async function lido(
    pedido: Parameters<typeof firstValueFrom>[0],
    url: string,
    mime: string,
  ): Promise<void> {
    const resposta = firstValueFrom(pedido);
    const requisicao = controller.expectOne(url);
    expect(requisicao.request.method).toBe('GET');
    expect(requisicao.request.headers.get('Accept')).toBe(buildVendorMimeAccept(mime, 1));
    requisicao.flush({});
    await resposta;
  }

  it('consulta o que impede publicar o item', async () => {
    await lido(
      api.consultarImpedimentos(ITEM),
      `${DO_ITEM}/impedimentos-da-publicacao`,
      'impedimentos-da-publicacao-do-resultado',
    );
  });

  it('consulta um documento e pede o acesso a um arquivo dele', async () => {
    await lido(
      api.consultar(ITEM, 'documento-1'),
      `${DO_ITEM}/documentos-do-resultado/documento-1`,
      'documento-do-resultado',
    );
    await lido(
      api.acessarArquivo(ITEM, 'documento-1', 'arquivo-1'),
      `${DO_ITEM}/documentos-do-resultado/documento-1/arquivos/arquivo-1/acesso`,
      'acesso-documento-a-publicar',
    );
  });

  it('recebe o último envio e o assinado confirmado de cada arquivo', async () => {
    const resposta = firstValueFrom(api.consultar(ITEM, 'documento-1'));
    controller.expectOne(`${DO_ITEM}/documentos-do-resultado/documento-1`).flush(documento);
    expect(await resposta).toMatchObject({ data: documento });
  });

  it('pede a geração sem corpo, com a chave do pedido', async () => {
    const resposta = firstValueFrom(api.pedirGeracao(ITEM, withIdempotencyKey('chave-1')));

    const requisicao = controller.expectOne(`${DO_ITEM}/documentos-do-resultado`);
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.body).toBeNull();
    expect(requisicao.request.headers.get('Idempotency-Key')).toBe('chave-1');
    requisicao.flush({}, { status: 202, statusText: 'Accepted' });
    await resposta;
  });

  it('pede, consulta e abre a lista da chamada abaixo do resultado preliminar dela', async () => {
    const chamada = { processoId: 'p/1', faseId: 'f 1', chamadaId: 'c/1', produtoId: 'produto-1' };
    const daChamada = `${BASE}/api/selecao/processos-seletivos/p%2F1/fases/f%201/chamadas/c%2F1/produtos/produto-1/resultado-preliminar`;

    const resposta = firstValueFrom(api.pedirGeracao(chamada, withIdempotencyKey('chave-1')));
    const pedido = controller.expectOne(`${daChamada}/documentos-do-resultado`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave-1');
    expect(pedido.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('documento-do-resultado', 1),
    );
    pedido.flush({});
    await resposta;

    await lido(
      api.consultar(chamada, 'd/1'),
      `${daChamada}/documentos-do-resultado/d%2F1`,
      'documento-do-resultado',
    );
    await lido(
      api.acessarArquivo(chamada, 'd/1', 'a 1'),
      `${daChamada}/documentos-do-resultado/d%2F1/arquivos/a%201/acesso`,
      'acesso-documento-a-publicar',
    );
  });
});
