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
  TestBed.inject(AgendamentosService)
    .consultar()
    .subscribe((agenda) => respostas.push(agenda));
  return respostas;
}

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
