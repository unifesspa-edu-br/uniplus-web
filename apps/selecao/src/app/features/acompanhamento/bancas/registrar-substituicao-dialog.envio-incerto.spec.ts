import { HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { BancaDoProcessoComponent } from './banca-do-processo.component';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { afterEach, describe, expect, it } from 'vitest';
import { PRESIDENCIA, ROTA_DA_BANCA_DA_FASE, VICE, composicao, designacao } from './bancas.testing';
import {
  LOCAL_DA_FASE,
  abrirBanca,
  assentar,
  clicar,
  escolher,
  escrever,
  provedoresDaBanca,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from './dialogos.testing';
import { RegistrarSubstituicaoDialogComponent } from './registrar-substituicao-dialog.component';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/substituicoes`;
const COMPOSICAO = composicao([
  designacao({ designacaoId: 'a', nome: 'Betina Teste', ...PRESIDENCIA }),
  designacao({ designacaoId: 'b', nome: 'Caio Teste', ...VICE }),
]);

describe('Substituição sem resposta', () => {
  let fixture: ComponentFixture<RegistrarSubstituicaoDialogComponent>;
  let http: HttpTestingController;

  async function criar(): Promise<void> {
    fixture = TestBed.createComponent(RegistrarSubstituicaoDialogComponent);
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    fixture.componentRef.setInput('analiseId', 'a1');
    fixture.componentRef.setInput('composicao', COMPOSICAO);
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    await assentar(fixture);
  }

  async function preencher(): Promise<void> {
    await escolher(fixture, 'Quem será substituído', 'a');
    await escolher(fixture, 'Quem substitui', 'b');
    await escrever(fixture, 'Início da substituição', '2027-03-01T08:00');
    await escrever(fixture, 'Fim da substituição', '2027-03-15T18:00');
    await escrever(fixture, 'Motivo', 'Licença');
  }

  afterEach(() => http.verify());

  it('recupera o pedido e as opções após recriação e mudança da composição', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await preencher();
    await clicar(fixture, 'Registrar substituição');
    const primeiro = http.expectOne(ROTA);
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.destroy();
    await criar();
    fixture.componentRef.setInput('composicao', composicao([]));
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Betina Teste');
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    expect(repetido.request.body).toEqual(primeiro.request.body);
    repetido.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);
  });

  it('conclui no diálogo recriado quando o envio em andamento é aceito', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await preencher();
    await clicar(fixture, 'Registrar substituição');
    const pedido = http.expectOne(ROTA);
    fixture.destroy();
    await criar();
    let atualizacoes = 0;
    fixture.componentInstance.atualizar.subscribe(() => atualizacoes++);
    pedido.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);
    expect(atualizacoes).toBe(1);
    expect(fixture.componentInstance.aberto()).toBe(false);
    http.expectNone(ROTA);
  });

  it('preserva o pedido ao fechar e reabrir e libera após sucesso', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await preencher();
    await clicar(fixture, 'Registrar substituição');
    const primeiro = http.expectOne(ROTA);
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
    repetido.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
  });

  it('libera o pedido após recusa definitiva', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await preencher();
    await clicar(fixture, 'Registrar substituição');
    const primeiro = http.expectOne(ROTA);
    recusar(primeiro, 503);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Repetir envio');
    expect(
      Array.from(
        fixture.nativeElement.querySelectorAll('select,input,textarea') as NodeListOf<HTMLElement>,
      ).every((campo) => campo.matches(':disabled')),
    ).toBe(true);
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    recusar(repetido, 422, ['uniplus.selecao.banca.motivo_invalido']);
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    await clicar(fixture, 'Registrar substituição');
    const seguinte = http.expectOne(ROTA);
    expect(seguinte.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    seguinte.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);
  });

  it('repete após recriação durante envio com resposta incerta', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await preencher();
    await clicar(fixture, 'Registrar substituição');
    const primeiro = http.expectOne(ROTA);
    fixture.destroy();
    await criar();
    recusar(primeiro, 503);
    await assentar(fixture);
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);
  });

  it('não emite atualização após destruição durante o envio', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    let atualizacoes = 0;
    const componente = fixture.componentInstance;
    componente.atualizar.subscribe(() => atualizacoes++);
    await preencher();
    await clicar(fixture, 'Registrar substituição');
    const pedido = http.expectOne(ROTA);
    fixture.destroy();
    pedido.flush('id', { status: 201, statusText: 'Created' });
    await Promise.resolve();
    await Promise.resolve();
    expect(atualizacoes).toBe(0);
    expect(componente.aberto()).toBe(true);
  });

  it('separa os pedidos de bancas diferentes', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await preencher();
    await clicar(fixture, 'Registrar substituição');
    const primeiro = http.expectOne(ROTA);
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
    repetido.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);
  });

  it('restaura todos os campos e opções bloqueados durante envio recriado', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await preencher();
    await clicar(fixture, 'Registrar substituição');
    const primeiro = http.expectOne(ROTA);
    fixture.destroy();
    await criar();
    fixture.componentRef.setInput('composicao', composicao([]));
    await assentar(fixture);
    const raiz = fixture.nativeElement as HTMLElement;
    const escolhas = Array.from(raiz.querySelectorAll('select'));
    expect(escolhas.map((campo) => campo.value)).toEqual(['a', 'b']);
    expect(escolhas[0].textContent).toContain('Betina Teste');
    expect(escolhas[1].textContent).toContain('Caio Teste');
    expect(
      Array.from(raiz.querySelectorAll<HTMLInputElement>('input:not([type="checkbox"])')).map(
        (campo) => campo.value,
      ),
    ).toEqual(['2027-03-01T08:00', '2027-03-15T18:00']);
    expect(raiz.querySelector('textarea')?.value).toBe('Licença');
    expect(textoDe(fixture)).toContain('Registrar substituição');
    expect(
      Array.from(raiz.querySelectorAll('select,input,textarea')).every((campo) =>
        campo.matches(':disabled'),
      ),
    ).toBe(true);
    recusar(primeiro, 503);
    await assentar(fixture);
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);
  });

  it('restaura o pedido da banca ao mudar de local com diálogo aberto', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await preencher();
    await clicar(fixture, 'Registrar substituição');
    const primeiro = http.expectOne(ROTA);
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentRef.setInput('local', { ...LOCAL_DA_FASE, bancaId: 'outra-banca' });
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);
  });
});

describe('Substituição durante releitura da banca', () => {
  let fixture: ComponentFixture<BancaDoProcessoComponent>;
  let http: HttpTestingController;
  const permissoes = signal<readonly string[]>([]);

  async function iniciar(): Promise<void> {
    permissoes.set([PERMISSAO.selecao.bancasConsultar, PERMISSAO.selecao.bancasDesignar]);
    TestBed.configureTestingModule({ providers: provedoresDaBanca(() => permissoes()) });
    http = TestBed.inject(HttpTestingController);
    fixture = await abrirBanca(http, COMPOSICAO);
    await clicar(fixture, 'Registrar substituição');
    await escolher(fixture, 'Quem será substituído', 'a');
    await escolher(fixture, 'Quem substitui', 'b');
    await escrever(fixture, 'Início da substituição', '2027-03-01T08:00');
    await escrever(fixture, 'Fim da substituição', '2027-03-15T18:00');
    await escrever(fixture, 'Motivo', 'Licença');
    const dialogo = fixture.nativeElement.querySelector(
      'sel-registrar-substituicao-dialog',
    ) as HTMLElement;
    Array.from(dialogo.querySelectorAll('button'))
      .find((botao) => botao.textContent?.includes('Registrar substituição'))
      ?.click();
    await assentar(fixture);
  }

  afterEach(() => http.verify());

  it.each([200, 500, 404, 403])('preserva o envio após releitura %s', async (status) => {
    await iniciar();
    const primeiro = http.expectOne(ROTA);
    recusar(primeiro, 503);
    await assentar(fixture);
    const leitura = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`);
    if (status === 200) leitura.flush(composicao([]));
    else recusar(leitura, status);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    expect(textoDe(fixture)).toContain('Betina Teste');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(COMPOSICAO);
    await assentar(fixture);
  });

  it('recupera o envio quando a permissão retorna', async () => {
    await iniciar();
    const primeiro = http.expectOne(ROTA);
    recusar(primeiro, 503);
    await assentar(fixture);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(COMPOSICAO);
    await assentar(fixture);
    permissoes.set([PERMISSAO.selecao.bancasConsultar]);
    await assentar(fixture);
    expect(fixture.nativeElement.querySelector('sel-registrar-substituicao-dialog')).toBeNull();
    permissoes.set([PERMISSAO.selecao.bancasConsultar, PERMISSAO.selecao.bancasDesignar]);
    await assentar(fixture);
    await clicar(fixture, 'Registrar substituição');
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(COMPOSICAO);
    await assentar(fixture);
  });
});
