import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { TEXTO_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS } from '../../shared/motivo-da-indisponibilidade/texto-do-carregamento-dos-catalogos-de-regras';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import {
  comRegrasDeEliminacao,
  fixture,
  montarEliminacao,
  prepararClassificacaoLocal,
} from './eliminacao.testing';

const raiz = (): HTMLElement => fixture.nativeElement as HTMLElement;
const seletor = (): HTMLSelectElement | null =>
  raiz().querySelector<HTMLSelectElement>('#elim-regra-0');
const descricao = (): string =>
  (seletor()?.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter((id) => id !== '')
    .map((id) => raiz().querySelector(`[id="${id}"]`)?.textContent?.trim() ?? `sem ${id}`)
    .join(' ');

describe('Eliminação enquanto as regras carregam', () => {
  montarEliminacao();

  it('para o seletor com o motivo ligado a ele e o libera quando as regras chegam', () => {
    prepararClassificacaoLocal();
    comRegrasDeEliminacao('ELIMINACAO_AUSENCIA_NA_ETAPA');
    const { carregando } = TestBed.inject(CatalogosDeClassificacao).eliminacao;
    carregando.set(true);
    fixture.detectChanges();

    expect(seletor()?.disabled).toBe(true);
    expect(descricao()).toBe(TEXTO_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS);

    carregando.set(false);
    fixture.detectChanges();

    expect(seletor()?.disabled).toBe(false);
    expect(descricao()).toBe('');
  });
});
