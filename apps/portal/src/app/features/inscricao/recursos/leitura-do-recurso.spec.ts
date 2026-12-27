import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { LEITURA_DE_MUNICIPIO_POR_CODIGO } from '@uniplus/shared-ui/components';
import { LeituraDoRecurso } from './leitura-do-recurso';

describe('leitura do recurso', () => {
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
