import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ProblemI18nService, type ApiResult } from '@uniplus/shared-core/http';
import { MotivosDoProcessoApi } from '@uniplus/shared-data/selecao';
import { of, Subject, type Observable } from 'rxjs';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { MotivosEscolhidosPeloProcesso } from './motivos-escolhidos-pelo-processo.service';

const FALHA_NO_PRIMEIRO = (processo: string) =>
  of(
    processo === 'primeiro'
      ? { ok: false as const, problem: { title: 'Falha informada pela API' } }
      : { ok: true as const, data: [] },
  );

const aguardar = (): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, 0));

function montar(listar: (processo: string) => Observable<unknown> = FALHA_NO_PRIMEIRO) {
  const processoSeletivoId = signal<string | null>('primeiro');
  TestBed.configureTestingModule({
    providers: [
      MotivosEscolhidosPeloProcesso,
      { provide: ProcessoSeletivoStore, useValue: { processoSeletivoId, geracao: signal(1) } },
      { provide: MotivosDoProcessoApi, useValue: { listar } },
      { provide: ProblemI18nService, useValue: { resolve: (p: { title: string }) => p } },
    ],
  });
  return { servico: TestBed.inject(MotivosEscolhidosPeloProcesso), processoSeletivoId };
}

describe('motivos escolhidos pelo processo', () => {
  it('não leva a falha de um processo para o outro', async () => {
    const { servico, processoSeletivoId } = montar();
    servico.carregar();
    await aguardar();
    expect(servico.situacao()).toBe('falhou');

    processoSeletivoId.set('segundo');
    servico.carregar();

    expect(servico.falha()).toBeNull();
    expect(servico.situacao()).toBe('lendo');
  });

  it('só libera quem pediu a leitura substituída quando a mais recente chega', async () => {
    const respostas: Subject<ApiResult<readonly never[]>>[] = [];
    const { servico } = montar(() => {
      respostas.push(new Subject());
      return respostas[respostas.length - 1];
    });
    let primeiraTerminou = false;
    void servico.reler().then(() => (primeiraTerminou = true));
    void servico.reler();

    respostas[0].next({ ok: true, data: [] } as unknown as ApiResult<readonly never[]>);
    respostas[0].complete();
    await aguardar();

    expect(primeiraTerminou).toBe(false);

    respostas[1].next({ ok: true, data: [] } as unknown as ApiResult<readonly never[]>);
    respostas[1].complete();
    await aguardar();

    expect(primeiraTerminou).toBe(true);
  });
});
