import { HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BancaDoProcessoComponent } from './banca-do-processo.component';
import {
  BANCA_DA_FASE,
  FASE,
  PRESIDENCIA,
  PROCESSO,
  ROTA_DA_BANCA_DA_FASE,
  composicao,
  designacao,
} from './bancas.testing';
import {
  LOCAL_DA_FASE,
  abrirBanca,
  assentar,
  clicar,
  provedoresDaBanca,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from './dialogos.testing';
import { RevogarDesignacaoDialogComponent } from './revogar-designacao-dialog.component';

const rota = (id: string) => `${ROTA_DA_BANCA_DA_FASE}/designacoes/${id}/revogacao`;

describe('Revogação sem resposta', () => {
  let fixture: ComponentFixture<RevogarDesignacaoDialogComponent>;
  let http: HttpTestingController;

  async function criar(): Promise<void> {
    fixture = TestBed.createComponent(RevogarDesignacaoDialogComponent);
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    fixture.componentInstance.designacao.set(
      designacao({ designacaoId: 'a', nome: 'Betina Teste' }),
    );
    fixture.detectChanges();
    await assentar(fixture);
  }

  afterEach(() => http.verify());

  it.each(['alvo', 'banca'])('ignora resposta após trocar %s', async (troca) => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    const atualizar = vi.fn();
    const notificar = vi.spyOn(TestBed.inject(NotificationService), 'success');
    fixture.componentInstance.atualizar.subscribe(atualizar);
    await clicar(fixture, 'Revogar designação');
    const primeiro = http.expectOne(rota('a'));
    if (troca === 'alvo')
      fixture.componentInstance.designacao.set(designacao({ designacaoId: 'b' }));
    else fixture.componentRef.setInput('local', { ...LOCAL_DA_FASE, bancaId: 'outra' });
    await assentar(fixture);
    primeiro.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    expect(atualizar).not.toHaveBeenCalled();
    expect(notificar).not.toHaveBeenCalled();
    expect(fixture.componentInstance.designacao()).not.toBeNull();
  });

  it('recupera o alvo e a chave após recriação, isolando outro alvo', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await clicar(fixture, 'Revogar designação');
    const primeiro = http.expectOne(rota('a'));
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentInstance.designacao.set(
      designacao({ designacaoId: 'b', nome: 'Outra Pessoa' }),
    );
    await assentar(fixture);
    await clicar(fixture, 'Revogar designação');
    const outro = http.expectOne(rota('b'));
    expect(outro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    outro.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    fixture.destroy();
    await criar();
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(rota('a'));
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('conclui a retomada quando a resposta chega ao diálogo recriado', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await clicar(fixture, 'Revogar designação');
    const pedido = http.expectOne(rota('a'));
    expect(pedido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    const notificar = vi.spyOn(TestBed.inject(NotificationService), 'success');
    fixture.destroy();
    await criar();
    let atualizacoes = 0;
    fixture.componentInstance.atualizar.subscribe(() => atualizacoes++);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    expect(atualizacoes).toBe(1);
    expect(notificar).toHaveBeenCalledExactlyOnceWith('Designação revogada');
    expect(fixture.componentInstance.designacao()).toBeNull();
    http.expectNone(rota('a'));
  });
  it('preserva o pedido ao fechar e reabrir e libera depois do sucesso', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await clicar(fixture, 'Revogar designação');
    const primeiro = http.expectOne(rota('a'));
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentInstance.designacao.set(null);
    await assentar(fixture);
    fixture.componentInstance.designacao.set(
      designacao({ designacaoId: 'a', nome: 'Nome alterado' }),
    );
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Betina Teste');
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(rota('a'));
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    fixture.componentInstance.designacao.set(designacao({ designacaoId: 'a' }));
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    await clicar(fixture, 'Revogar designação');
    const seguinte = http.expectOne(rota('a'));
    expect(seguinte.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    expect(seguinte.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    seguinte.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('repete o envio que ficou incerto após recriação durante a chamada', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await clicar(fixture, 'Revogar designação');
    const primeiro = http.expectOne(rota('a'));
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    fixture.destroy();
    await criar();
    recusar(primeiro, 503);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(rota('a'));
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('isola pedidos de bancas distintas', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await clicar(fixture, 'Revogar designação');
    const primeiro = http.expectOne(rota('a'));
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentRef.setInput('local', { ...LOCAL_DA_FASE, bancaId: 'outra' });
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(rota('a'));
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it.each([
    ['processoId', PROCESSO],
    ['faseId', FASE],
    ['bancaId', BANCA_DA_FASE],
  ])('sem resposta, trocar %s não leva o endereço nem a chave', async (campo, anterior) => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await clicar(fixture, 'Revogar designação');
    const primeiro = http.expectOne(rota('a'));
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentRef.setInput('local', { ...LOCAL_DA_FASE, [campo]: 'outro' });
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    await clicar(fixture, 'Revogar designação');
    const seguinte = http.expectOne(rota('a').replace(anterior, 'outro'));
    expect(seguinte.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    seguinte.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('não atualiza o diálogo destruído quando a resposta chega', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    let atualizacoes = 0;
    const componente = fixture.componentInstance;
    const notificar = vi.spyOn(TestBed.inject(NotificationService), 'success');
    componente.atualizar.subscribe(() => atualizacoes++);
    await clicar(fixture, 'Revogar designação');
    const pedido = http.expectOne(rota('a'));
    fixture.destroy();
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await Promise.resolve();
    await Promise.resolve();
    expect(atualizacoes).toBe(0);
    expect(notificar).not.toHaveBeenCalled();
    expect(componente.designacao()).not.toBeNull();
  });

  it('libera o pedido após recusa definitiva', async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    await criar();
    await clicar(fixture, 'Revogar designação');
    const primeiro = http.expectOne(rota('a'));
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    recusar(primeiro, 503);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(rota('a'));
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    recusar(repetido, 409, ['uniplus.selecao.banca.designacao_ja_revogada']);
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    await clicar(fixture, 'Revogar designação');
    const seguinte = http.expectOne(rota('a'));
    expect(seguinte.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    seguinte.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });
});

describe('Revogação durante a releitura', () => {
  let fixture: ComponentFixture<BancaDoProcessoComponent>;
  let http: HttpTestingController;
  const permissoes = signal<readonly string[]>([]);
  const dados = composicao([
    designacao({ designacaoId: 'a', nome: 'Betina Teste', ...PRESIDENCIA }),
  ]);

  async function iniciar(): Promise<void> {
    permissoes.set([PERMISSAO.selecao.bancasConsultar, PERMISSAO.selecao.bancasDesignar]);
    TestBed.configureTestingModule({ providers: provedoresDaBanca(() => permissoes()) });
    http = TestBed.inject(HttpTestingController);
    fixture = await abrirBanca(http, dados);
    await clicar(fixture, 'Revogar');
    const dialogo = fixture.nativeElement.querySelector(
      'sel-revogar-designacao-dialog',
    ) as HTMLElement;
    Array.from(dialogo.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('Revogar designação'))
      ?.click();
    await assentar(fixture);
  }

  afterEach(() => http.verify());

  it.each([200, 500, 404, 403])('conserva envio após releitura %s', async (status) => {
    await iniciar();
    const primeiro = http.expectOne(rota('a'));
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    recusar(primeiro, 503);
    await assentar(fixture);
    const leitura = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`);
    if (status === 200) leitura.flush(dados);
    else recusar(leitura, status);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(rota('a'));
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
    await assentar(fixture);
  });

  it('recupera o envio após perda e retorno da permissão', async () => {
    await iniciar();
    const primeiro = http.expectOne(rota('a'));
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    recusar(primeiro, 503);
    await assentar(fixture);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
    await assentar(fixture);
    permissoes.set([PERMISSAO.selecao.bancasConsultar]);
    await assentar(fixture);
    expect(fixture.nativeElement.querySelector('sel-revogar-designacao-dialog')).toBeNull();
    permissoes.set([PERMISSAO.selecao.bancasConsultar, PERMISSAO.selecao.bancasDesignar]);
    await assentar(fixture);
    await clicar(fixture, 'Revogar');
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(rota('a'));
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
