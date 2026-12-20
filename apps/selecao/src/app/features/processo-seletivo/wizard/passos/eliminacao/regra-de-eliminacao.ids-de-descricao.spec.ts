import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import {
  RESOLUCAO,
  controller,
  fixture,
  linhaDoCadastro,
  montarEliminacao,
  prepararClassificacaoLocal,
  store,
} from './eliminacao.testing';

const CORTE_EM_AREA = {
  regraCodigo: 'ELIMINACAO_CORTE_EM_AREA',
  regraVersao: 'v1',
  etapaRef: '',
  notaMinima: '',
  minimo: '450',
  areaCodigo: 'REDACAO',
};

const AUSENCIA_NA_ETAPA = {
  regraCodigo: 'ELIMINACAO_AUSENCIA_NA_ETAPA',
  regraVersao: '1.0',
  etapaRef: 'etapa-1',
  notaMinima: '',
  minimo: '',
  areaCodigo: '',
};

function comCadastroLido(corte: number | null): void {
  prepararClassificacaoLocal();
  store.patchObjectSection('classificacao', {
    baseadoEmEnem: true,
    resolucaoPesoAreaEnem: RESOLUCAO,
    regrasEliminacao: [CORTE_EM_AREA],
  });
  TestBed.inject(CatalogosDeClassificacao).garantirPesosAreaEnem(0);
  controller
    .expectOne((requisicao) => requisicao.url.endsWith('/api/configuracao/pesos-area-enem'))
    .flush([
      {
        ...linhaDoCadastro(1),
        areas: [{ codigo: 'REDACAO', rotulo: 'Redação', peso: 1, corte }],
      },
    ]);
  controller
    .expectOne((requisicao) => requisicao.url.endsWith('/api/configuracao/pesos-area-enem/areas'))
    .flush([{ codigo: 'REDACAO', rotulo: 'Redação' }]);
  fixture.detectChanges();
}

function comQuadroIndisponivel(): void {
  prepararClassificacaoLocal();
  store.patchObjectSection('classificacao', {
    baseadoEmEnem: true,
    resolucaoPesoAreaEnem: RESOLUCAO,
    regrasEliminacao: [CORTE_EM_AREA],
  });
  fixture.detectChanges();
}

function comRecusaEm(campo: 'area' | 'minimo' | 'etapa'): void {
  store.classificacao.recusasPorCampoDaEliminacao.set(new Map([[`0.${campo}`, 'Recusado.']]));
  fixture.detectChanges();
}

function descritoPor(id: string): string | null {
  const campo = (fixture.nativeElement as HTMLElement).querySelector(`#${id}`);
  expect(campo).not.toBeNull();
  return campo?.getAttribute('aria-describedby') ?? null;
}

describe('regra de eliminação: ids que descrevem os campos', () => {
  montarEliminacao();

  it('descreve a área pela dica enquanto o quadro da resolução não está disponível', () => {
    comQuadroIndisponivel();
    expect(descritoPor('elim-area-0')).toBe('elim-area-dica-0');
  });

  it('descreve a área primeiro pela recusa e depois pela dica do quadro indisponível', () => {
    comQuadroIndisponivel();
    comRecusaEm('area');
    expect(descritoPor('elim-area-0')).toBe('elim-area-erro-0 elim-area-dica-0');
  });

  it('não descreve a área com o quadro lido e sem recusa, e a descreve só pela recusa quando há', () => {
    comCadastroLido(null);
    expect(descritoPor('elim-area-0')).toBeNull();
    comRecusaEm('area');
    expect(descritoPor('elim-area-0')).toBe('elim-area-erro-0');
  });

  it('descreve o mínimo pela dica do corte do quadro', () => {
    comCadastroLido(450);
    expect(descritoPor('elim-minimo-0')).toBe('elim-minimo-dica-0');
  });

  it('descreve o mínimo primeiro pela recusa e depois pela dica do corte', () => {
    comCadastroLido(450);
    comRecusaEm('minimo');
    expect(descritoPor('elim-minimo-0')).toBe('elim-minimo-erro-0 elim-minimo-dica-0');
  });

  it('não descreve o mínimo sem corte e sem recusa, e o descreve só pela recusa quando há', () => {
    comCadastroLido(null);
    expect(descritoPor('elim-minimo-0')).toBeNull();
    comRecusaEm('minimo');
    expect(descritoPor('elim-minimo-0')).toBe('elim-minimo-erro-0');
  });

  it('descreve a etapa só pela recusa, e não a descreve sem ela', () => {
    prepararClassificacaoLocal();
    store.patchObjectSection('classificacao', { regrasEliminacao: [AUSENCIA_NA_ETAPA] });
    fixture.detectChanges();
    expect(descritoPor('elim-etapa-0')).toBeNull();
    comRecusaEm('etapa');
    expect(descritoPor('elim-etapa-0')).toBe('elim-etapa-erro-0');
  });
});
