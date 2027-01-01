import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
  apiResultInterceptor,
  buildVendorMimeAccept,
  isApiOk,
} from '@uniplus/shared-core/http';
import { FormaDeEntregaDoArquivoCodigo } from './cadastro-aberto.contrato';
import { ReexamesDeRecursoApi } from './reexames-de-recurso.api';
import { reexameAbertoRequest } from './reexames-de-recurso.request';
import { SELECAO_BASE_PATH } from './tokens';

const LOCAL = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };
const BASE = '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b/reexames-de-recurso';

describe('reexames de recurso', () => {
  let http: HttpTestingController;
  let api: ReexamesDeRecursoApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ReexamesDeRecursoApi);
  });

  afterEach(() => http.verify());

  it('o reexame aberto pede a rota do recurso e o tipo de conteúdo próprio', () => {
    const aberto = reexameAbertoRequest('', LOCAL, 'r1');

    expect(aberto.url).toBe(`${BASE}/r1`);
    expect(aberto.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'reexame-de-recurso-aberto',
      version: 1,
    });
    expect(aberto.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });

  it('pede o acesso ao arquivo reenviado com a forma de entrega e trata a recusa na chamada', async () => {
    const pedido = {
      recursoId: 'r1',
      arquivoId: 'a1',
      forma: FormaDeEntregaDoArquivoCodigo.PARA_VER,
    };
    const resposta = firstValueFrom(api.obterAcessoAoArquivo(LOCAL, pedido));

    const enviado = http.expectOne(`${BASE}/r1/arquivos/a1/acesso?forma=PARA_VER`);

    expect(enviado.request.method).toBe('GET');
    expect(enviado.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('acesso-arquivo-da-avaliacao', 1),
    );
    expect(enviado.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    enviado.flush({ url: 'https://armazenamento.invalid/a1', expiraEm: '' });
    expect(isApiOk(await resposta)).toBe(true);
  });
});
