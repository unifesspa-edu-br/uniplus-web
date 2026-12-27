import type { ValidatorFn } from '@angular/forms';
import { erroDaJustificativa } from './justificativa';

// Os limites do preenchimento do parecer, os mesmos que a API cobra.

/** Caracteres de cada texto do parecer: o de um documento não aceito e o do aceite. */
export const TAMANHO_MAXIMO_DO_TEXTO = 2000;

export const justificativaDoParecer: ValidatorFn = (controle) =>
  erroDaJustificativa(String(controle.value ?? ''), TAMANHO_MAXIMO_DO_TEXTO)
    ? { justificativaInvalida: true }
    : null;

/** Caracteres de cada item do edital indicado. */
export const TAMANHO_DO_ITEM_DO_EDITAL = 20;

const TAMANHO_EM_TEXTO = TAMANHO_MAXIMO_DO_TEXTO.toLocaleString('pt-BR');

export function erroDoTexto(texto: string, falta: string): string {
  const informado = texto.trim();
  if (informado === '') return falta;
  return informado.length > TAMANHO_MAXIMO_DO_TEXTO
    ? `O texto pode ter no máximo ${TAMANHO_EM_TEXTO} caracteres.`
    : '';
}

/** Só os campos com erro escrito. */
export function preenchidos<T extends string>(
  erros: Record<T, string>,
): Readonly<Partial<Record<T, string>>> {
  const comTexto = Object.entries<string>(erros).filter(([, texto]) => texto !== '');
  return Object.fromEntries(comTexto) as Partial<Record<T, string>>;
}

export function erroDoMotivo(motivoId: string, oferecidos: ReadonlySet<string>): string {
  return oferecidos.has(motivoId) ? '' : 'Escolha o motivo.';
}

export function erroDosItens(itemRecusado: boolean): string {
  return itemRecusado ? 'Corrija ou apague o item recusado antes de registrar.' : '';
}
