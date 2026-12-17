import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { ConfirmarComposicaoDialogComponent } from './confirmar-composicao-dialog.component';
import { ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  escrever,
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
      'As 2 pessoas em montagem passam a valer com esta portaria.',
    );

    fixture.componentRef.setInput('emMontagem', 1);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('A pessoa em montagem passa a valer com esta portaria.');
  });

  it('confirma com a portaria sem os espaços das pontas e a chave de idempotência, e fecha', async () => {
    await montar();
    await escrever(fixture, 'Número da portaria', ' Portaria 12/2027 ');

    await clicar(fixture, 'Confirmar composição');
    const req = http.expectOne(ROTA);
    req.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);

    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(req.request.body).toEqual({ numeroDaPortaria: 'Portaria 12/2027' });
    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(atualizacoes).toBe(1);
  });

  it('não envia sem a portaria e diz o que falta junto do campo', async () => {
    await montar();

    await clicar(fixture, 'Confirmar composição');

    http.expectNone(ROTA);
    expect(textoDe(fixture)).toContain('Informe o número da portaria.');
  });

  it('põe junto do campo a recusa da portaria e as demais no aviso do diálogo', async () => {
    await montar();
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');

    await clicar(fixture, 'Confirmar composição');
    recusar(http.expectOne(ROTA), 422, [
      'uniplus.selecao.banca.portaria_invalida',
      'uniplus.selecao.banca.titulares_fora_do_declarado',
    ]);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Informe o número completo da portaria, com 1 a 60');
    expect(textoDe(fixture)).toContain('A quantidade de titulares não é a que a banca declara.');
    expect(fixture.componentInstance.aberto()).toBe(true);
    expect(atualizacoes).toBe(1);
  });
});
