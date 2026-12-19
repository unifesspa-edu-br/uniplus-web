import { HttpHeaders } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiOk } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { TiposDeFaseApi } from '@uniplus/shared-data/configuracao';
import { of } from 'rxjs';
import { expect, it } from 'vitest';
import { EnviosDasBancas } from './envios-das-bancas';
import { BancasDoProcessoComponent } from './bancas-do-processo.component';
import { processoComBancas, ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import { assentar, clicar, provedoresDosDialogos, recusar, textoDe } from './dialogos.testing';

import { abrir, casos, dados, enviar, leitura } from './bancas-do-processo.envio-incerto.testing';

it.each(casos)('recupera $nome após revalidar acesso', async (caso) => {
  const estado = signal('carregada');
  TestBed.configureTestingModule({
    providers: [
      ...provedoresDosDialogos(),
      {
        provide: PermissoesService,
        useValue: {
          estado: () => estado(),
          temAlguma: (...codigos: string[]) =>
            codigos.some((c) =>
              (
                [
                  PERMISSAO.selecao.bancasConsultar,
                  PERMISSAO.selecao.bancasDesignar,
                ] as readonly string[]
              ).includes(c),
            ),
        },
      },
      {
        provide: TiposDeFaseApi,
        useValue: { listar: () => of(apiOk([], 200, new HttpHeaders())) },
      },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(BancasDoProcessoComponent);
  fixture.componentRef.setInput('processo', processoComBancas());
  fixture.detectChanges();
  await abrir(fixture, http);
  await clicar(fixture, caso.abrir);
  await caso.preencher(fixture, http);
  enviar(fixture, caso.seletor, caso.botao);
  const primeiro = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}${caso.rota}`);
  recusar(primeiro, 503);
  await assentar(fixture);
  http.expectOne(leitura).flush(dados);
  await assentar(fixture);
  estado.set('carregando');
  await assentar(fixture);
  expect(fixture.nativeElement.querySelector('sel-banca-do-processo')).toBeNull();
  estado.set('carregada');
  await assentar(fixture);
  await abrir(fixture, http);
  await clicar(fixture, caso.abrir);
  expect(textoDe(fixture)).toContain('Este é o envio anterior');
  await clicar(fixture, 'Repetir envio');
  const repetido = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}${caso.rota}`);
  expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
  expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
    primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
  );
  expect(repetido.request.body).toEqual(primeiro.request.body);
  recusar(repetido, 503);
  await assentar(fixture);
  http.expectOne(leitura).flush(dados);
  await assentar(fixture);
  http.verify();
});

it.each(casos.flatMap((caso) => [false, true].map((trocarProcesso) => ({ caso, trocarProcesso }))))(
  'ignora resposta tardia de $caso.nome após descarte (troca de processo: $trocarProcesso)',
  async ({ caso, trocarProcesso }) => {
    const estado = signal('carregada');
    TestBed.configureTestingModule({
      providers: [
        ...provedoresDosDialogos(),
        { provide: PermissoesService, useValue: { estado: () => estado(), temAlguma: () => true } },
        {
          provide: TiposDeFaseApi,
          useValue: { listar: () => of(apiOk([], 200, new HttpHeaders())) },
        },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(BancasDoProcessoComponent);
    fixture.componentRef.setInput('processo', processoComBancas());
    fixture.detectChanges();
    await abrir(fixture, http);
    await clicar(fixture, caso.abrir);
    await caso.preencher(fixture, http);
    enviar(fixture, caso.seletor, caso.botao);
    const anterior = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}${caso.rota}`);
    estado.set('carregando');
    await assentar(fixture);
    if (trocarProcesso) {
      const outro = 'outro-processo';
      fixture.componentRef.setInput('processo', { ...processoComBancas(), id: outro });
      estado.set('carregada');
      await assentar(fixture);
      await clicar(fixture, 'Banca de homologação das inscrições');
      http.expectOne(leitura.replace(processoComBancas().id, outro)).flush(dados);
      await assentar(fixture);
      estado.set('carregando');
      await assentar(fixture);
      fixture.componentRef.setInput('processo', processoComBancas());
    } else {
      TestBed.inject(EnviosDasBancas).descartar();
    }
    estado.set('carregada');
    await assentar(fixture);
    await abrir(fixture, http);
    await clicar(fixture, caso.abrir);
    anterior.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    const dialogo = fixture.nativeElement.querySelector(caso.seletor) as HTMLElement;
    expect(dialogo.textContent).toContain(caso.botao);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    http.verify();
  },
);

it.each(casos.flatMap((caso) => [200, 500, 404, 403].map((status) => ({ caso, status }))))(
  'mantém $caso.nome após releitura $status',
  async ({ caso, status }) => {
    TestBed.configureTestingModule({
      providers: [
        ...provedoresDosDialogos(),
        {
          provide: PermissoesService,
          useValue: { estado: () => 'carregada', temAlguma: () => true },
        },
        {
          provide: TiposDeFaseApi,
          useValue: { listar: () => of(apiOk([], 200, new HttpHeaders())) },
        },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(BancasDoProcessoComponent);
    fixture.componentRef.setInput('processo', processoComBancas());
    fixture.detectChanges();
    await abrir(fixture, http);
    await clicar(fixture, caso.abrir);
    await caso.preencher(fixture, http);
    enviar(fixture, caso.seletor, caso.botao);
    const primeiro = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}${caso.rota}`);
    recusar(primeiro, 503);
    await assentar(fixture);
    const releitura = http.expectOne(leitura);
    if (status === 200) releitura.flush(dados);
    else recusar(releitura, status);
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Este é o envio anterior');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}${caso.rota}`);
    expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    expect(repetido.request.body).toEqual(primeiro.request.body);
    recusar(repetido, 503);
    await assentar(fixture);
    http.expectOne(leitura).flush(dados);
    await assentar(fixture);
    http.verify();
  },
);

it.each(casos)('repete $nome enquanto a releitura da banca está pendente', async (caso) => {
  TestBed.configureTestingModule({
    providers: [
      ...provedoresDosDialogos(),
      {
        provide: PermissoesService,
        useValue: { estado: () => 'carregada', temAlguma: () => true },
      },
      {
        provide: TiposDeFaseApi,
        useValue: { listar: () => of(apiOk([], 200, new HttpHeaders())) },
      },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(BancasDoProcessoComponent);
  fixture.componentRef.setInput('processo', processoComBancas());
  fixture.detectChanges();
  await abrir(fixture, http);
  await clicar(fixture, caso.abrir);
  await caso.preencher(fixture, http);
  enviar(fixture, caso.seletor, caso.botao);
  const primeiro = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}${caso.rota}`);
  recusar(primeiro, 503);
  await assentar(fixture);
  const releitura = http.expectOne(leitura);
  await clicar(fixture, 'Repetir envio');
  const repetido = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}${caso.rota}`);
  expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
  expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
    primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
  );
  expect(repetido.request.urlWithParams).toBe(primeiro.request.urlWithParams);
  expect(repetido.request.body).toEqual(primeiro.request.body);
  releitura.flush(dados);
  recusar(repetido, 503);
  await assentar(fixture);
  http.expectOne(leitura).flush(dados);
  await assentar(fixture);
  http.verify();
});
