import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import { PublicacaoDoProcessoApi } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { OPERACOES_DE_PUBLICACAO } from './operacoes-de-publicacao';
import { ProntidaoDaPublicacao } from './prontidao-da-publicacao.service';
import { PROVIDERS_DA_PUBLICACAO } from './providers-da-publicacao';
import { ConferenciaDaPublicacao } from './servicos/conferencia-da-publicacao.service';
import { PublicacaoDoProcesso } from './servicos/publicacao-do-processo.service';

it('usa a API de processo como implementação padrão', () => {
  const api = {};
  TestBed.configureTestingModule({
    providers: [{ provide: PublicacaoDoProcessoApi, useValue: api }],
  });
  expect(TestBed.inject(OPERACOES_DE_PUBLICACAO)).toBe(api);
});

const cabecalhos = new HttpHeaders();
const respostaEstrutural = apiOk(
  { processoSeletivoId: 'p', itens: [], avisos: [] },
  200,
  cabecalhos,
);
const respostaLegal = apiOk(
  { processoSeletivoId: 'p', dataReferencia: '2027-01-01', regras: [], avisos: [] },
  200,
  cabecalhos,
);

function configurarOperacoes() {
  const obterConformidade = vi.fn(() => of(respostaEstrutural));
  const obterConformidadeLegal = vi.fn(() => of(respostaLegal));
  TestBed.configureTestingModule({
    providers: [
      ProntidaoDaPublicacao,
      { provide: OPERACOES_DE_PUBLICACAO, useValue: { obterConformidade, obterConformidadeLegal } },
      { provide: TiposAtoApi, useValue: { listar: () => of(apiOk([], 200, cabecalhos)) } },
    ],
  });
  return { obterConformidade, obterConformidadeLegal };
}

it('usa as operações substituídas para as duas conferências', async () => {
  const { obterConformidade, obterConformidadeLegal } = configurarOperacoes();
  await TestBed.inject(ProntidaoDaPublicacao).carregar('p', '2027-01-01');
  expect(obterConformidade).toHaveBeenCalledWith('p');
  expect(obterConformidadeLegal).toHaveBeenCalledWith('p', '2027-01-01');
});

describe('Provedores da publicação', () => {
  it('reúne os serviços necessários uma única vez', () => {
    expect(new Set(PROVIDERS_DA_PUBLICACAO).size).toBe(PROVIDERS_DA_PUBLICACAO.length);
    expect(PROVIDERS_DA_PUBLICACAO).toContain(ProntidaoDaPublicacao);
    expect(PROVIDERS_DA_PUBLICACAO).toContain(ConferenciaDaPublicacao);
    expect(PROVIDERS_DA_PUBLICACAO).toContain(PublicacaoDoProcesso);
  });
});
