import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import type { ConfirmacaoDoEmailDto } from './confirmacao-do-email.contrato';
import { ConvocacoesApi } from './convocacoes.api';
import { SELECAO_BASE_PATH } from './tokens';

const FORMULARIO = { processoSeletivoId: 'p/1', convocacaoId: 'c 1', formularioCodigo: 'A?B' };
const ROTA =
  'http://localhost:5000/api/selecao/processos-seletivos/p%2F1/inscricao/convocacoes/' +
  'c%201/formularios/A%3FB/confirmacao-do-email';
const CONFIRMACAO: ConfirmacaoDoEmailDto = {
  dadoCodigo: 'EMAIL_GOOGLE_BANCA',
  pedidoDeConfirmacao: { codigo: 'OPCIONAL', rotulo: 'Confirmação opcional' },
  situacao: { codigo: 'NAO_INFORMADO', rotulo: 'Não informado' },
  ultimoPedido: null,
  enderecoSugerido: null,
  novoCodigoAPartirDe: null,
  segundosParaNovoCodigo: 0,
  alteravelAte: '2027-01-31T21:00:00Z',
};

describe('Confirmação do e-mail da convocação', () => {
  let api: ConvocacoesApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
      ],
    });
    api = TestBed.inject(ConvocacoesApi);
    controller = TestBed.inject(HttpTestingController);
  });
  afterEach(() => controller.verify());

  it('pede o código com o endereço no corpo e recebe a confirmação', async () => {
    const promessa = firstValueFrom(
      api.pedirCodigoDeConfirmacaoDoEmail(FORMULARIO, 'teste@gmail.com'),
    );
    const pedido = controller.expectOne(`${ROTA}/codigo`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual({ endereco: 'teste@gmail.com' });
    expect(pedido.request.headers.has('Idempotency-Key')).toBe(false);
    expect(pedido.request.headers.has('If-Match')).toBe(false);
    pedido.flush(CONFIRMACAO);
    expect(await promessa).toMatchObject({ ok: true, data: CONFIRMACAO });
  });

  it('confirma com o código no corpo e recebe a confirmação', async () => {
    const promessa = firstValueFrom(api.confirmarEmail(FORMULARIO, '12345678'));
    const pedido = controller.expectOne(ROTA);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual({ codigo: '12345678' });
    expect(pedido.request.headers.has('Idempotency-Key')).toBe(false);
    expect(pedido.request.headers.has('If-Match')).toBe(false);
    pedido.flush(CONFIRMACAO);
    expect(await promessa).toMatchObject({ ok: true, data: CONFIRMACAO });
  });

  it('entrega o prazo de espera e a recusa do pedido de código', async () => {
    const promessa = firstValueFrom(
      api.pedirCodigoDeConfirmacaoDoEmail(FORMULARIO, 'teste@gmail.com'),
    );
    controller.expectOne(`${ROTA}/codigo`).flush(
      {
        title: 'Aguarde',
        status: 429,
        code: 'uniplus.selecao.confirmacao_do_email.aguarde_para_novo_codigo',
      },
      {
        status: 429,
        statusText: 'Too Many Requests',
        headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '120' },
      },
    );
    const resultado = await promessa;
    expect(resultado.headers.get('Retry-After')).toBe('120');
    expect(resultado).toMatchObject({
      ok: false,
      status: 429,
      problem: { code: 'uniplus.selecao.confirmacao_do_email.aguarde_para_novo_codigo' },
    });
  });

  it('entrega a recusa de confirmação com os detalhes da API', async () => {
    const promessa = firstValueFrom(api.confirmarEmail(FORMULARIO, '12345678'));
    controller.expectOne(ROTA).flush(
      {
        title: 'Código incorreto',
        status: 422,
        code: 'uniplus.selecao.confirmacao_do_email.codigo_incorreto',
      },
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    expect(await promessa).toMatchObject({
      ok: false,
      status: 422,
      problem: { code: 'uniplus.selecao.confirmacao_do_email.codigo_incorreto' },
    });
  });
});
