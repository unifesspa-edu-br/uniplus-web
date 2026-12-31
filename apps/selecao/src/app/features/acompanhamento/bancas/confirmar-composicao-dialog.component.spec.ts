import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { ConfirmarComposicaoDialogComponent } from './confirmar-composicao-dialog.component';
import { ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from './dialogos.testing';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes/confirmacao`;

describe('ConfirmarComposicaoDialogComponent', () => {
  let fixture: ComponentFixture<ConfirmarComposicaoDialogComponent>;
  let http: HttpTestingController;
  let atualizacoes = 0;

  async function montar(emMontagem = 2): Promise<void> {
    atualizacoes = 0;
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ConfirmarComposicaoDialogComponent);
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    fixture.componentRef.setInput('emMontagem', emMontagem);
    fixture.componentInstance.atualizar.subscribe(() => atualizacoes++);
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    await assentar(fixture);
  }

  afterEach(() => http.verify());

  it('diz quantas pessoas passam a valer, no singular e no plural', async () => {
    await montar(2);
    expect(textoDe(fixture)).toContain(
      'As 2 pessoas em montagem passam a valer, cada uma pela portaria em que consta.',
    );

    fixture.componentRef.setInput('emMontagem', 1);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain(
      'A pessoa em montagem passa a valer, pela portaria em que consta.',
    );
  });

  it('confirma sem corpo, com a chave de idempotência, e fecha', async () => {
    await montar();

    await clicar(fixture, 'Confirmar composição');
    const req = http.expectOne(ROTA);
    req.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);

    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(req.request.body).toBeNull();
    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(atualizacoes).toBe(1);
  });

  it('mostra todas as recusas no aviso do diálogo, inclusive a da pessoa sem portaria', async () => {
    await montar();

    await clicar(fixture, 'Confirmar composição');
    const pedido = http.expectOne(ROTA);
    pedido.flush(
      {
        type: 'about:blank',
        title: 'Recusa',
        status: 422,
        code: 'uniplus.selecao.portaria.designacao_sem_portaria',
        traceId: '',
        errors: [
          {
            code: 'uniplus.selecao.portaria.designacao_sem_portaria',
            message: 'Exclua a pessoa e inclua de novo.',
          },
          { code: 'uniplus.selecao.banca.titulares_fora_do_declarado', message: 'a' },
        ],
      },
      {
        status: 422,
        statusText: 'Recusa',
        headers: { 'content-type': 'application/problem+json' },
      },
    );
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Exclua a pessoa e inclua de novo.');
    expect(textoDe(fixture)).toContain('A quantidade de titulares não é a que a banca declara.');
    expect(fixture.componentInstance.aberto()).toBe(true);
    expect(atualizacoes).toBe(1);
  });

  it('mostra o nome da banca paralela informado na recusa da confirmação', async () => {
    await montar();
    await clicar(fixture, 'Confirmar composição');
    const mensagem =
      'Uma das pessoas titulares já atua na banca «Banca de Documentos», que faz a mesma análise.';
    recusar(http.expectOne(ROTA), 422, [
      { codigo: 'uniplus.selecao.banca.titular_em_banca_paralela', mensagem },
    ]);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain(mensagem);
    expect(fixture.componentInstance.aberto()).toBe(true);
  });
});
