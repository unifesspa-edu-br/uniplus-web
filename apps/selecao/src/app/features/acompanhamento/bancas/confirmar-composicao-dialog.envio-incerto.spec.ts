import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmarComposicaoDialogComponent } from './confirmar-composicao-dialog.component';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { EstadoDaDesignacaoNaBancaCodigo } from '@uniplus/shared-data/selecao';
import { BancaDoProcessoComponent } from './banca-do-processo.component';
import { ROTA_DA_BANCA_DA_FASE, composicao, designacao } from './bancas.testing';
import {
  LOCAL_DA_FASE,
  abrirBanca,
  provedoresDaBanca,
  assentar,
  clicar,
  escrever,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from './dialogos.testing';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes/confirmacao`;

describe('Confirmação sem resposta', () => {
  let fixture: ComponentFixture<ConfirmarComposicaoDialogComponent>;
  let http: HttpTestingController;

  async function criar(): Promise<void> {
    fixture = TestBed.createComponent(ConfirmarComposicaoDialogComponent);
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    fixture.componentRef.setInput('emMontagem', 2);
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    await assentar(fixture);
  }

  afterEach(() => http.verify());

  it('recupera a portaria e repete o mesmo pedido e chave após recriação', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    const primeiro = http.expectOne(ROTA);
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.destroy();
    await criar();
    fixture.componentRef.setInput('emMontagem', 1);
    await assentar(fixture);
    const campo = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(campo.value).toBe('Portaria 12/2027');
    expect(campo.matches(':disabled')).toBe(true);
    expect(textoDe(fixture)).toContain('As 2 pessoas em montagem');
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('preserva a portaria ao fechar e abrir, e libera após sucesso', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    const primeiro = http.expectOne(ROTA);
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(false);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    const seguinte = http.expectOne(ROTA);
    expect(seguinte.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    seguinte.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('libera o pedido após recusa definitiva', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    const primeiro = http.expectOne(ROTA);
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    recusar(primeiro, 503);
    await assentar(fixture);
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    recusar(repetido, 422, ['uniplus.selecao.banca.portaria_invalida']);
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    const seguinte = http.expectOne(ROTA);
    expect(seguinte.request.body).toEqual({ numeroDaPortaria: 'Portaria 12/2027' });
    expect(seguinte.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    seguinte.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('não emite atualização após destruir o diálogo durante o envio', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    let atualizacoes = 0;
    const componente = fixture.componentInstance;
    const notificar = vi.spyOn(TestBed.inject(NotificationService), 'success');
    componente.atualizar.subscribe(() => atualizacoes++);
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    const pedido = http.expectOne(ROTA);
    fixture.destroy();
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await Promise.resolve();
    await Promise.resolve();
    expect(atualizacoes).toBe(0);
    expect(notificar).not.toHaveBeenCalled();
    expect(componente.aberto()).toBe(true);
  });

  it('conclui no diálogo recriado quando a resposta aceita chega', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    const notificar = vi.spyOn(TestBed.inject(NotificationService), 'success');
    await criar();
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    const primeiro = http.expectOne(ROTA);
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    fixture.destroy();
    await criar();
    const atualizar = vi.fn();
    fixture.componentInstance.atualizar.subscribe(atualizar);
    primeiro.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    expect(atualizar).toHaveBeenCalledOnce();
    expect(notificar).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.aberto()).toBe(false);
    http.expectNone(ROTA);
  });

  it('repete o mesmo pedido após recriação durante envio de resposta incerta', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    const primeiro = http.expectOne(ROTA);
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    fixture.destroy();
    await criar();
    recusar(primeiro, 503);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('limpa e restaura o pedido ao trocar de banca com o diálogo aberto', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    const primeiro = http.expectOne(ROTA);
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentRef.setInput('local', { ...LOCAL_DA_FASE, bancaId: 'outra-banca' });
    await assentar(fixture);
    const campo = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(campo.value).toBe('');
    expect(campo.matches(':disabled')).toBe(false);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    await assentar(fixture);
    expect(campo.value).toBe('Portaria 12/2027');
    expect(campo.matches(':disabled')).toBe(true);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
  });

  it('ignora resposta aceita da banca anterior após trocar de local', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    const atualizar = vi.fn();
    const notificar = vi.spyOn(TestBed.inject(NotificationService), 'success');
    fixture.componentInstance.atualizar.subscribe(atualizar);
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    const pedido = http.expectOne(ROTA);
    fixture.componentRef.setInput('local', { ...LOCAL_DA_FASE, bancaId: 'outra-banca' });
    await assentar(fixture);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    expect(atualizar).not.toHaveBeenCalled();
    expect(notificar).not.toHaveBeenCalled();
    expect(fixture.componentInstance.aberto()).toBe(true);
  });

  it('mantém separado o envio de cada banca', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    const primeiro = http.expectOne(ROTA);
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(false);
    fixture.componentRef.setInput('local', { ...LOCAL_DA_FASE, bancaId: 'outra-banca' });
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    fixture.componentInstance.aberto.set(false);
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });
});

describe('Confirmação durante a releitura da banca', () => {
  let fixture: ComponentFixture<BancaDoProcessoComponent>;
  let http: HttpTestingController;
  const permissoes = signal<readonly string[]>([]);
  const dados = composicao([
    designacao({
      designacaoId: 'a',
      estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM, rotulo: 'Em montagem' },
      portaria: null,
    }),
  ]);

  beforeEach(() => {
    permissoes.set([PERMISSAO.selecao.bancasConsultar, PERMISSAO.selecao.bancasDesignar]);
    TestBed.configureTestingModule({ providers: provedoresDaBanca(() => permissoes()) });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  async function iniciar(): Promise<void> {
    fixture = await abrirBanca(http, dados);
    await clicar(fixture, 'Confirmar composição');
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    const dialogo = fixture.nativeElement.querySelector(
      'sel-confirmar-composicao-dialog',
    ) as HTMLElement;
    Array.from(dialogo.querySelectorAll('button'))
      .find((botao) => botao.textContent?.includes('Confirmar composição'))
      ?.click();
    await assentar(fixture);
  }

  it.each([200, 500, 404, 403])(
    'preserva o envio após releitura com resultado %s',
    async (status) => {
      await iniciar();
      const primeiro = http.expectOne(ROTA);
      expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
      recusar(primeiro, 503);
      await assentar(fixture);
      const leitura = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`);
      expect(textoDe(fixture)).toContain('Este é o envio anterior');
      if (status === 200) leitura.flush(dados);
      else recusar(leitura, status);
      await assentar(fixture);
      expect(textoDe(fixture)).toContain('Este é o envio anterior');
      await clicar(fixture, 'Repetir envio');
      const repetido = http.expectOne(ROTA);
      expect(repetido.request.body).toEqual(primeiro.request.body);
      expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
        primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
      );
      repetido.flush(null, { status: 204, statusText: 'No Content' });
      await assentar(fixture);
      http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
      await assentar(fixture);
    },
  );

  it('conserva a quantidade original após releitura da composição', async () => {
    await iniciar();
    const primeiro = http.expectOne(ROTA);
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    recusar(primeiro, 503);
    await assentar(fixture);
    const outraComposicao = composicao([
      ...dados.designacoes,
      designacao({
        designacaoId: 'b',
        estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM, rotulo: 'Em montagem' },
        portaria: null,
      }),
    ]);
    http.expectOne(ROTA_DA_BANCA_DA_FASE + '/composicao').flush(outraComposicao);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('A pessoa em montagem passa a valer');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    http.expectOne(ROTA_DA_BANCA_DA_FASE + '/composicao').flush(outraComposicao);
    await assentar(fixture);
  });

  it('recupera o envio quando a permissão de designar retorna', async () => {
    await iniciar();
    const primeiro = http.expectOne(ROTA);
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    recusar(primeiro, 503);
    await assentar(fixture);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
    await assentar(fixture);
    permissoes.set([PERMISSAO.selecao.bancasConsultar]);
    await assentar(fixture);
    expect(fixture.nativeElement.querySelector('sel-confirmar-composicao-dialog')).toBeNull();
    permissoes.set([PERMISSAO.selecao.bancasConsultar, PERMISSAO.selecao.bancasDesignar]);
    await assentar(fixture);
    await clicar(fixture, 'Confirmar composição');
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
    await assentar(fixture);
  });
});
