import { TestBed } from '@angular/core/testing';
import { InscricoesApi, SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import { NEVER, of } from 'rxjs';
import { vi } from 'vitest';

import {
  AgendamentosService,
  PRAZO_DA_CONSULTA_EM_MS,
  type AgendaDaPessoa,
} from './agendamentos.service';

const enviada = (processo: string) => ({
  processoSeletivoId: processo,
  nomeDoProcesso: `Processo ${processo.toUpperCase()}`,
  situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA },
});

function consultar(api: Partial<Record<keyof InscricoesApi, unknown>>) {
  TestBed.configureTestingModule({
    providers: [AgendamentosService, { provide: InscricoesApi, useValue: api }],
  });
  const respostas: (AgendaDaPessoa | null)[] = [];
  repetir(respostas);
  return respostas;
}

function repetir(respostas: (AgendaDaPessoa | null)[]): void {
  TestBed.inject(AgendamentosService)
    .consultar()
    .subscribe((agenda) => respostas.push(agenda));
}

const sessao = (etapa: string, inicio: string) => ({
  nomeDaEtapa: etapa,
  inicio,
  termino: inicio,
  forma: { codigo: 'PRESENCIAL', rotulo: 'Presencial' },
});
const PRIMEIRA = sessao('Heteroidentificação', '2027-02-01T12:00:00+00:00');
const SEGUNDA = sessao('Avaliação biopsicossocial', '2027-02-02T12:00:00+00:00');
const FALHA = { ok: false, status: 500, problem: { status: 500, code: 'uniplus.erro_interno' } };

describe('consulta dos agendamentos sem resposta', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('o processo que nunca responde vira falha dele ao fim do prazo', () => {
    const respostas = consultar({
      minhas: () => of({ ok: true, data: [enviada('a'), enviada('b')] }),
      sessoesDaBanca: (id: string) => (id === 'a' ? of({ ok: true, data: [] }) : NEVER),
    });

    vi.advanceTimersByTime(PRAZO_DA_CONSULTA_EM_MS - 1);
    expect(respostas).toEqual([]);
    vi.advanceTimersByTime(1);

    expect(respostas).toEqual([{ sessoes: [], processosSemResposta: ['Processo B'] }]);
  });

  it('a lista de inscrições que nunca chega vira falha da consulta', () => {
    const respostas = consultar({ minhas: () => NEVER });

    vi.advanceTimersByTime(PRAZO_DA_CONSULTA_EM_MS);

    expect(respostas).toEqual([null]);
  });
});

describe('o que a consulta anterior deixa na agenda', () => {
  it('a recusa da lista de inscrições tira da agenda o que foi lido', () => {
    const minhas = vi.fn(() => of({ ok: true, data: [enviada('a')] }) as unknown);
    const sessoesDaBanca = () => of({ ok: true, data: [PRIMEIRA] });
    const respostas = consultar({ minhas, sessoesDaBanca });

    minhas.mockReturnValue(of({ ok: false, status: 403, problem: { status: 403 } }));
    repetir(respostas);

    expect(respostas.at(-1)).toEqual({ sessoes: [], processosSemResposta: [], recusada: true });
  });

  it('o processo que saiu da lista não volta com o que foi lido antes', () => {
    const minhas = vi.fn(() => of({ ok: true, data: [enviada('a')] }));
    const sessoesDaBanca = vi.fn(() => of({ ok: true, data: [PRIMEIRA] }) as unknown);
    const respostas = consultar({ minhas, sessoesDaBanca });

    minhas.mockReturnValue(of({ ok: true, data: [] }));
    repetir(respostas);
    minhas.mockReturnValue(of({ ok: true, data: [enviada('a')] }));
    sessoesDaBanca.mockReturnValue(of(FALHA));
    repetir(respostas);

    expect(respostas.at(-1)).toEqual({ sessoes: [], processosSemResposta: ['Processo A'] });
  });

  it('cada sessão mantém a identidade quando o horário ou a ordem da resposta mudam', () => {
    const sessoesDaBanca = vi.fn(() => of({ ok: true, data: [PRIMEIRA, SEGUNDA] }));
    const respostas = consultar({
      minhas: () => of({ ok: true, data: [enviada('a')] }),
      sessoesDaBanca,
    });

    const adiada = sessao('Heteroidentificação', '2027-02-01T15:00:00+00:00');
    sessoesDaBanca.mockReturnValue(of({ ok: true, data: [SEGUNDA, adiada] }));
    repetir(respostas);

    const chaves = respostas.map((agenda) => agenda?.sessoes.map(({ chave }) => chave));
    expect(chaves[1]).toEqual(chaves[0]);
  });
});
