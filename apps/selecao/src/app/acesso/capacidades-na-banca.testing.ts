import { signal, type Provider } from '@angular/core';

import { SEM_CAPACIDADES, type CapacidadesNaBanca } from './capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso } from './capacidades-na-banca.service';

/** Apoio dos testes das telas que leem as capacidades: o valor muda de um teste para outro. */
export const capacidadesDoTeste = signal<CapacidadesNaBanca>(SEM_CAPACIDADES);

export const CAPACIDADES_DO_TESTE: Provider = {
  provide: CapacidadesNaBancaDoProcesso,
  // Fábrica para cada teste receber o seu objeto: trocar um método não vaza para os seguintes.
  useFactory: () => ({
    pessoaDaSessao: () => 'pessoa-do-teste',
    capacidadesDe: () => ({ estado: 'lida', capacidades: capacidadesDoTeste() }),
    ler: () => Promise.resolve({ estado: 'lida', capacidades: capacidadesDoTeste() }),
  }),
};
