import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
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

it('conserva a quantidade após recriação durante envio', async () => {
  TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
  const http = TestBed.inject(HttpTestingController);
  const criar = async () => {
    const fixture = TestBed.createComponent(ConfirmarComposicaoDialogComponent);
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    fixture.componentRef.setInput('emMontagem', 2);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    return fixture;
  };
  const primeira = await criar();
  await escrever(primeira, 'Número da portaria', 'Portaria 12/2027');
  await clicar(primeira, 'Confirmar composição');
  const pedido = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes/confirmacao`);
  primeira.destroy();
  const nova = await criar();
  nova.componentRef.setInput('emMontagem', 1);
  await assentar(nova);
  expect(textoDe(nova)).toContain('As 2 pessoas em montagem');
  recusar(pedido, 503);
  await assentar(nova);
  expect(textoDe(nova)).toContain('As 2 pessoas em montagem');
  http.verify();
});
