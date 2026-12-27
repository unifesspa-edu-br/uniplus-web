import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { LEITURA_DE_MUNICIPIO_POR_CODIGO } from '@uniplus/shared-ui/components';
import { LeituraDoRecurso } from './leitura-do-recurso';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';

describe('leitura do recurso', () => {
  it('descarta documentos ao reler em modo de consulta e mantém a partida', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://api.teste' },
        { provide: LEITURA_DE_MUNICIPIO_POR_CODIGO, useValue: () => null },
        LeituraDoRecurso,
      ],
    });
    const leitura = TestBed.inject(LeituraDoRecurso);
    const http = TestBed.inject(HttpTestingController);
    const url = 'http://api.teste/api/selecao/processos-seletivos/processo/inscricao/recursos';
    const situacao = {
      prazoDeRecursoId: 'prazo',
      podeApresentar: true,
      podeAlterar: false,
      recurso: null,
      decisoesContestaveis: [],
      impedimento: null,
      prazo: { encerraEm: '2099-01-01T00:00:00Z' },
    };
    leitura.carregar({ processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' });
    http.expectOne(url).flush([situacao]);
    http.expectOne(`${url}/prazo/formulario`).flush({
      formulario: FORMULARIO_DE_INSCRICAO_MOCK,
      documentosAceitos: [],
      documentosNaoAceitos: [],
      documentos: [],
    });
    const partida = leitura.partida();
    expect(partida).not.toBeNull();
    expect(leitura.documentos()).not.toBeNull();
    const releitura = leitura.relerGravado();
    http.expectOne(url).flush([{ ...situacao, podeApresentar: false }]);
    expect(await releitura).toBe(true);
    expect(leitura.modo()).toBe('soLeitura');
    expect(leitura.documentos()).toBeNull();
    expect(leitura.partida()).toBe(partida);
    http.expectNone(`${url}/prazo/formulario`);
    http.verify();
  });

  it('mantém os documentos e a partida quando o prazo é recusado sem releitura', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://api.teste' },
        { provide: LEITURA_DE_MUNICIPIO_POR_CODIGO, useValue: () => null },
        LeituraDoRecurso,
      ],
    });
    const leitura = TestBed.inject(LeituraDoRecurso);
    const http = TestBed.inject(HttpTestingController);
    const url = 'http://api.teste/api/selecao/processos-seletivos/processo/inscricao/recursos';
    leitura.carregar({ processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' });
    http.expectOne(url).flush([
      {
        prazoDeRecursoId: 'prazo',
        podeApresentar: true,
        podeAlterar: false,
        recurso: null,
        decisoesContestaveis: [],
        impedimento: null,
        prazo: { encerraEm: '2099-01-01T00:00:00Z' },
      },
    ]);
    http.expectOne(`${url}/prazo/formulario`).flush({
      formulario: FORMULARIO_DE_INSCRICAO_MOCK,
      documentosAceitos: [],
      documentosNaoAceitos: [],
      documentos: [],
    });
    const documentos = leitura.documentos();
    const partida = leitura.partida();
    expect(documentos).not.toBeNull();
    expect(partida).not.toBeNull();
    leitura.encerrarPrazo();
    expect(leitura.modo()).toBe('soLeitura');
    expect(leitura.documentos()).toBe(documentos);
    expect(leitura.partida()).toBe(partida);
    http.verify();
  });
  it('mostra falha ao não encontrar o prazo e permite repetir a leitura', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://api.teste' },
        { provide: LEITURA_DE_MUNICIPIO_POR_CODIGO, useValue: () => null },
        LeituraDoRecurso,
      ],
    });
    const leitura = TestBed.inject(LeituraDoRecurso);
    const http = TestBed.inject(HttpTestingController);
    const url = 'http://api.teste/api/selecao/processos-seletivos/processo/inscricao/recursos';
    leitura.carregar({ processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' });
    http.expectOne(url).flush([]);
    expect(leitura.estado()).toBe('falha');
    leitura.tentarDeNovo();
    http.expectOne(url).flush([]);
    expect(leitura.falha()?.definitiva).toBe(true);
    http.verify();
  });
});
