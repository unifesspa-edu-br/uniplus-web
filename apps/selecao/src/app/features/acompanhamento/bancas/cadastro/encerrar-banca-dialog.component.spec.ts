import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ROTA_DA_BANCA_DA_FASE } from '../bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  provedoresDosDialogos,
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
    expect(textoDe(fixture)).toContain('não aceita mais mudança');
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
});
