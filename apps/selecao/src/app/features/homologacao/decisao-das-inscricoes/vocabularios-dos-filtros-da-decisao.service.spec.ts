import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { VocabulariosDaApuracaoApi } from '@uniplus/shared-data/selecao';
import { Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import {
  sugestoesDaApuracao,
  situacoesDoParecerNaApuracao,
} from './vocabularios-da-apuracao.testing';
import { VocabulariosDosFiltrosDaDecisao } from './vocabularios-dos-filtros-da-decisao.service';

function preparar() {
  const sugestoes = new Subject<ReturnType<typeof resultadoSugestoes>>();
  const listarSugestoes = vi.fn(() => sugestoes);
  const listarSituacoesDoParecer = vi
    .fn()
    .mockReturnValueOnce(throwError(() => new Error()))
    .mockReturnValueOnce(of(apiOk(situacoesDoParecerNaApuracao, 200, new HttpHeaders())));
  TestBed.configureTestingModule({
    providers: [
      {
        provide: VocabulariosDaApuracaoApi,
        useValue: { listarSugestoes, listarSituacoesDoParecer },
      },
    ],
  });
  return {
    sugestoes,
    listarSugestoes,
    listarSituacoesDoParecer,
    servico: TestBed.inject(VocabulariosDosFiltrosDaDecisao),
  };
}

it('mantém a lista recebida e repete apenas a que falhou', () => {
  const { sugestoes, listarSugestoes, listarSituacoesDoParecer, servico } = preparar();
  expect(servico.carregando()).toBe(true);
  sugestoes.next(resultadoSugestoes());
  expect(servico.sugestoes()[0]).toEqual({
    value: sugestoesDaApuracao[0].codigo,
    label: sugestoesDaApuracao[0].rotulo,
  });
  expect(servico.falhou()).toBe(true);
  servico.repetir();
  expect(servico.falhou()).toBe(false);
  expect(servico.situacoes()).toHaveLength(situacoesDoParecerNaApuracao.length);
  expect(listarSugestoes).toHaveBeenCalledTimes(1);
  expect(listarSituacoesDoParecer).toHaveBeenCalledTimes(2);
});

function resultadoSugestoes() {
  return apiOk(sugestoesDaApuracao, 200, new HttpHeaders());
}
