import { signal } from '@angular/core';
import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BancaDoProcessoComponent } from './banca-do-processo.component';
import { ROTA_DA_BANCA_DA_FASE, composicao } from './bancas.testing';
import {
  LOCAL_DA_FASE,
  abrirBanca,
  assentar,
  clicar,
  escolher,
  escrever,
  provedoresDaBanca,
  recusar,
  textoDe,
} from './dialogos.testing';
import { IncluirIntegranteDialogComponent } from './incluir-integrante-dialog.component';
import {
  abrirDialogoDeInclusao,
  criarInclusao,
  preencherInclusao,
} from './incluir-integrante-dialog.testing';
import { PESSOA_ESCOLHIVEL, portariasDaAnaliseDeTeste } from './portaria/portaria.testing';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes`;

async function enviarInclusao(
  fixture: ComponentFixture<IncluirIntegranteDialogComponent>,
  http: HttpTestingController,
): Promise<TestRequest> {
  await preencherInclusao(fixture);
  await clicar(fixture, 'Incluir pessoa');
  return http.expectOne(ROTA);
}

function campoDaPessoa(fixture: ComponentFixture<unknown>): HTMLSelectElement {
  const campos = (fixture.nativeElement as HTMLElement).querySelectorAll('select');
  return campos[1] as HTMLSelectElement;
}

function conferirMesmoPedido(primeiro: TestRequest, repetido: TestRequest): void {
  expect(repetido.request.body).toEqual(primeiro.request.body);
  expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
    primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
  );
}

async function repetirInclusao(
  fixture: ComponentFixture<unknown>,
  http: HttpTestingController,
  primeiro: TestRequest,
): Promise<void> {
  await clicar(fixture, 'Repetir envio');
  const repetido = http.expectOne(ROTA);
  conferirMesmoPedido(primeiro, repetido);
  repetido.flush(null, { status: 204, statusText: 'No Content' });
  await assentar(fixture);
}

async function recusarRepeticao(
  fixture: ComponentFixture<unknown>,
  http: HttpTestingController,
  primeiro: TestRequest,
): Promise<void> {
  await clicar(fixture, 'Repetir envio');
  const repetido = http.expectOne(ROTA);
  conferirMesmoPedido(primeiro, repetido);
  recusar(repetido, 422, ['uniplus.selecao.banca.funcao_incompativel']);
  await assentar(fixture);
}

async function concluirComNovaChave(
  fixture: ComponentFixture<unknown>,
  seguinte: TestRequest,
  primeiro: TestRequest,
): Promise<void> {
  expect(seguinte.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
    primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
  );
  seguinte.flush(null, { status: 204, statusText: 'No Content' });
  await assentar(fixture);
}

describe('Inclusão sem resposta', () => {
  it('restaura os dados e repete o corpo e a chave ao fechar e abrir', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    const primeiro = await enviarInclusao(fixture, http);
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(false);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    expect(campoDaPessoa(fixture).matches(':disabled')).toBe(true);
    expect(campoDaPessoa(fixture).value).toBe(PESSOA_ESCOLHIVEL.id);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await repetirInclusao(fixture, http, primeiro);
    http.verify();
  });

  it('conclui ao recriar durante o envio e receber aceitação', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    const pedido = await enviarInclusao(fixture, http);
    fixture.destroy();
    const novo = await criarInclusao();
    const atualizar = vi.fn();
    const notificar = vi.spyOn(TestBed.inject(NotificationService), 'success');
    novo.componentInstance.atualizar.subscribe(atualizar);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(novo);
    expect(novo.componentInstance.aberto()).toBe(false);
    expect(atualizar).toHaveBeenCalledOnce();
    expect(notificar).toHaveBeenCalledOnce();
    http.expectNone(ROTA);
    http.verify();
  });

  it('recupera o envio incerto após recriação durante a resposta', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    const primeiro = await enviarInclusao(fixture, http);
    fixture.destroy();
    const novo = await criarInclusao();
    recusar(primeiro, 503);
    await assentar(novo);
    expect(textoDe(novo)).toContain('Este é o envio anterior');
    await repetirInclusao(novo, http, primeiro);
    http.verify();
  });

  it('isola o pedido entre bancas e o restaura ao retornar', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    const primeiro = await enviarInclusao(fixture, http);
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentRef.setInput('local', { ...LOCAL_DA_FASE, bancaId: 'outra-banca' });
    await assentar(fixture);
    expect(campoDaPessoa(fixture).value).toBe('');
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    await assentar(fixture);
    expect(campoDaPessoa(fixture).matches(':disabled')).toBe(true);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await repetirInclusao(fixture, http, primeiro);
    http.verify();
  });

  it('limpa o formulário e cria outra chave após o sucesso', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    const primeiro = await enviarInclusao(fixture, http);
    recusar(primeiro, 503);
    await assentar(fixture);
    await repetirInclusao(fixture, http, primeiro);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    expect(campoDaPessoa(fixture).value).toBe('');
    const seguinte = await enviarInclusao(fixture, http);
    await concluirComNovaChave(fixture, seguinte, primeiro);
    http.verify();
  });

  it('limpa a escolha ao fechar sem pedido pendente', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    await preencherInclusao(fixture);
    fixture.componentInstance.aberto.set(false);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    expect(campoDaPessoa(fixture).value).toBe('');
    http.verify();
  });

  it('libera o pedido após recusa definitiva', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    const primeiro = await enviarInclusao(fixture, http);
    recusar(primeiro, 503);
    await assentar(fixture);
    await recusarRepeticao(fixture, http, primeiro);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    expect(campoDaPessoa(fixture).matches(':disabled')).toBe(false);
    await clicar(fixture, 'Incluir pessoa');
    const seguinte = http.expectOne(ROTA);
    await concluirComNovaChave(fixture, seguinte, primeiro);
    http.verify();
  });

  it('não conclui no componente destruído quando a resposta chega', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    const componente = fixture.componentInstance;
    const atualizar = vi.fn();
    const notificar = vi.spyOn(TestBed.inject(NotificationService), 'success');
    componente.atualizar.subscribe(atualizar);
    const pedido = await enviarInclusao(fixture, http);
    fixture.destroy();
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await Promise.resolve();
    await Promise.resolve();
    expect(atualizar).not.toHaveBeenCalled();
    expect(notificar).not.toHaveBeenCalled();
    expect(componente.aberto()).toBe(true);
    http.verify();
  });
});

describe('Inclusão durante a releitura da banca', () => {
  let fixture: ComponentFixture<BancaDoProcessoComponent>;
  let http: HttpTestingController;
  const permissoes = signal<readonly string[]>([]);
  const dados = composicao([]);

  beforeEach(() => {
    permissoes.set([PERMISSAO.selecao.bancasConsultar, PERMISSAO.selecao.bancasDesignar]);
    TestBed.configureTestingModule({
      providers: provedoresDaBanca(() => permissoes(), [portariasDaAnaliseDeTeste]),
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  async function iniciar(): Promise<void> {
    fixture = await abrirBanca(http, dados);
    await clicar(fixture, 'Incluir integrante');
    await escolher(fixture, 'Pessoa', PESSOA_ESCOLHIVEL.id);
    await escolher(fixture, 'Titularidade', 'TITULAR');
    await escolher(fixture, 'Função na banca', 'PRESIDENCIA');
    await escrever(fixture, 'Início da vigência', '2027-01-10T08:00');
    await clicar(fixture, 'Incluir pessoa');
  }

  it.each([200, 500, 404, 403])('preserva o envio após releitura %s', async (status) => {
    await iniciar();
    const primeiro = http.expectOne(ROTA);
    recusar(primeiro, 503);
    await assentar(fixture);
    const leitura = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    if (status === 200) leitura.flush(dados);
    else recusar(leitura, status);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await repetirInclusao(fixture, http, primeiro);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
    await assentar(fixture);
  });

  it('recupera o envio quando a permissão retorna', async () => {
    await iniciar();
    const primeiro = http.expectOne(ROTA);
    recusar(primeiro, 503);
    await assentar(fixture);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
    await assentar(fixture);
    permissoes.set([PERMISSAO.selecao.bancasConsultar]);
    await assentar(fixture);
    permissoes.set([PERMISSAO.selecao.bancasConsultar, PERMISSAO.selecao.bancasDesignar]);
    await assentar(fixture);
    await clicar(fixture, 'Incluir integrante');
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await repetirInclusao(fixture, http, primeiro);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
    await assentar(fixture);
  });
});
