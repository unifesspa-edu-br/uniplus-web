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
  CONTA_ENCONTRADA,
  CPF_FICTICIO,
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
  ROTA_DA_CONSULTA,
  abrirDialogoDeInclusao,
  campoDoCpf,
  preencherInclusao,
  pedirConsulta,
} from './incluir-integrante-dialog.testing';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes`;

async function enviarInclusao(
  fixture: ComponentFixture<IncluirIntegranteDialogComponent>,
  http: HttpTestingController,
): Promise<TestRequest> {
  await preencherInclusao(fixture, http);
  await clicar(fixture, 'Incluir pessoa');
  return http.expectOne(ROTA);
}

async function tentarConsultarComCpfVazio(
  fixture: ComponentFixture<IncluirIntegranteDialogComponent>,
): Promise<void> {
  const cpf = campoDoCpf(fixture);
  cpf.value = '';
  cpf.dispatchEvent(new Event('input', { bubbles: true }));
  cpf.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await assentar(fixture);
}

async function recriarInclusao(): Promise<ComponentFixture<IncluirIntegranteDialogComponent>> {
  const novo = TestBed.createComponent(IncluirIntegranteDialogComponent);
  novo.componentRef.setInput('local', LOCAL_DA_FASE);
  novo.componentInstance.aberto.set(true);
  await assentar(novo);
  return novo;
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
  it.each([
    { descricao: 'original', cpf: CPF_FICTICIO },
    { descricao: 'outro', cpf: '11144477735' },
  ])('bloqueia consulta do CPF $descricao durante incerteza', async ({ cpf }) => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    const primeiro = await enviarInclusao(fixture, http);
    recusar(primeiro, 503);
    await assentar(fixture);
    const campo = campoDoCpf(fixture);
    expect(campo.matches(':disabled')).toBe(true);
    campo.value = cpf;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    (fixture.componentInstance as unknown as { consultar(): void }).consultar();
    await assentar(fixture);
    http.expectNone(ROTA_DA_CONSULTA);
    await repetirInclusao(fixture, http, primeiro);
    http.verify();
  });

  it('restaura os dados e repete o corpo e a chave ao fechar e abrir', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    const primeiro = await enviarInclusao(fixture, http);
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(false);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    expect(campoDoCpf(fixture).matches(':disabled')).toBe(true);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await tentarConsultarComCpfVazio(fixture);
    http.expectNone(ROTA_DA_CONSULTA);
    await repetirInclusao(fixture, http, primeiro);
    http.verify();
  });

  it('conclui ao recriar durante o envio e receber aceitação', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    const pedido = await enviarInclusao(fixture, http);
    fixture.destroy();
    const novo = await recriarInclusao();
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
    const novo = await recriarInclusao();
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
    expect(campoDoCpf(fixture).value).toBe('');
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    await assentar(fixture);
    expect(campoDoCpf(fixture).matches(':disabled')).toBe(true);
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
    expect(campoDoCpf(fixture).value).toBe('');
    const seguinte = await enviarInclusao(fixture, http);
    await concluirComNovaChave(fixture, seguinte, primeiro);
    http.verify();
  });

  it('após a destruição, a consulta respondida só pede o aceite do termo', async () => {
    const { fixture, http, pedirAceite } = await abrirDialogoDeInclusao();
    await pedirConsulta(fixture);
    const consulta = http.expectOne(ROTA_DA_CONSULTA);
    fixture.destroy();
    recusar(consulta, 403, ['uniplus.auth.aceite_do_termo_de_confidencialidade_pendente']);
    await Promise.resolve();
    await Promise.resolve();
    expect(pedirAceite).toHaveBeenCalledOnce();
    http.verify();
  });

  it('limpa o CPF ao fechar sem pedido pendente', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    await preencherInclusao(fixture, http);
    fixture.componentInstance.aberto.set(false);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    expect(campoDoCpf(fixture).value).toBe('');
    http.verify();
  });

  it('libera o pedido após recusa definitiva', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    const primeiro = await enviarInclusao(fixture, http);
    recusar(primeiro, 503);
    await assentar(fixture);
    await recusarRepeticao(fixture, http, primeiro);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    expect(campoDoCpf(fixture).matches(':disabled')).toBe(false);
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
    TestBed.configureTestingModule({ providers: provedoresDaBanca(() => permissoes()) });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  async function iniciar(): Promise<void> {
    fixture = await abrirBanca(http, dados);
    await clicar(fixture, 'Incluir integrante');
    await escrever(fixture, 'CPF da pessoa', CPF_FICTICIO);
    await clicar(fixture, 'Consultar conta');
    http.expectOne(ROTA_DA_CONSULTA).flush(CONTA_ENCONTRADA);
    await assentar(fixture);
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
