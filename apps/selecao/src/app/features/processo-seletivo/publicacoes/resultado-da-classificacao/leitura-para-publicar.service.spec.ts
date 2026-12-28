import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { ExigenciaDoCalculoCodigo, SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { LeituraParaPublicar } from './leitura-para-publicar.service';
import { SEM_DOCUMENTO, comDocumento, documento } from './resultado-da-classificacao.page.testing';

const item = { processoSeletivoId: 'processo-1', produtoId: 'produto-1' };
const base = 'http://localhost:5000/api/selecao/processos-seletivos/processo-1/produtos-previstos';
const impedimentos = `${base}/produto-1/impedimentos-da-publicacao`;
const documentoUrl = `${base}/produto-1/documentos-do-resultado/documento-1`;

describe('Leitura para publicar', () => {
  let leitura: LeituraParaPublicar;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        LeituraParaPublicar,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
      ],
    });
    leitura = TestBed.inject(LeituraParaPublicar);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('informa a leitura e conserva as mensagens na ordem recebida', async () => {
    const pedido = leitura.abrir(item);
    expect(leitura.estado()).toBe('lendo');
    http.expectOne(impedimentos).flush({
      ...SEM_DOCUMENTO,
      impedimentosDaPrimeiraPublicacao: [
        { codigo: 'a', mensagem: 'Primeira' },
        { codigo: 'b', mensagem: 'Segunda' },
      ],
    });
    await pedido;
    expect(leitura.estado()).toBe('sem documento do sistema');
    expect(leitura.impedimentos()).toEqual(['Primeira', 'Segunda']);
    expect(leitura.mostrarOrientacao()).toBe(true);
  });

  it('retira a orientação quando o sistema não gera o documento', async () => {
    const pedido = leitura.abrir(item);
    http.expectOne(impedimentos).flush({
      ...SEM_DOCUMENTO,
      exigencia: {
        codigo: ExigenciaDoCalculoCodigo.SEM_CALCULO_NO_SISTEMA,
        rotulo: 'Sem cálculo',
      },
    });
    await pedido;
    expect(leitura.estado()).toBe('sem documento do sistema');
    expect(leitura.mostrarOrientacao()).toBe(false);
  });

  it('informa falha e mantém a orientação', async () => {
    const pedido = leitura.abrir(item);
    http.expectOne(impedimentos).flush({}, { status: 500, statusText: 'Erro' });
    await pedido;
    expect(leitura.estado()).toBe('falhou');
    expect(leitura.mostrarOrientacao()).toBe(true);
  });

  it('usa o assinado confirmado e não o último envio', async () => {
    const pedido = leitura.abrir(item);
    http.expectOne(impedimentos).flush(comDocumento('PRONTO'));
    await Promise.resolve();
    const dados = documento('PRONTO', 'Pronto');
    http.expectOne(documentoUrl).flush({
      ...dados,
      arquivos: [
        {
          ...dados.arquivos[0],
          assinado: { id: 'novo' },
          assinadoConfirmado: { id: 'confirmado', confirmadoEm: '' },
        },
      ],
    });
    await pedido;
    expect(leitura.estado()).toBe('com documento');
    expect(leitura.documentoId()).toBe('documento-1');
    expect(leitura.assinados()).toEqual([{ arquivoId: 'arquivo-1', assinadoId: 'confirmado' }]);
  });

  it('ignora resposta de outro item e de painel fechado', async () => {
    const anterior = leitura.abrir(item);
    const respostaAnterior = http.expectOne(impedimentos);
    const atual = leitura.abrir({ ...item, produtoId: 'produto-2' });
    const respostaAtual = http.expectOne(`${base}/produto-2/impedimentos-da-publicacao`);
    respostaAnterior.flush(comDocumento('PRONTO'));
    await anterior;
    expect(leitura.estado()).toBe('lendo');
    leitura.fechar();
    respostaAtual.flush(SEM_DOCUMENTO);
    await atual;
    expect(leitura.estado()).toBe('sem documento do sistema');
    expect(leitura.impedimentos()).toEqual([]);
    http.expectNone(documentoUrl);
  });

  it('limpa os dados quando perde acesso', async () => {
    const anterior = leitura.abrir(item);
    http.expectOne(impedimentos).flush(SEM_DOCUMENTO);
    await anterior;
    const atual = leitura.abrir(item);
    http.expectOne(impedimentos).flush({}, { status: 403, statusText: 'Proibido' });
    await atual;
    expect(leitura.estado()).toBe('falhou');
    expect(leitura.impedimentos()).toEqual([]);
    expect(leitura.documentoId()).toBeNull();
    expect(leitura.assinados()).toEqual([]);
  });
});
