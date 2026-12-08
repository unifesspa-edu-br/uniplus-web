import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import { PrecedenciasFaseApi, TiposDeFaseApi } from '@uniplus/shared-data/configuracao';
import { PUBLICACOES_BASE_PATH, TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { EnvioDoEdital } from '../wizard/shared/envio-do-edital.service';
import { RascunhoImportadoPage } from './rascunho-importado.page';

const base = 'http://localhost/api/selecao/rascunhos-de-processos-seletivos/exemplo';
const lista = () => of(apiOk([], 200, new HttpHeaders()));
const aguardar = () => new Promise((resolve) => setTimeout(resolve, 0));

it('não relê a conformidade ao digitar no ato', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'exemplo' })) } },
      { provide: SELECAO_BASE_PATH, useValue: 'http://localhost' },
      { provide: PUBLICACOES_BASE_PATH, useValue: 'http://localhost' },
      { provide: TiposDeFaseApi, useValue: { listar: lista } },
      { provide: PrecedenciasFaseApi, useValue: { listar: lista } },
      { provide: TiposAtoApi, useValue: { listar: lista } },
      { provide: PermissoesService, useValue: { tem: () => true } },
    ],
  });
  TestBed.overrideComponent(RascunhoImportadoPage, {
    remove: { providers: [EnvioDoEdital] },
    add: {
      providers: [
        {
          provide: EnvioDoEdital,
          useValue: { listarDocumentos: async () => ({ ok: true, data: [] }) },
        },
      ],
    },
  });
  const tela = TestBed.createComponent(RascunhoImportadoPage);
  const http = TestBed.inject(HttpTestingController);
  tela.detectChanges();
  http.expectOne(base).flush(
    {
      formato: 'uniplus.selecao.configuracao',
      versaoFormato: 1,
      identificacao: { nome: 'Seleção de exemplo' },
    },
    { headers: { ETag: '"1"' } },
  );
  tela.detectChanges();
  await aguardar();
  http
    .expectOne(`${base}/conformidade`)
    .flush({ processoSeletivoId: 'exemplo', itens: [], avisos: [] });
  http
    .expectOne(`${base}/conformidade-legal`)
    .flush({ processoSeletivoId: 'exemplo', dataReferencia: null, regras: [], avisos: [] });
  await aguardar();
  tela.detectChanges();
  http
    .expectOne('http://localhost/api/selecao/processos-seletivos/exemplo/edital/anexos')
    .flush([]);
  const campo = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#rev-orgao');
  if (!campo) throw new Error('Campo de órgão não encontrado');
  campo.value = 'A';
  campo.dispatchEvent(new Event('input'));
  expect(tela.debugElement.injector.get(ProcessoSeletivoStore).draft().publicacao.ato.orgao).toBe(
    'A',
  );
  tela.detectChanges();
  await aguardar();
  http.expectNone((pedido) => pedido.url.includes('/conformidade'));
  http.verify();
});
