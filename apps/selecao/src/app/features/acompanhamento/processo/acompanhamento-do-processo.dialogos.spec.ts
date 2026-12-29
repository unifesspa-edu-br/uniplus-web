import { responderSnapshotDoProcesso } from '../bancas/snapshot-do-processo.testing';
import { signal } from '@angular/core';
import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  AceitesPendentes,
  PermissoesService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import { TiposDeFaseApi } from '@uniplus/shared-data/configuracao';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { expect, it } from 'vitest';
import { CAPACIDADES_DO_TESTE } from '../../../acesso/capacidades-na-banca.testing';
import {
  processoComBancas,
  PROCESSO,
  ROTA_DA_BANCA_DA_FASE,
  responderAnalises,
} from '../bancas/bancas.testing';
import { assentar, clicar, recusar, textoDe } from '../bancas/dialogos.testing';
import {
  abrir,
  casos,
  dados,
  enviar,
  leitura,
} from '../bancas/bancas-do-processo.envio-incerto.testing';
import { AcompanhamentoDoProcessoPage } from './acompanhamento-do-processo.page';
import { bancasDoProcessoDeTeste } from '../bancas/bancas-cadastradas.testing';

const base = '/acompanhamento/processos/';
const outro = '01960000-0000-7000-0000-000000000b01';

async function montar(): Promise<{ harness: RouterTestingHarness; http: HttpTestingController }> {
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
        useValue: { isAuthenticated: () => true, user: () => ({ id: 'u1', emissor: 'emissor' }) },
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
  const harness = await RouterTestingHarness.create(`${base}${PROCESSO}?aba=bancas`);
  http.expectOne(`/api/selecao/processos-seletivos/${PROCESSO}`).flush(processoComBancas());
  await Promise.resolve();
  harness.detectChanges();
  responderAnalises(http);
  responderSnapshotDoProcesso(http, PROCESSO);
  await assentar(harness.fixture);
  return { harness, http };
}

it.each(
  casos.flatMap((caso) => ['aba', 'banca', 'processo'].map((mudanca) => ({ caso, mudanca }))),
)('preserva ou descarta $caso.nome ao mudar $mudanca', async ({ caso, mudanca }) => {
  const { harness, http } = await montar();
  const fixture = harness.fixture;
  await abrir(fixture, http);
  await clicar(fixture, caso.abrir);
  await caso.preencher(fixture, http);
  enviar(fixture, caso.seletor, caso.botao);
  const primeiro = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}${caso.rota}`);
  recusar(primeiro, 503);
  await assentar(fixture);
  http.expectOne(leitura).flush(dados);
  await assentar(fixture);
  if (mudanca === 'aba') {
    await harness.navigateByUrl(`${base}${PROCESSO}?aba=notas`);
    responderSnapshotDoProcesso(http, PROCESSO);
    await harness.navigateByUrl(`${base}${PROCESSO}?aba=bancas`);
    await assentar(fixture);
  } else if (mudanca === 'banca') {
    await clicar(fixture, 'Banca de homologação das inscrições');
    await clicar(fixture, 'Banca de homologação das inscrições');
  } else {
    await harness.navigateByUrl(`${base}${outro}?aba=bancas`);
    http
      .expectOne(`/api/selecao/processos-seletivos/${outro}`)
      .flush({ ...processoComBancas(), id: outro });
    await Promise.resolve();
    harness.detectChanges();
    responderAnalises(http, outro);
    responderSnapshotDoProcesso(http, outro);
    await assentar(fixture);
    await clicar(fixture, 'Banca de homologação das inscrições');
    http.expectOne(leitura.replace(PROCESSO, outro)).flush(dados);
    await assentar(fixture);
    await clicar(fixture, caso.abrir);
    expect(textoDe(fixture)).not.toContain('Este é o envio anterior');
    await caso.preencher(fixture, http, outro);
  }
  if (mudanca !== 'processo') expect(textoDe(fixture)).toContain('Este é o envio anterior');
  if (mudanca === 'processo') enviar(fixture, caso.seletor, caso.botao);
  else await clicar(fixture, 'Repetir envio');
  const repetido = http.expectOne(
    `${ROTA_DA_BANCA_DA_FASE.replace(PROCESSO, mudanca === 'processo' ? outro : PROCESSO)}${caso.rota}`,
  );
  const chave = primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN);
  expect(chave).toBeTruthy();
  if (mudanca === 'processo')
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(chave);
  else {
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(chave);
    expect(repetido.request.body).toEqual(primeiro.request.body);
  }
  recusar(repetido, 503);
  await assentar(fixture);
  http.expectOne(leitura.replace(PROCESSO, mudanca === 'processo' ? outro : PROCESSO)).flush(dados);
  await assentar(fixture);
  http.verify();
});
