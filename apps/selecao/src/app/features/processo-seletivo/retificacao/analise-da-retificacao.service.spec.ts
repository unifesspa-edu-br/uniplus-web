import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { describe, expect, it } from 'vitest';
import { AnaliseDaRetificacao } from './analise-da-retificacao.service';
import {
  documentoDaVersao,
  provedoresDeLeitura,
  rotaDoProcesso,
  PROCESSO_ID,
} from './retificacao.testing';

describe('conferência da retificação', () => {
  it('associa o resultado ao corpo e à versão consultados', async () => {
    TestBed.configureTestingModule({ providers: [...provedoresDeLeitura, AnaliseDaRetificacao] });
    const analise = TestBed.inject(AnaliseDaRetificacao);
    const http = TestBed.inject(HttpTestingController);
    const pedido = { configuracao: documentoDaVersao('Fictício'), ciclosNovos: [] };
    const resposta = analise.conferir(PROCESSO_ID, pedido, '"v3"');
    responderAnaliseComCabecalhos(http);
    await resposta;
    verificarValidadeDaAnalise(analise, pedido);
    http.verify();
  });
});

function verificarValidadeDaAnalise(
  analise: AnaliseDaRetificacao,
  pedido: { configuracao: ReturnType<typeof documentoDaVersao>; ciclosNovos: never[] },
): void {
  expect(analise.valida(PROCESSO_ID, pedido, '"v3"')).toBe(true);
  expect(
    analise.valida(PROCESSO_ID, { ...pedido, configuracao: documentoDaVersao('Outro') }, '"v3"'),
  ).toBe(false);
  expect(analise.valida(PROCESSO_ID, pedido, '"v4"')).toBe(false);
  expect(
    analise.valida(PROCESSO_ID, { ...pedido, ato: { tipoAtoCodigo: 'PORTARIA' } }, '"v3"'),
  ).toBe(false);
}

function responderAnaliseComCabecalhos(http: HttpTestingController): void {
  const requisicao = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes/analise`);
  expect(requisicao.request.headers.get('If-Match')).toBe('"v3"');
  expect(requisicao.request.headers.has('Idempotency-Key')).toBe(false);
  requisicao.flush({
    partesAlteradas: [{ codigo: 'datas', nome: 'Datas', ponteiro: '/datas' }],
    errors: [],
  });
}
