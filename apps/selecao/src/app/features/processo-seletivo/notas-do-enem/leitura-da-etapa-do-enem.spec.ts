import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  PublicacaoDoProcessoApi,
  SELECAO_BASE_PATH,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lerEtapaDoEnemPublicada } from './leitura-da-etapa-do-enem';
import { BASE, PROCESSO_ID, ROTA_SNAPSHOT, processo } from './notas-do-enem.testing';

describe('leitura da etapa do ENEM publicada', () => {
  let api: PublicacaoDoProcessoApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(PublicacaoDoProcessoApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it.each([
    [404, 'uniplus.selecao.processo_seletivo.nao_encontrado'],
    [422, 'uniplus.selecao.snapshot.vigente_ausente'],
  ])('preserva a falha HTTP %i e o código %s', async (status, code) => {
    const leitura = lerEtapaDoEnemPublicada(api, PROCESSO_ID, processo());
    controller.expectOne(ROTA_SNAPSHOT).flush(
      {
        type: 'about:blank',
        title: 'Falha na leitura',
        status,
        code,
        traceId: '',
      },
      { status, statusText: 'Falha', headers: { 'Content-Type': 'application/problem+json' } },
    );

    expect(await leitura).toMatchObject({ ok: false, status, problem: { status, code } });
  });

  it('reconhece configuração publicada inválida', async () => {
    const leitura = lerEtapaDoEnemPublicada(api, PROCESSO_ID, processo());
    controller.expectOne(ROTA_SNAPSHOT).flush({ configuracao: { etapas: [{}] } });

    expect(await leitura).toBe('configuracaoInvalida');
  });

  it('aceita lista de etapas vazia como ausência de etapa do ENEM', async () => {
    const leitura = lerEtapaDoEnemPublicada(api, PROCESSO_ID, processo());
    controller.expectOne(ROTA_SNAPSHOT).flush({ configuracao: { etapas: [] } });

    expect(await leitura).toBeNull();
  });

  it('reconhece rascunho sem consultar a publicação', async () => {
    const rascunho = processo({ status: SituacaoDoProcessoSeletivoCodigo.RASCUNHO });
    const leitura = lerEtapaDoEnemPublicada(api, PROCESSO_ID, rascunho);

    controller.expectNone(ROTA_SNAPSHOT);
    expect(await leitura).toBe('rascunho');
  });
});
