/** Os derivados e os agregados entram assim que as dependências estão prontas. */
export const PRIORIDADE_DERIVADO = -1;

export interface DadoOuGrupoAOrdenar {
  readonly codigo: string;
  readonly citados: readonly string[];
  readonly prioridade: number;
}

/** A prioridade e a posição desempatarão dados e grupos cujas dependências estão prontas. */
export function ordenar(dados: readonly DadoOuGrupoAOrdenar[]): {
  ordem: readonly string[];
  foraDeOrdem: readonly string[];
} {
  const { pendentes, dependentes } = dependenciasDosDadosEGrupos(dados);
  const ordem = ordenarDadosEGruposProntos(dados, pendentes, dependentes);
  const ordenados = new Set(ordem);
  return { ordem, foraDeOrdem: dados.map((f) => f.codigo).filter((c) => !ordenados.has(c)) };
}

function dependenciasDosDadosEGrupos(dados: readonly DadoOuGrupoAOrdenar[]): {
  pendentes: number[];
  dependentes: number[][];
} {
  const indice = new Map(dados.map((dado, i) => [dado.codigo, i]));
  const pendentes = dados.map(() => 0);
  const dependentes: number[][] = dados.map(() => []);
  dados.forEach((dado, i) => registrarDependencias(dado, i, indice, { pendentes, dependentes }));
  return { pendentes, dependentes };
}

function registrarDependencias(
  dado: DadoOuGrupoAOrdenar,
  i: number,
  indice: Map<string, number>,
  { pendentes, dependentes }: { pendentes: number[]; dependentes: number[][] },
): void {
  for (const citado of new Set(dado.citados)) {
    const dependencia = indice.get(citado);
    if (dependencia === undefined) continue;
    pendentes[i]++;
    if (dependencia !== i) dependentes[dependencia].push(i);
  }
}

function ordenarDadosEGruposProntos(
  dados: readonly DadoOuGrupoAOrdenar[],
  pendentes: number[],
  dependentes: number[][],
): string[] {
  const prontos = dados.map((_, i) => i).filter((i) => pendentes[i] === 0);
  const ordem: string[] = [];
  while (prontos.length > 0) {
    prontos.sort((a, b) => dados[a].prioridade - dados[b].prioridade || a - b);
    const atual = prontos.shift() as number;
    ordem.push(dados[atual].codigo);
    liberarDependentes(dependentes[atual], pendentes, prontos);
  }
  return ordem;
}

function liberarDependentes(dependentes: number[], pendentes: number[], prontos: number[]): void {
  for (const dependente of dependentes) {
    if (--pendentes[dependente] === 0) prontos.push(dependente);
  }
}
