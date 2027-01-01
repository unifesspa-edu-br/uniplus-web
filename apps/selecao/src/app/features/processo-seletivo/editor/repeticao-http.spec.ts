import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { ProcessosSeletivosApi, SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProcessoSeletivoPage } from '../processo-seletivo.page';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from '../processo-seletivo.page.testing';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
  ROTA_TAXA,
} from '../wizard/passos/pagamento/pagamento.testing';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { COM_CRONOGRAMA } from '../wizard/shared/hidratacao.testing';
import { RepeticaoDaGravacao } from './repeticao-da-gravacao.service';

describe('Repetição com a API', () => {
  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...PAGE_PROVIDERS,
        ProcessosSeletivosApi,
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    semVocabulariosDaRegraDaPagina();
    await TestBed.compileComponents();
  });

  it('envia apenas o pedido original e a releitura', async () => {
    const fixture = TestBed.createComponent(ProcessoSeletivoPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(ROTA_FUNDAMENTOS).flush(CATALOGO);
    fixture.componentInstance.store.processoSeletivoId.set(PROCESSO_ID);
    const injetor = fixture.debugElement.injector;
    const envio = injetor.get(CadastroInicial).definirTaxaInscricao(PROCESSO_ID, { cobra: false });
    const original = http.expectOne(ROTA_TAXA);
    original.error(new ProgressEvent('error'));
    await envio;
    const repeticao = injetor.get(RepeticaoDaGravacao).repetirGravacao();
    const repetido = http.expectOne(ROTA_TAXA);
    expect(repetido.request.body).toEqual(original.request.body);
    expect(repetido.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      original.request.headers.get('Idempotency-Key'),
    );
    http.expectNone(() => true);
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    const leitura = http.expectOne(ROTA_TAXA.replace('/taxa-inscricao', ''));
    expect(leitura.request.method).toBe('GET');
    http.expectNone(() => true);
    leitura.flush(COM_CRONOGRAMA);
    await repeticao;
    http.verify();
  });
});
