import { responderSnapshotDoProcesso } from './snapshot-do-processo.testing';
import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  AceitesPendentes,
  PermissoesService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import { TiposDeFaseApi } from '@uniplus/shared-data/configuracao';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { expect, it } from 'vitest';
import { CAPACIDADES_DO_TESTE } from '../../../acesso/capacidades-na-banca.testing';
import { AcompanhamentoDoProcessoPage } from '../processo/acompanhamento-do-processo.page';
import {
  composicao,
  designacao,
  processoComBancas,
  PROCESSO,
  PRESIDENCIA,
  VICE,
  ROTA_DA_BANCA_DA_FASE,
  responderAnalises,
} from './bancas.testing';
import { assentar, clicar, recusar } from './dialogos.testing';
import { bancasDoProcessoDeTeste } from './bancas-cadastradas.testing';

it('repete o encerramento após reler o processo e reconstruir a banca', async () => {
  const usuario = signal({ id: 'usuario-inicial' });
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
        useValue: { isAuthenticated: () => true, user: () => usuario() },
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
  const harness = await RouterTestingHarness.create(
    `/acompanhamento/processos/${PROCESSO}?aba=bancas`,
  );
  const rotaDoProcesso = `/api/selecao/processos-seletivos/${PROCESSO}`;
  http.expectOne(rotaDoProcesso).flush(processoComBancas());
  await Promise.resolve();
  harness.detectChanges();
  responderAnalises(http);
  responderSnapshotDoProcesso(http, PROCESSO);
  await assentar(harness.fixture);
  const dados = composicao(
    [designacao({ designacaoId: 'a', ...PRESIDENCIA }), designacao({ designacaoId: 'b', ...VICE })],
    [
      {
        id: 's1',
        designacaoSubstituidaId: 'a',
        designacaoSubstitutaId: 'b',
        iniciadaEm: '2027-02-01T11:00:00Z',
        encerradaEm: '2027-03-01T11:00:00Z',
        registradaEm: '2027-01-20T11:00:00Z',
      },
    ],
  );
  const leitura = `${ROTA_DA_BANCA_DA_FASE}/composicao`;
  const destino = `${ROTA_DA_BANCA_DA_FASE}/substituicoes/s1/antecipacao-do-fim`;
  await clicar(harness.fixture, 'Banca de homologação das inscrições');
  http.expectOne(leitura).flush(dados);
  await assentar(harness.fixture);
  await clicar(harness.fixture, 'Encerrar antes do prazo');
  await clicar(harness.fixture, 'Encerrar substituição');
  const primeiro = http.expectOne(destino);
  recusar(primeiro, 503);
  await assentar(harness.fixture);
  http.expectOne(leitura).flush(dados);
  await assentar(harness.fixture);
  usuario.set({ id: 'usuario-atualizado' });
  harness.detectChanges();
  await Promise.resolve();
  harness.detectChanges();
  expect(harness.fixture.nativeElement.querySelector('sel-bancas-do-processo')).toBeNull();
  http.expectOne(rotaDoProcesso).flush(processoComBancas());
  await Promise.resolve();
  harness.detectChanges();
  responderAnalises(http);
  responderSnapshotDoProcesso(http, PROCESSO);
  await assentar(harness.fixture);
  await clicar(harness.fixture, 'Banca de homologação das inscrições');
  http.expectOne(leitura).flush(dados);
  await assentar(harness.fixture);
  await clicar(harness.fixture, 'Encerrar antes do prazo');
  await clicar(harness.fixture, 'Encerrar substituição');
  const repetido = http.expectOne(destino);
  expect(primeiro.request.headers.get('Idempotency-Key')).toBeTruthy();
  expect(repetido.request.headers.get('Idempotency-Key')).toBe(
    primeiro.request.headers.get('Idempotency-Key'),
  );
  expect(repetido.request.urlWithParams).toBe(primeiro.request.urlWithParams);
  expect(repetido.request.body).toEqual(primeiro.request.body);
  recusar(repetido, 503);
  await assentar(harness.fixture);
  http.expectOne(leitura).flush(dados);
  await assentar(harness.fixture);
  http.verify();
});
