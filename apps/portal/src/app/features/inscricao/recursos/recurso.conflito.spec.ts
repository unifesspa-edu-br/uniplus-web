import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  type RecursoDaInscricaoDto,
  type RecursoDto,
} from '@uniplus/shared-data/selecao';
import {
  BUSCA_DE_CEP,
  BUSCA_DE_MUNICIPIOS,
  LEITURA_DE_MUNICIPIO_POR_CODIGO,
} from '@uniplus/shared-ui/components';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';
import { EnvioDoRecurso } from './envio-do-recurso';
import { RecursoPage } from './recurso.page';

it('mantém o texto digitado após resposta 412 e releitura do recurso', async () => {
  TestBed.configureTestingModule({
    imports: [RecursoPage],
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: 'http://api.teste' },
      { provide: BUSCA_DE_CEP, useValue: vi.fn() },
      { provide: BUSCA_DE_MUNICIPIOS, useValue: vi.fn() },
      { provide: LEITURA_DE_MUNICIPIO_POR_CODIGO, useValue: vi.fn() },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const lista = 'http://api.teste/api/selecao/processos-seletivos/processo/inscricao/recursos';
  const recurso = `${lista}/prazo`;
  const situacao = {
    prazoDeRecursoId: 'prazo',
    podeApresentar: false,
    podeAlterar: true,
    recurso: {
      versaoAtual: 1,
      apresentadoEm: '2026-12-20T15:30:00Z',
      ultimaVersaoEm: '2026-12-20T15:30:00Z',
    },
    impedimento: null,
    decisoesContestaveis: [],
    resultado: {
      tipoCodigo: 'CLASSIFICACAO',
      tipoNome: 'Resultado',
      ciclo: null,
      publicadoEm: '2026-12-20T12:00:00Z',
    },
    prazo: {
      inicioDaAdmissao: '2026-12-20T12:00:00Z',
      inicioDaContagem: '2026-12-20T12:00:00Z',
      encerraEm: '2027-01-01T12:00:00Z',
    },
  } satisfies RecursoDaInscricaoDto;
  const gravado = {
    prazoDeRecursoId: 'prazo',
    versao: 1,
    apresentadaEm: '2026-12-20T15:30:00Z',
    podeAlterar: true,
    decisoes: [],
    respostas: {},
    grupos: {},
    aceites: [],
    documentos: [],
  } satisfies RecursoDto;
  const tela = TestBed.createComponent(RecursoPage);
  tela.componentRef.setInput('processoId', 'processo');
  tela.componentRef.setInput('prazoId', 'prazo');
  tela.detectChanges();
  http.expectOne(lista).flush([situacao]);
  http.expectOne(recurso).flush(gravado, { headers: new HttpHeaders({ ETag: '"v1"' }) });
  http.expectOne(`${recurso}/formulario`).flush({
    formulario: FORMULARIO_DE_INSCRICAO_MOCK,
    documentosAceitos: [],
    documentosNaoAceitos: [],
    documentos: [],
  });
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  const campo = elemento.querySelector<HTMLInputElement>('input:not([type="file"])');
  if (!campo) throw new Error('O campo não apareceu.');
  campo.value = 'Texto preservado';
  campo.dispatchEvent(new Event('input'));
  const envio = tela.debugElement.injector.get(EnvioDoRecurso);
  const envioPendente = envio.enviar({
    simulacao: { respostas: {} },
    termosAceitos: [],
    decisoesMarcadas: [],
  });
  http.expectOne(recurso).flush(
    {
      title: 'Versão anterior',
      status: 412,
      code: 'versao_anterior',
      detail: 'Recurso atualizado.',
    },
    { status: 412, statusText: 'Precondition Failed' },
  );
  await envioPendente;
  tela.detectChanges();
  const botao = [...elemento.querySelectorAll('button')].find((b) =>
    b.textContent?.includes('Carregar a última versão'),
  );
  expect(botao).toBeTruthy();
  botao?.click();
  http.expectOne(lista).flush([situacao]);
  http
    .expectOne(recurso)
    .flush({ ...gravado, versao: 2 }, { headers: new HttpHeaders({ ETag: '"v2"' }) });
  http.expectOne(`${recurso}/formulario`).flush(null, { status: 500, statusText: 'Erro' });
  await tela.whenStable();
  tela.detectChanges();
  expect(envio.conflito()).toBe(true);
  expect(elemento.textContent).toContain('Não foi possível carregar a última versão');
  botao?.click();
  http.expectOne(lista).flush([situacao]);
  http
    .expectOne(recurso)
    .flush({ ...gravado, versao: 2 }, { headers: new HttpHeaders({ ETag: '"v2"' }) });
  http.expectOne(`${recurso}/formulario`).flush({
    formulario: FORMULARIO_DE_INSCRICAO_MOCK,
    documentosAceitos: [],
    documentosNaoAceitos: [],
    documentos: [],
  });
  await tela.whenStable();
  tela.detectChanges();
  expect(elemento.querySelector<HTMLInputElement>('input:not([type="file"])')?.value).toBe(
    'Texto preservado',
  );
  expect(elemento.textContent).toContain('versão mais nova enviada');
  expect(elemento.textContent).not.toContain('A lista de documentos foi alterada.');
  expect(envio.conflito()).toBe(false);
  http.verify();
});
