import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AceitesPendentes, AuthService } from '@uniplus/shared-auth/bootstrap';
import { authErrorInterceptor } from '@uniplus/shared-auth/interceptors';
import {
  apiResultInterceptor,
  MENSAGEM_SEM_RESPOSTA,
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
} from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import { ImportacaoDeDocumentoComponent } from './importacao-de-documento.component';
import { escolher } from './importacao-de-documento.testing';

const endereco = 'http://localhost/api/selecao/rascunhos-de-processos-seletivos';
const texto = '{"numero":9007199254740993,"valor":1.50,"valor":2}';
const headers = new HttpHeaders({ 'Content-Type': 'application/problem+json' });
type Fixture = ReturnType<typeof montar>['fixture'];

function montar() {
  const solicitar = vi.fn();
  const success = vi.fn();
  configurarTeste(solicitar, success);
  const fixture = TestBed.createComponent(ImportacaoDeDocumentoComponent);
  const http = TestBed.inject(HttpTestingController);
  const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(false);
  fixture.detectChanges();
  return { fixture, http, solicitar, navegar, success };
}

function configurarTeste(solicitar: ReturnType<typeof vi.fn>, success: ReturnType<typeof vi.fn>) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([authErrorInterceptor, apiResultInterceptor])),
      { provide: AuthService, useValue: {} },
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: SELECAO_BASE_PATH, useValue: 'http://localhost' },
      { provide: AceitesPendentes, useValue: { solicitar } },
      { provide: NotificationService, useValue: { success } },
    ],
  });
}

async function esperarPedido(http: HttpTestingController): Promise<TestRequest> {
  return vi.waitFor(() => http.expectOne(endereco));
}

async function esperarTexto(fixture: Fixture, textoEsperado: string) {
  await vi.waitFor(() => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(textoEsperado);
  });
}

async function esperarFimDoEnvio(fixture: Fixture) {
  await vi.waitFor(() => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Enviando o documento');
  });
}

function responderComProblema(
  pedido: TestRequest,
  status: number,
  code: string,
  errors: object[] = [],
) {
  expect(pedido.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  pedido.flush(
    { type: `https://exemplo.test/${code}`, title: 'Recusado', status, code, traceId: '', errors },
    { status, statusText: 'Recusado', headers },
  );
}

function responderComRascunhoCriado(pedido: TestRequest, diagnosticos: object[] = []) {
  pedido.flush({ id: 'exemplo', revisao: 1, diagnosticos }, { status: 201, statusText: 'Criado' });
}

function clicarEmTentarNovamente(fixture: Fixture) {
  const botoes = Array.from(
    fixture.nativeElement.querySelectorAll('button'),
  ) as HTMLButtonElement[];
  const botao = botoes.find((item) => item.textContent?.includes('Tentar de novo'));
  expect(botao).toBeDefined();
  botao?.click();
}

function causasDaTela(fixture: Fixture) {
  const itens = Array.from(fixture.nativeElement.querySelectorAll('li')) as HTMLElement[];
  return itens.map((item) => [
    item.querySelector('p')?.textContent?.trim(),
    item.querySelector('code')?.textContent?.trim(),
    item.querySelector('a')?.getAttribute('href'),
  ]);
}

function criarCausas() {
  return ['um', 'dois', 'tres'].map((code) => ({
    field: '/' + code,
    code,
    message: 'Erro ' + code,
  }));
}

async function verificarAcessibilidade(fixture: Fixture) {
  expect(
    (await axe.run(fixture.nativeElement, { rules: { region: { enabled: false } } })).violations,
  ).toEqual([]);
}

describe('importação de documento', () => {
  it.each([
    ['externo.erro', MENSAGEM_SEM_RESPOSTA],
    ['uniplus.selecao.erro', 'Recusado'],
  ])('escolhe o texto da importação: %s', async (code, esperado) => {
    const { fixture, http } = montar();
    escolher(fixture, texto);
    responderComProblema(await esperarPedido(http), 503, code);
    await esperarTexto(fixture, esperado);
  });

  it.each([422, 503])('anuncia a recusa %i em uma única região', async (status) => {
    const { fixture, http } = montar();
    escolher(fixture, texto);
    responderComProblema(await esperarPedido(http), status, 'uniplus.selecao.erro');
    await esperarTexto(fixture, 'Recusado');
    const raiz = fixture.nativeElement as HTMLElement;
    const alertas = raiz.querySelectorAll('[role="alert"]');
    expect(alertas).toHaveLength(1);
    const alerta = alertas[0];
    expect(alerta.closest('ui-alert')?.getAttribute('variant')).toBe('danger');
    expect(alerta.textContent).toContain(
      status === 422
        ? 'O documento não foi importado.'
        : 'Não foi possível saber se o processo foi importado',
    );
    expect(alerta.textContent).toContain('Recusado');
    expect(alerta.textContent).toContain('uniplus.selecao.erro');
    expect(alerta.querySelector('h2, button')).toBeNull();
    expect(alerta.querySelectorAll('p p')).toHaveLength(0);
    expect(alerta.querySelectorAll('p ul')).toHaveLength(0);
    expect(raiz.querySelector('h2')).not.toBeNull();
    if (status === 503)
      expect(raiz.querySelector('ui-alert button')?.textContent).toContain('Tentar de novo');
  });

  it('envia a string exata com os cabeçalhos JSON e chave', async () => {
    const { fixture, http } = montar();
    escolher(fixture, texto);
    const pedido = await esperarPedido(http);
    expect(pedido.request.body).toBe(texto);
    expect(pedido.request.headers.get('Content-Type')).toBe('application/json');
    expect(pedido.request.headers.get('Accept')).toBe('application/json');
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    responderComRascunhoCriado(pedido);
  });

  it('não envia arquivo inválido', async () => {
    const { fixture, http } = montar();
    escolher(fixture, '{');
    await esperarTexto(fixture, 'JSON válido');
    http.expectNone(endereco);
  });

  it.each([
    ['rede', (pedido: TestRequest) => pedido.error(new ProgressEvent('error'))],
    ['503', (pedido: TestRequest) => responderComProblema(pedido, 503, 'erro')],
    [
      'processing_conflict',
      (pedido: TestRequest) =>
        responderComProblema(pedido, 409, 'uniplus.idempotency.processing_conflict'),
    ],
  ])('mantém corpo e chave após %s', async (_falha, responder) => {
    const { fixture, http } = montar();
    escolher(fixture, texto);
    const pedido = await esperarPedido(http);
    const chave = pedido.request.headers.get('Idempotency-Key');
    responder(pedido);
    await esperarTexto(fixture, 'Tentar de novo');
    clicarEmTentarNovamente(fixture);
    const repeticao = await esperarPedido(http);
    expect(repeticao.request.body).toBe(texto);
    expect(repeticao.request.headers.get('Idempotency-Key')).toBe(chave);
    responderComRascunhoCriado(repeticao);
  });

  it('mostra a falha junto da mensagem de envio incerto', async () => {
    const { fixture, http } = montar();
    escolher(fixture, texto);
    responderComProblema(await esperarPedido(http), 503, 'uniplus.selecao.indisponivel');
    await esperarTexto(fixture, 'Não foi possível saber se o processo foi importado');
    expect(fixture.nativeElement.textContent).toContain('Tentar de novo');
    expect(fixture.nativeElement.textContent).toContain('Recusado');
    expect(fixture.nativeElement.textContent).toContain('uniplus.selecao.indisponivel');
  });

  it('solicita aceite pendente e mostra a recusa sem navegar', async () => {
    const { fixture, http, solicitar, navegar, success } = montar();
    escolher(fixture, texto);
    const codigo = 'uniplus.auth.aceite_do_termo_de_confidencialidade_pendente';
    responderComProblema(await esperarPedido(http), 403, codigo);
    await esperarFimDoEnvio(fixture);
    expect(solicitar).toHaveBeenCalledOnce();
    expect(navegar).not.toHaveBeenCalled();
    expect(success).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Recusado');
    expect(fixture.nativeElement.textContent).toContain(codigo);
  });

  it('mostra a recusa de unidade sem solicitar aceite', async () => {
    const { fixture, http, solicitar } = montar();
    escolher(fixture, texto);
    responderComProblema(
      await esperarPedido(http),
      403,
      'uniplus.selecao.rascunho_de_processo_seletivo.unidade_fora_da_permissao',
    );
    await esperarFimDoEnvio(fixture);
    expect(solicitar).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Você não configura processos na unidade');
  });

  it('leva todos os diagnósticos à navegação', async () => {
    const { fixture, http, navegar, success } = montar();
    escolher(fixture, texto);
    const diagnosticos = [
      { field: '/primeiro', code: 'UM', message: 'Primeiro' },
      { field: '/segundo', code: 'DOIS', message: 'Segundo' },
    ];
    responderComRascunhoCriado(await esperarPedido(http), diagnosticos);
    await vi.waitFor(() => expect(navegar).toHaveBeenCalledOnce());
    expect(success).toHaveBeenCalledExactlyOnceWith('Processo importado.');
    expect(navegar).toHaveBeenCalledWith(['/processo-seletivo/rascunhos', 'exemplo'], {
      state: { importacao: { rascunhoId: 'exemplo', diagnosticos } },
    });
  });

  it('não navega quando o componente é destruído durante o envio', async () => {
    const { fixture, http, navegar } = montar();
    escolher(fixture, texto);
    const pedido = await esperarPedido(http);
    fixture.destroy();
    responderComRascunhoCriado(pedido);
    await fixture.whenStable();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('apresenta as três causas na ordem com seus códigos e páginas', async () => {
    const { fixture, http } = montar();
    escolher(fixture, texto);
    const errors = criarCausas();
    responderComProblema(await esperarPedido(http), 422, 'uniplus.selecao.recusado', errors);
    await esperarTexto(fixture, 'Erro tres');
    expect(causasDaTela(fixture)).toEqual([
      ['Ponto do documento: /um', 'um', 'https://exemplo.test/um'],
      ['Ponto do documento: /dois', 'dois', 'https://exemplo.test/dois'],
      ['Ponto do documento: /tres', 'tres', 'https://exemplo.test/tres'],
    ]);
    expect(fixture.nativeElement.querySelectorAll('p p')).toHaveLength(0);
    expect(fixture.nativeElement.querySelectorAll('p ul')).toHaveLength(0);
    await verificarAcessibilidade(fixture);
  });

  it('apresenta o código e a página da recusa de arquivo grande', async () => {
    const { fixture, http } = montar();
    escolher(fixture, texto);
    responderComProblema(await esperarPedido(http), 413, 'uniplus.selecao.arquivo_grande');
    await esperarTexto(fixture, 'uniplus.selecao.arquivo_grande');
    expect(fixture.nativeElement.querySelector('a')?.getAttribute('href')).toBe(
      'https://exemplo.test/uniplus.selecao.arquivo_grande',
    );
  });

  it('ignora outra escolha enquanto o envio está em andamento', async () => {
    const { fixture, http } = montar();
    escolher(fixture, texto);
    const pedido = await esperarPedido(http);
    escolher(fixture, '{"outro":true}');
    http.expectNone(endereco);
    responderComRascunhoCriado(pedido);
  });

  it('envia documento válido depois de arquivo incompleto e recusa da API', async () => {
    const { fixture, http } = montar();
    escolher(fixture, '{');
    await esperarTexto(fixture, 'JSON válido');
    escolher(fixture, '{"propriedadeDesconhecida":true}');
    responderComProblema(await esperarPedido(http), 422, 'uniplus.selecao.forma_invalida');
    await esperarTexto(fixture, 'O documento não foi importado.');
    escolher(fixture, texto);
    const pedido = await esperarPedido(http);
    expect(pedido.request.body).toBe(texto);
    responderComRascunhoCriado(pedido);
  });

  it('troca a chave após recusa 422', async () => {
    const { fixture, http } = montar();
    escolher(fixture, texto);
    const pedido = await esperarPedido(http);
    const chave = pedido.request.headers.get('Idempotency-Key');
    responderComProblema(pedido, 422, 'recusa');
    await esperarTexto(fixture, 'O documento não foi importado.');
    escolher(fixture, texto);
    const repeticao = await esperarPedido(http);
    expect(repeticao.request.headers.get('Idempotency-Key')).not.toBe(chave);
    responderComRascunhoCriado(repeticao);
  });

  it('não aceita outro arquivo com o envio incerto', async () => {
    const { fixture, http } = montar();
    escolher(fixture, texto);
    const pedido = await esperarPedido(http);
    pedido.error(new ProgressEvent('error'));
    await esperarTexto(fixture, 'Tentar de novo');
    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.disabled).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('recarregue a página e confira antes');
    escolher(fixture, '{"outro":true}');
    http.expectNone(endereco);
  });

  it('ignora duplo clique em Tentar de novo', async () => {
    const { fixture, http } = montar();
    escolher(fixture, texto);
    (await esperarPedido(http)).error(new ProgressEvent('error'));
    await esperarTexto(fixture, 'Tentar de novo');
    clicarEmTentarNovamente(fixture);
    clicarEmTentarNovamente(fixture);
    const repeticao = await esperarPedido(http);
    http.expectNone(endereco);
    responderComRascunhoCriado(repeticao);
  });
});
