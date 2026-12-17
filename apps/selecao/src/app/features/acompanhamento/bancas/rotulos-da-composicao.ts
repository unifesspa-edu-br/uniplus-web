import { FuncaoNaBancaCodigo, TitularidadeNaBancaCodigo } from '@uniplus/shared-data/selecao';
import type { UiSelectOption } from '@uniplus/shared-ui/components';

/**
 * Os nomes das opções de titularidade e de função ao incluir alguém. A API devolve o rótulo de
 * quem já está na composição, mas não o oferece para escolher; enquanto não o oferecer, estes
 * mapas cobrem todos os códigos do contrato, e a compilação quebra se a API criar um código novo.
 */
export const ROTULO_DA_TITULARIDADE: Readonly<Record<TitularidadeNaBancaCodigo, string>> = {
  [TitularidadeNaBancaCodigo.TITULAR]: 'Titular',
  [TitularidadeNaBancaCodigo.SUPLENTE]: 'Suplente',
};

export const ROTULO_DA_FUNCAO: Readonly<Record<FuncaoNaBancaCodigo, string>> = {
  [FuncaoNaBancaCodigo.PRESIDENCIA]: 'Presidência',
  [FuncaoNaBancaCodigo.VICE_PRESIDENCIA]: 'Vice-presidência',
  [FuncaoNaBancaCodigo.INTEGRANTE]: 'Integrante',
};

function opcoesDe<C extends string>(
  rotulos: Readonly<Record<C, string>>,
): readonly UiSelectOption<C>[] {
  return (Object.keys(rotulos) as C[]).map((value) => ({ value, label: rotulos[value] }));
}

export const OPCOES_DE_TITULARIDADE = opcoesDe(ROTULO_DA_TITULARIDADE);
export const OPCOES_DE_FUNCAO = opcoesDe(ROTULO_DA_FUNCAO);
