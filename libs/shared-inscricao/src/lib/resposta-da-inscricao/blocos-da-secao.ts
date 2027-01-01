import { naOrdemConfigurada } from './ordem-configurada';

export type BlocoDaSecao<P, G> =
  | { readonly tipo: 'perguntas'; readonly itens: readonly P[] }
  | { readonly tipo: 'grupo'; readonly grupo: G };

interface SecaoRespondida<P, G> {
  readonly itens: readonly P[];
  readonly grupos: readonly G[];
}

type EntradaDaSecao<P, G> =
  | { readonly ordem: number; readonly item: P }
  | { readonly ordem: number; readonly grupo: G };

/** A seção na ordem configurada, com as perguntas seguidas reunidas em um bloco. */
export function blocosDaSecao<
  P extends { readonly ordem?: number | null },
  G extends { readonly ordem: number },
>({ itens, grupos }: SecaoRespondida<P, G>): BlocoDaSecao<P, G>[] {
  const entradas = naOrdemConfigurada(
    itens.map((item) => ({ ordem: item.ordem ?? 0, item })),
    grupos.map((grupo) => ({ ordem: grupo.ordem, grupo })),
  );
  return entradas.reduce<BlocoDaSecao<P, G>[]>(
    (blocos, entrada) => acrescentarBloco(blocos, entrada),
    [],
  );
}

function acrescentarBloco<P, G>(
  blocos: readonly BlocoDaSecao<P, G>[],
  entrada: EntradaDaSecao<P, G>,
): BlocoDaSecao<P, G>[] {
  return 'grupo' in entrada
    ? [...blocos, { tipo: 'grupo', grupo: entrada.grupo }]
    : comPergunta(blocos, entrada.item);
}

function comPergunta<P, G>(blocos: readonly BlocoDaSecao<P, G>[], item: P): BlocoDaSecao<P, G>[] {
  const ultimo = blocos.at(-1);
  return ultimo?.tipo === 'perguntas'
    ? [...blocos.slice(0, -1), { tipo: 'perguntas', itens: [...ultimo.itens, item] }]
    : [...blocos, { tipo: 'perguntas', itens: [item] }];
}
