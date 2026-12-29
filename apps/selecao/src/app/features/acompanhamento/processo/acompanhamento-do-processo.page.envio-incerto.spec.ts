import { responderSnapshotDoProcesso } from '../bancas/snapshot-do-processo.testing';
import { signal } from '@angular/core';
import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import {
  AceitesPendentes,
  PermissoesService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { apiFailure, apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import { TiposDeFaseApi } from '@uniplus/shared-data/configuracao';
import { EstadoDaDesignacaoNaBancaCodigo, SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { of } from 'rxjs';
import { expect, it } from 'vitest';
import { CAPACIDADES_DO_TESTE } from '../../../acesso/capacidades-na-banca.testing';
import {
  composicao,
  designacao,
  processoComBancas,
  PROCESSO,
  ROTA_DA_BANCA_DA_FASE,
  responderAnalises,
} from '../bancas/bancas.testing';
import {
  assentar,
  clicar,
  escrever,
  recusar,
  textoDe,
  LOCAL_DA_FASE,
} from '../bancas/dialogos.testing';
import { EnviosDasBancas } from '../bancas/envios-das-bancas';
import { AcompanhamentoDoProcessoPage } from './acompanhamento-do-processo.page';
import { bancasDoProcessoDeTeste } from '../bancas/bancas-cadastradas.testing';

it('conserva envio ao trocar aba e descarta ao trocar de processo', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'acompanhamento/processos/:id', component: AcompanhamentoDoProcessoPage },
      ]),
      provideHttpClient(withInterceptors([apiResultInterceptor, bancasDoProcessoDeTeste])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: '' },
      { provide: PUBLICACOES_BASE_PATH, useValue: '' },
      {
        provide: TiposDeFaseApi,
        useValue: { listar: () => of(apiOk([], 200, new HttpHeaders())) },
      },
      {
        provide: UserContextService,
        useValue: { isAuthenticated: () => true, user: () => ({ id: 'u1' }) },
      },
      CAPACIDADES_DO_TESTE,
      {
        provide: AceitesPendentes,
        useValue: { solicitar: () => undefined, aceitesRegistrados: signal(0) },
      },
      {
        provide: PermissoesService,
        useValue: { estado: () => 'carregada', temAlguma: () => true, tem: () => false },
      },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const base = '/acompanhamento/processos/';
  const harness = await RouterTestingHarness.create(`${base}${PROCESSO}?aba=bancas`);
  TestBed.tick();
  http.expectOne(`/api/selecao/processos-seletivos/${PROCESSO}`).flush(processoComBancas());
  await Promise.resolve();
  harness.detectChanges();
  responderAnalises(http);
  responderSnapshotDoProcesso(http, PROCESSO);
  await assentar(harness.fixture);
  const pagina = harness.routeDebugElement;
  if (!pagina) throw new Error('Página de acompanhamento não encontrada');
  const envios = pagina.injector.get(EnviosDasBancas);
  const pedido = envios.daBanca(LOCAL_DA_FASE).confirmacao;
  await pedido.enviar({ pedido: { numeroDaPortaria: '123' }, emMontagem: 1 }, null, () =>
    of(
      apiFailure(
        { type: '', title: 'Falha', status: 503, code: 'falha', traceId: '' },
        503,
        new HttpHeaders(),
      ),
    ),
  );
  await harness.navigateByUrl(`${base}${PROCESSO}?aba=notas`);
  responderSnapshotDoProcesso(http, PROCESSO);
  expect(envios.daBanca(LOCAL_DA_FASE).confirmacao.retido()).not.toBeNull();
  const outro = '01960000-0000-7000-0000-000000000b01';
  await harness.navigateByUrl(`${base}${outro}?aba=bancas`);
  http
    .expectOne(`/api/selecao/processos-seletivos/${outro}`)
    .flush({ ...processoComBancas(), id: outro });
  await Promise.resolve();
  harness.detectChanges();
  responderAnalises(http, outro);
  responderSnapshotDoProcesso(http, outro);
  expect(envios.daBanca(LOCAL_DA_FASE).confirmacao.retido()).toBeNull();
  http.verify();
});

it('preserva o envio na troca de aba e o descarta ao navegar para outro processo', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'acompanhamento/processos/:id', component: AcompanhamentoDoProcessoPage },
      ]),
      provideHttpClient(withInterceptors([apiResultInterceptor, bancasDoProcessoDeTeste])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: '' },
      { provide: PUBLICACOES_BASE_PATH, useValue: '' },
      {
        provide: TiposDeFaseApi,
        useValue: { listar: () => of(apiOk([], 200, new HttpHeaders())) },
      },
      {
        provide: UserContextService,
        useValue: { isAuthenticated: () => true, user: () => ({ id: 'u1' }) },
      },
      CAPACIDADES_DO_TESTE,
      {
        provide: AceitesPendentes,
        useValue: { solicitar: () => undefined, aceitesRegistrados: signal(0) },
      },
      {
        provide: PermissoesService,
        useValue: { estado: () => 'carregada', temAlguma: () => true, tem: () => false },
      },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const base = '/acompanhamento/processos/';
  const harness = await RouterTestingHarness.create(`${base}${PROCESSO}?aba=bancas`);
  http.expectOne(`/api/selecao/processos-seletivos/${PROCESSO}`).flush(processoComBancas());
  await Promise.resolve();
  harness.detectChanges();
  responderAnalises(http);
  responderSnapshotDoProcesso(http, PROCESSO);
  await assentar(harness.fixture);
  const dados = composicao([
    designacao({
      designacaoId: 'a',
      estado: {
        codigo: EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM,
        rotulo: 'Em montagem',
      },
      portaria: null,
    }),
  ]);
  await clicar(harness.fixture, 'Banca de homologação das inscrições');
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
  await assentar(harness.fixture);
  await clicar(harness.fixture, 'Confirmar composição');
  await escrever(harness.fixture, 'Número da portaria', 'Portaria 12/2027');
  const dialogo = harness.fixture.nativeElement.querySelector(
    'sel-confirmar-composicao-dialog',
  ) as HTMLElement;
  Array.from(dialogo.querySelectorAll('button'))
    .find((b) => b.textContent?.includes('Confirmar composição'))
    ?.click();
  const primeiro = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes/confirmacao`);
  recusar(primeiro, 503);
  await assentar(harness.fixture);
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
  await assentar(harness.fixture);
  await harness.navigateByUrl(`${base}${PROCESSO}?aba=notas`);
  responderSnapshotDoProcesso(http, PROCESSO);
  await harness.navigateByUrl(`${base}${PROCESSO}?aba=bancas`);
  await assentar(harness.fixture);
  expect(textoDe(harness.fixture)).toContain('Este é o envio anterior');
  await clicar(harness.fixture, 'Repetir envio');
  const repetido = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes/confirmacao`);
  expect(primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
  expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
    primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
  );
  expect(repetido.request.body).toEqual(primeiro.request.body);
  recusar(repetido, 503);
  await assentar(harness.fixture);
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
  await assentar(harness.fixture);
  const outro = '01960000-0000-7000-0000-000000000b01';
  await harness.navigateByUrl(`${base}${outro}?aba=bancas`);
  http
    .expectOne(`/api/selecao/processos-seletivos/${outro}`)
    .flush({ ...processoComBancas(), id: outro });
  await Promise.resolve();
  harness.detectChanges();
  responderAnalises(http, outro);
  responderSnapshotDoProcesso(http, outro);
  await assentar(harness.fixture);
  await clicar(harness.fixture, 'Banca de homologação das inscrições');
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE.replace(PROCESSO, outro)}/composicao`).flush(dados);
  await assentar(harness.fixture);
  await clicar(harness.fixture, 'Confirmar composição');
  expect(textoDe(harness.fixture)).not.toContain('Este é o envio anterior');
  http.verify();
});
