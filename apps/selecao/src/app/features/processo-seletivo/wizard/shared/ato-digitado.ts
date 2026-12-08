import { computed } from '@angular/core';
import type { ProcessoSeletivoStore } from '../processo-seletivo.store';
import type { WizardDraft } from '../processo-seletivo.models';
import { anexoNaoGuardado } from './anexos-do-edital/reconciliar-anexos';

/** O que o passo Revisão reúne para o `POST …/publicacao`, vivo só na memória da página. */
export type DadosDoAto = WizardDraft['publicacao'];

export function atoDigitadoPendente(store: ProcessoSeletivoStore) {
  return computed(
    () => !store.processoForaDeRascunho() && temAtoDigitado(store.draft().publicacao),
  );
}

/**
 * Há algo a perder ao sair da página: um campo do ato ou alteração de anexo ainda não guardada.
 */
export function temAtoDigitado(publicacao: DadosDoAto): boolean {
  const { ato, anexos, ...resto } = publicacao;
  return (
    [...Object.values(resto), ...Object.values(ato)].some((valor) => valor.trim() !== '') ||
    anexos.some(anexoNaoGuardado)
  );
}
