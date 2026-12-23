import { codigoComNome } from '@uniplus/shared-utils';
import { atendimentoDasModalidades } from './atendimento-das-modalidades';
import type { CampoAlterado } from './diferencas-das-bancas';

/** As modalidades que o processo oferece na versão publicada e na configuração nova. */
export interface ModalidadesDoProcesso {
  readonly antes: readonly string[];
  readonly depois: readonly string[];
}

export function modalidadesDaBancaNoResumo(
  { antes, depois }: CampoAlterado,
  nomes: ReadonlyMap<string, string>,
  doProcesso: ModalidadesDoProcesso,
): string {
  const textoDeAntes = atendimentoPorExtenso(antes, nomes, doProcesso.antes);
  const textoDeAgora = atendimentoPorExtenso(depois, nomes, doProcesso.depois);
  return `modalidades atendidas: antes, ${textoDeAntes}; agora, ${textoDeAgora}`;
}

/** Quais modalidades são atendidas; a ausência da lista vale como todas. */
export function atendimentoPorExtenso(
  item: unknown,
  nomes: ReadonlyMap<string, string>,
  doProcesso: readonly string[],
): string {
  const modalidades = item as readonly string[] | null | undefined;
  const atendimento = atendimentoDasModalidades(modalidades);
  if (atendimento !== 'algumas') return atendimento;
  const citadas = new Set(modalidades);
  const [unica = ''] = citadas;
  const texto =
    citadas.size === 1 ? codigoComNome(unica, nomes.get(unica)) : `${citadas.size} modalidades`;
  return citaTodas(citadas, doProcesso) ? textoDeTodas(texto, citadas.size) : `somente ${texto}`;
}

/** «Somente» só vale quando falta alguma: a banca pode citar, uma a uma, todas as do processo. */
function citaTodas(citadas: ReadonlySet<string>, doProcesso: readonly string[]): boolean {
  return doProcesso.length > 0 && doProcesso.every((codigo) => citadas.has(codigo));
}

function textoDeTodas(texto: string, total: number): string {
  return total === 1 ? `${texto}, a única do processo` : `as ${texto} do processo, uma a uma`;
}
