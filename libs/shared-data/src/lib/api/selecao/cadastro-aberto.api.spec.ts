import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
  apiResultInterceptor,
  buildVendorMimeAccept,
} from '@uniplus/shared-core/http';
import { FormaDeEntregaDoArquivoCodigo } from './cadastro-aberto.contrato';
import { cadastroAbertoRequest } from './cadastro-aberto.request';
import { CadastrosDaBancaApi } from './cadastros-da-banca.api';
import { SELECAO_BASE_PATH } from './tokens';

const LOCAL = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };
const CADASTRO = '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b/avaliacoes/a1';

describe('leitura do cadastro aberto', () => {
  it('pede a rota do cadastro com o tipo de conteúdo próprio', () => {
    const pedido = cadastroAbertoRequest('', LOCAL, 'a1');

    expect(pedido.url).toBe(CADASTRO);
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'cadastro-da-banca-aberto',
      version: 1,
    });
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });

  it('pede o acesso ao arquivo por GET, sem levar a recusa de acesso a outra página', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const api = TestBed.inject(CadastrosDaBancaApi);
    const resposta = firstValueFrom(
      api.obterAcessoAoArquivo(LOCAL, {
        avaliacaoId: 'a1',
        arquivoId: 'q1',
        forma: FormaDeEntregaDoArquivoCodigo.PARA_VER,
      }),
    );

    const pedido = http.expectOne(`${CADASTRO}/arquivos/q1/acesso?forma=PARA_VER`);
    expect(pedido.request.method).toBe('GET');
    expect(pedido.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    expect(pedido.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('acesso-arquivo-da-avaliacao', 1),
    );
    pedido.flush({ url: 'https://armazenamento.invalid/q1', expiraEm: '2027-02-03T14:35:00Z' });
    expect((await resposta).ok).toBe(true);
    http.verify();
  });
});
