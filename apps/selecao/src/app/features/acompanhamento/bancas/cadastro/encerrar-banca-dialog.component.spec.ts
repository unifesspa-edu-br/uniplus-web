import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BANCA_DA_FASE, FASE, PROCESSO, ROTA_DA_BANCA_DA_FASE } from '../bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from '../dialogos.testing';
import { EncerrarBancaDialogComponent } from './encerrar-banca-dialog.component';

const ENCERRAR = `${ROTA_DA_BANCA_DA_FASE}/encerramento`;
const PENDENCIAS = 'A banca ainda tem 2 pessoas sem resultado.';

describe('EncerrarBancaDialogComponent', () => {
  let fixture: ComponentFixture<EncerrarBancaDialogComponent>;
  let http: HttpTestingController;
  let atualizar: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    atualizar = vi.fn<() => void>();
    fixture = TestBed.createComponent(EncerrarBancaDialogComponent);
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    fixture.componentRef.setInput('nome', 'Banca da tarde');
    fixture.componentInstance.atualizar.subscribe(atualizar);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
  });

  afterEach(() => http.verify());

  async function confirmar() {
    await clicar(fixture, 'Encerrar banca');
    return http.expectOne(ENCERRAR);
  }

  it('só encerra depois da confirmação, com chave de idempotência', async () => {
    expect(textoDe(fixture)).toContain('Encerrar banca — Banca da tarde');
    expect(textoDe(fixture)).toContain('não muda mais');
    const pedido = await confirmar();

    expect(pedido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(atualizar).toHaveBeenCalledOnce();
  });

  it('diz quantas pendências a banca tem, com o texto da API, e continua aberto', async () => {
    (await confirmar()).flush(
      {
        type: 'about:blank',
        title: 'A banca ainda tem pendências',
        status: 409,
        code: 'uniplus.selecao.cadastro_de_bancas.banca_com_pendencias',
        detail: PENDENCIAS,
        traceId: '',
      },
      {
        status: 409,
        statusText: 'Conflict',
        headers: { 'content-type': 'application/problem+json' },
      },
    );
    await assentar(fixture);

    expect(textoDe(fixture)).toContain(PENDENCIAS);
    expect(fixture.componentInstance.aberto()).toBe(true);
    expect(atualizar).toHaveBeenCalledOnce();
  });

  it('sem resposta e sem trocar, repete no mesmo endereço, com o mesmo corpo e chave', async () => {
    const primeiro = await confirmar();
    recusar(primeiro, 503);
    await assentar(fixture);

    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ENCERRAR);

    expect(repetido.request.method).toBe(primeiro.request.method);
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
    const primeiro = await confirmar();
    recusar(primeiro, 503);
    await assentar(fixture);

    fixture.componentRef.setInput('local', { ...LOCAL_DA_FASE, [campo]: 'outro' });
    await assentar(fixture);
    expect(textoDe(fixture)).not.toContain('Repetir envio');
    await clicar(fixture, 'Encerrar banca');
    const seguinte = http.expectOne(ENCERRAR.replace(anterior, 'outro'));

    expect(seguinte.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    seguinte.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });
});
