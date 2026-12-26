import { HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
  apiResultInterceptor,
} from '@uniplus/shared-core/http';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PareceresDaClassificacaoApi } from './pareceres-da-classificacao.api';
import type { FiltroDosPareceres } from './pareceres-da-classificacao.contrato';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const LOCAL = { processoId: 'p', faseId: 'f', bancaId: 'b' };
const ROTA = `${BASE}/api/selecao/processos-seletivos/p/fases/f/bancas/b/pareceres-da-classificacao`;
const PEDIDO = {
  calculoId: 'calculo',
  motivoId: 'motivo',
  inscricaoIds: ['a'],
  itensDescumpridos: ['3.8'],
  textoComplementar: 'Faltou à prova.',
};
const FILTRO: FiltroDosPareceres = {
  sentido: 'FAVORAVEL',
  situacaoDoParecer: 'PENDENTE',
  grupoDeCausas: null,
};
const PARAMETROS =
  'calculoId=calculo&sentido=FAVORAVEL&situacaoDoParecer=PENDENTE&cursor=proximo&direction=next';
const TIPO_DOS_IDENTIFICADORES = { resource: 'identificador-da-inscricao-com-parecer', version: 1 };

describe('PareceresDaClassificacaoApi', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('envia o pedido à banca, no tipo de mídia do parecer e com o contexto recebido', async () => {
    const contexto = new HttpContext().set(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, true);
    const resposta = firstValueFrom(
      TestBed.inject(PareceresDaClassificacaoApi).emitir(LOCAL, PEDIDO, contexto),
    );
    const req = http.expectOne(ROTA);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(PEDIDO);
    expect(req.request.context.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'parecer-da-classificacao',
      version: 1,
    });
    expect(req.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    req.flush({ quantidadeDePareceres: 1, decididoEm: '2026-12-23T12:00:00Z' });
    await expect(resposta).resolves.toMatchObject({ ok: true });
  });

  it('lê as inscrições do filtro, mil por página, a partir do cursor recebido', async () => {
    const consulta = { calculoId: 'calculo', filtro: FILTRO };
    const resposta = firstValueFrom(
      TestBed.inject(PareceresDaClassificacaoApi).identificadores(LOCAL, consulta, 'proximo'),
    );
    const req = http.expectOne((pedido) => pedido.url === `${ROTA}/identificadores`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.toString()).toBe(PARAMETROS);
    expect(req.request.context.get(VENDOR_MIME_TOKEN)).toEqual(TIPO_DOS_IDENTIFICADORES);
    req.flush([{ inscricaoId: 'a', numeroInscricao: '2027-001' }]);
    await expect(resposta).resolves.toMatchObject({ ok: true });
  });
});
