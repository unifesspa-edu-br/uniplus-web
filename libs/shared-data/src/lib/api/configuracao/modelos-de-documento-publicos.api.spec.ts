import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ModelosDeDocumentoPublicosApi } from './modelos-de-documento-publicos.api';
import { CONFIGURACAO_BASE_PATH } from './tokens';

function configurarTeste(): void {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: CONFIGURACAO_BASE_PATH, useValue: 'http://localhost:5000' },
    ],
  });
}

const MODELO = {
  nome: 'Modelo',
  tipoDeDocumento: { nome: 'Comprovante' },
  codigoDoTipoDeDocumento: 'RESIDENCIA',
  arquivos: [{ formato: { rotulo: 'PDF' } }],
};

describe('ModelosDeDocumentoPublicosApi', () => {
  it('lê o código do tipo na lista pública', async () => {
    configurarTeste();
    const resposta = firstValueFrom(TestBed.inject(ModelosDeDocumentoPublicosApi).listar());
    const http = TestBed.inject(HttpTestingController);
    const req = http.expectOne('http://localhost:5000/api/configuracao/modelos-documento');
    expect(req.request.method).toBe('GET');
    req.flush([MODELO]);
    const resultado = await resposta;
    expect(resultado.ok && resultado.data).toEqual([
      { nome: 'Modelo', codigoDoTipoDeDocumento: 'RESIDENCIA', formatos: ['PDF'] },
    ]);
    http.verify();
  });
});
