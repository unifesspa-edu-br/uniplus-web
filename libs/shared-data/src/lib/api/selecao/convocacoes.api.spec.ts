import { HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';

import {
  type ConsultaDeVinculoDto,
  SituacaoDaConsultaDeVinculoCodigo,
} from './consulta-de-vinculo.contrato';
import { ConvocacoesApi } from './convocacoes.api';
import {
  SituacaoDoPrazoDeEnvioCodigo,
  type AvaliacaoDaConvocacaoRequest,
  type ConvocacaoDaInscricaoDto,
  type IdentificacaoDoFormularioDaConvocacao,
  type RascunhoDaConvocacaoRequest,
  type ReciboDaConvocacaoDto,
} from './convocacoes.contrato';
import {
  type ReciboDoReenvioDto,
  SituacaoDoItemDoPedidoCodigo,
} from './pedidos-de-reenvio.contrato';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const FORMULARIO: IdentificacaoDoFormularioDaConvocacao = {
  processoSeletivoId: '0199e000-0000-7000-8000-0000000000d1',
  convocacaoId: '0199e000-0000-7000-8000-0000000000c1',
  formularioCodigo: 'HABILITACAO',
};
const ROTA = `${BASE}/api/selecao/processos-seletivos/${FORMULARIO.processoSeletivoId}/inscricao/convocacoes`;
const ROTA_DO_FORMULARIO = `${ROTA}/${FORMULARIO.convocacaoId}/formularios/HABILITACAO`;
const ETAG = '"inscricao-1:3:convocacao-1:HABILITACAO"';
const ETAG_NOVO = '"inscricao-1:4:convocacao-1:HABILITACAO"';

const CONVOCACAO: ConvocacaoDaInscricaoDto = {
  id: FORMULARIO.convocacaoId,
  numeroDaChamada: 1,
  faseChave: 'HABILITACAO',
  ofertaCursoId: '0199e000-0000-7000-8000-0000000000f1',
  nomeDoCurso: 'Física, licenciatura, Marabá, noturno',
  modalidadeCodigo: 'LB_EP',
  modalidadeNome: 'Escola pública com baixa renda',
  formularios: [
    {
      codigo: 'HABILITACAO',
      titulo: 'Habilitação',
      inicioDoEnvio: '2027-01-29T15:00:00Z',
      fimDoEnvio: '2027-02-01T21:00:00Z',
      situacaoDoPrazo: { codigo: SituacaoDoPrazoDeEnvioCodigo.ABERTO, rotulo: 'Aberto' },
      situacao: null,
      enviadoEm: null,
      jaEnviado: false,
      aceitaRascunho: true,
      numeroDoUltimoComprovante: null,
      alteracaoNaoEnviada: false,
    },
  ],
};

const RASCUNHO: RascunhoDaConvocacaoRequest = {
  respostas: { PESCADOR_ARTESANAL: 'NAO', TELEFONE: null },
  grupos: {
    COMPOSICAO_FAMILIAR: [{ id: 'membro-1', respostas: { PARENTESCO_MEMBRO_FAMILIA: 'Mãe' } }],
  },
  aceites: [
    {
      formularioCodigo: 'HABILITACAO',
      codigo: 'VERACIDADE',
      versaoId: '0199e000-0000-7000-8000-0000000000a1',
      hashVersao: 'abc123',
    },
  ],
};

describe('ConvocacoesApi', () => {
  let api: ConvocacoesApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(ConvocacoesApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('lista as convocações da inscrição no media type próprio', async () => {
    const promessa = firstValueFrom(api.listar(FORMULARIO.processoSeletivoId));

    const req = controller.expectOne(ROTA);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('convocacoes-da-inscricao', 1),
    );
    req.flush([CONVOCACAO]);
    expect(await promessa).toMatchObject({ ok: true, data: [CONVOCACAO] });
  });

  it('lista os pedidos de reenvio da convocação no media type próprio', async () => {
    const promessa = firstValueFrom(api.listarPedidosDeReenvio(FORMULARIO));

    const req = controller.expectOne(`${ROTA}/${FORMULARIO.convocacaoId}/pedidos-de-reenvio`);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('pedidos-de-reenvio', 1));
    req.flush([]);
    expect(await promessa).toMatchObject({ ok: true, data: [] });
  });

  it('reenvia os itens do pedido com o ETag do formulário e a chave dada, e devolve o recibo', async () => {
    const recibo: ReciboDoReenvioDto = {
      pedidoId: 'pedido/1',
      formularioCodigo: 'HABILITACAO',
      numeroInscricao: '2027000123',
      recebidoEm: '2027-02-03T13:22:10Z',
      itens: [
        {
          itemDoPedidoId: 'item-1',
          situacao: {
            codigo: SituacaoDoItemDoPedidoCodigo.EM_VERIFICACAO,
            rotulo: 'Em verificação',
          },
        },
      ],
    };
    const corpo = {
      itens: [{ itemDoPedidoId: 'item-1' }, { itemDoPedidoId: 'item-2', resposta: 1412.5 }],
    };
    const contexto = new HttpContext().set(IDEMPOTENCY_KEY_TOKEN, 'chave-1');
    const promessa = firstValueFrom(
      api.reenviarItensPedidos({ ...FORMULARIO, pedidoId: 'pedido/1' }, corpo, ETAG, contexto),
    );

    const req = controller.expectOne(
      `${ROTA}/${FORMULARIO.convocacaoId}/pedidos-de-reenvio/pedido%2F1/envio`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('If-Match')).toBe(ETAG);
    expect(req.request.headers.get('Idempotency-Key')).toBe('chave-1');
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('recibo-do-reenvio', 1));
    expect(req.request.body).toEqual(corpo);
    req.flush(recibo, { headers: { ETag: ETAG_NOVO } });
    const resultado = await promessa;
    expect(resultado.headers.get('ETag')).toBe(ETAG_NOVO);
    expect(resultado).toMatchObject({ ok: true, data: recibo });
  });

  it('abre o formulário e entrega o ETag do cabeçalho e o do corpo', async () => {
    const promessa = firstValueFrom(api.obterFormulario(FORMULARIO));

    const req = controller.expectOne(ROTA_DO_FORMULARIO);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('formulario-da-convocacao', 1),
    );
    req.flush({ eTag: ETAG }, { headers: { ETag: ETAG } });
    const resultado = await promessa;
    expect(resultado.headers.get('ETag')).toBe(ETAG);
    expect(resultado).toMatchObject({ ok: true, data: { eTag: ETAG } });
  });

  it('salva o rascunho com o ETag da abertura no If-Match e devolve o ETag novo', async () => {
    const promessa = firstValueFrom(api.salvarRascunho(FORMULARIO, RASCUNHO, ETAG));

    const req = controller.expectOne(ROTA_DO_FORMULARIO);
    expect(req.request.method).toBe('PUT');
    expect(req.request.headers.get('If-Match')).toBe(ETAG);
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('formulario-da-convocacao', 1),
    );
    expect(req.request.body).toEqual(RASCUNHO);
    req.flush({ eTag: ETAG_NOVO }, { headers: { ETag: ETAG_NOVO } });
    const resultado = await promessa;
    expect(resultado.headers.get('ETag')).toBe(ETAG_NOVO);
    expect(resultado).toMatchObject({ ok: true, data: { eTag: ETAG_NOVO } });
  });

  it('envia com o ETag da abertura e a chave dada, e devolve o recibo com o ETag novo', async () => {
    const recibo: ReciboDaConvocacaoDto = {
      convocacaoId: FORMULARIO.convocacaoId,
      formularioCodigo: 'HABILITACAO',
      numeroInscricao: '2027000123',
      numeroDoComprovante: 1,
      instante: '2027-01-30T13:22:10Z',
    };
    const contexto = new HttpContext().set(IDEMPOTENCY_KEY_TOKEN, 'chave-1');
    const promessa = firstValueFrom(api.enviar(FORMULARIO, RASCUNHO, ETAG, contexto));

    const req = controller.expectOne(`${ROTA_DO_FORMULARIO}/envio`);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('If-Match')).toBe(ETAG);
    expect(req.request.headers.get('Idempotency-Key')).toBe('chave-1');
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('recibo-da-convocacao', 1),
    );
    expect(req.request.body).toEqual(RASCUNHO);
    req.flush(recibo, { headers: { ETag: ETAG_NOVO } });
    const resultado = await promessa;
    expect(resultado.headers.get('ETag')).toBe(ETAG_NOVO);
    expect(resultado).toMatchObject({ ok: true, data: recibo });
  });

  it('obtém o comprovante de um envio do formulário pelo número dele', async () => {
    const promessa = firstValueFrom(api.obterComprovante(FORMULARIO, 2));

    const req = controller.expectOne(`${ROTA_DO_FORMULARIO}/comprovantes/2`);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('comprovante-da-convocacao', 1),
    );
    req.flush({ inscricao: { numero: 2 } });
    expect(await promessa).toMatchObject({ ok: true, data: { inscricao: { numero: 2 } } });
  });

  it('desfaz as mudanças de arquivo ainda não enviadas deste formulário', async () => {
    const promessa = firstValueFrom(api.descartarAlteracoesDeArquivos(FORMULARIO));

    const req = controller.expectOne(`${ROTA_DO_FORMULARIO}/correcao-pendente`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(await promessa).toMatchObject({ ok: true });
  });

  it('avalia as respostas da tela por POST, sem If-Match, e recebe os documentos exigidos', async () => {
    const respostas: AvaliacaoDaConvocacaoRequest = {
      respostas: { PESCADOR_ARTESANAL: 'SIM' },
      grupos: null,
    };
    const promessa = firstValueFrom(api.avaliar(FORMULARIO, respostas));

    const req = controller.expectOne(`${ROTA_DO_FORMULARIO}/avaliacoes`);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.has('If-Match')).toBe(false);
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('avaliacao-da-convocacao', 1),
    );
    expect(req.request.body).toEqual(respostas);
    req.flush({ fases: [] });
    expect(await promessa).toMatchObject({ ok: true, data: { fases: [] } });
  });

  describe('os documentos do formulário', () => {
    const contexto = new HttpContext().set(IDEMPOTENCY_KEY_TOKEN, 'chave-1');

    it('inicia o envio com a chave de quem chama e recebe para onde mandar o arquivo', async () => {
      const pedido = {
        exigenciaId: 'exigencia-1',
        ocorrenciaId: 'membro-1',
        apresentacaoId: null,
        tipoDeMidia: 'application/pdf',
        tamanhoBytes: 2048,
      };
      const promessa = firstValueFrom(api.iniciarEnvioDeDocumento(FORMULARIO, pedido, contexto));

      const req = controller.expectOne(`${ROTA_DO_FORMULARIO}/documentos/envios`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(pedido);
      expect(req.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe('chave-1');
      expect(req.request.headers.has('If-Match')).toBe(false);
      req.flush({ arquivoId: 'arquivo-1' }, { status: 201, statusText: 'Created' });
      expect(await promessa).toMatchObject({ ok: true, data: { arquivoId: 'arquivo-1' } });
    });

    it('confirma o envio com o ETag do armazenamento no corpo', async () => {
      const pedido = { etag: '"do-armazenamento"' };
      const promessa = firstValueFrom(
        api.confirmarEnvioDeDocumento(FORMULARIO, 'arquivo/1', pedido, contexto),
      );

      const req = controller.expectOne(
        `${ROTA_DO_FORMULARIO}/documentos/envios/arquivo%2F1/confirmacao`,
      );
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(pedido);
      expect(req.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe('chave-1');
      expect(req.request.headers.has('If-Match')).toBe(false);
      req.flush({ arquivoId: 'arquivo/1' });
      expect(await promessa).toMatchObject({ ok: true, data: { arquivoId: 'arquivo/1' } });
    });

    it('remove o arquivo com a chave de quem chama', async () => {
      const promessa = firstValueFrom(
        api.removerArquivoDeDocumento(FORMULARIO, 'arquivo/1', contexto),
      );

      const req = controller.expectOne(`${ROTA_DO_FORMULARIO}/documentos/arquivos/arquivo%2F1`);
      expect(req.request.method).toBe('DELETE');
      expect(req.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe('chave-1');
      req.flush(null, { status: 204, statusText: 'No Content' });
      expect((await promessa).ok).toBe(true);
    });
  });

  it('verifica o vínculo por POST sem corpo, sem If-Match e sem chave de idempotência', async () => {
    const consulta: ConsultaDeVinculoDto = {
      situacao: { codigo: SituacaoDaConsultaDeVinculoCodigo.COM_VINCULO, rotulo: 'Com vínculo' },
      consultadaEm: '2027-01-29T15:03:10+00:00',
      podeVerificar: false,
    };
    const promessa = firstValueFrom(api.consultarVinculo(FORMULARIO));

    const req = controller.expectOne(`${ROTA}/${FORMULARIO.convocacaoId}/consulta-de-vinculo`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    expect(req.request.headers.has('If-Match')).toBe(false);
    expect(req.request.headers.has('Idempotency-Key')).toBe(false);
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('consulta-de-vinculo', 1));
    req.flush(consulta);
    expect(await promessa).toMatchObject({ ok: true, data: consulta });
  });

  it('codifica no endereço cada identificador recebido', async () => {
    const promessa = firstValueFrom(
      api.obterFormulario({
        processoSeletivoId: 'p/1',
        convocacaoId: 'c 1',
        formularioCodigo: 'A?B',
      }),
    );

    const req = controller.expectOne(
      `${BASE}/api/selecao/processos-seletivos/p%2F1/inscricao/convocacoes/c%201/formularios/A%3FB`,
    );
    req.flush({ eTag: ETAG });
    expect((await promessa).ok).toBe(true);
  });

  it('entrega ao chamador a recusa de versão que a API devolve', async () => {
    const promessa = firstValueFrom(api.salvarRascunho(FORMULARIO, RASCUNHO, ETAG));

    controller.expectOne(ROTA_DO_FORMULARIO).flush(
      {
        title: 'O formulário foi alterado',
        status: 412,
        code: 'uniplus.selecao.inscricao.precondicao_falhou',
      },
      {
        status: 412,
        statusText: 'Precondition Failed',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    expect(await promessa).toMatchObject({
      ok: false,
      status: 412,
      problem: {
        title: 'O formulário foi alterado',
        code: 'uniplus.selecao.inscricao.precondicao_falhou',
      },
    });
  });
});
