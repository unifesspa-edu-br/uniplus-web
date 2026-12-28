import { rotaDoAcompanhamento } from '../../processo/aba-do-processo';

/** O endereço da tela dos recursos do processo que aguardam banca. */
export function rotaDaTelaDosRecursos(processoId: string): string[] {
  return [...rotaDoAcompanhamento(processoId), 'recursos-sem-banca'];
}
