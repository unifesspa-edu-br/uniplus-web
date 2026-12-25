import type { FiltrosComBusca } from './filtros-com-busca';

export interface OpcaoDoFiltro {
  readonly value: string;
  readonly label: string;
}

export interface CampoDeFiltro<Campo extends string> {
  readonly campo: Campo;
  readonly rotulo: string;
  /** O que o campo diz sem filtro. */
  readonly todos: string;
  readonly opcoes: readonly OpcaoDoFiltro[];
}

export interface FiltroEmUso<Campo extends string> {
  readonly campo: Campo | 'busca';
  readonly rotulo: string;
  readonly valor: string;
}

export function opcaoDaModalidade({
  codigo,
  nome,
}: {
  readonly codigo: string;
  readonly nome: string;
}): OpcaoDoFiltro {
  return { value: codigo, label: `${codigo} — ${nome}` };
}

function escolha<Campo extends string>(
  filtros: FiltrosComBusca<Campo>,
  { campo, rotulo, opcoes }: CampoDeFiltro<Campo>,
): readonly FiltroEmUso<Campo>[] {
  const valor = filtros.valor(campo);
  if (valor === null) return [];
  const opcao = opcoes.find((item) => item.value === valor);
  return [{ campo, rotulo, valor: opcao?.label ?? valor }];
}

/** A busca e os filtros em uso, na ordem dos campos, com o texto que cada um mostra. */
export function filtrosEmUso<Campo extends string>(
  filtros: FiltrosComBusca<Campo>,
  campos: readonly CampoDeFiltro<Campo>[],
): readonly FiltroEmUso<Campo>[] {
  const busca = filtros.busca();
  return [
    ...(busca ? [{ campo: 'busca' as const, rotulo: 'Busca', valor: busca }] : []),
    ...campos.flatMap((campo) => escolha(filtros, campo)),
  ];
}
