import {
  ConsequenciaDoDescumprimentoCodigo,
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { expect } from 'vitest';
import type { ProcessoSeletivoStore } from '../../processo-seletivo.store';

export function conferirConsequenciaNaEdicaoEConsulta(
  store: ProcessoSeletivoStore,
  detectar: () => void,
  nativo: HTMLElement,
  seletor: () => HTMLSelectElement | null,
): void {
  expect(seletor()?.value).toBe(ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO);
  conferirSuspensao(store, detectar, seletor);
  publicarProcesso(store);
  detectar();
  expect(nativo.textContent).toContain('Consequência da ausência: Rótulo preservado');
}

export function publicarProcesso(store: ProcessoSeletivoStore): void {
  store.remoteSnapshot.set({
    situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
  } as unknown as ProcessoSeletivoDto);
}

function conferirSuspensao(
  store: ProcessoSeletivoStore,
  detectar: () => void,
  seletor: () => HTMLSelectElement | null,
): void {
  store.salvando.set(true);
  detectar();
  expect(seletor()?.disabled).toBe(true);
  expect(seletor()?.value).toBe(ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO);
  store.salvando.set(false);
}
