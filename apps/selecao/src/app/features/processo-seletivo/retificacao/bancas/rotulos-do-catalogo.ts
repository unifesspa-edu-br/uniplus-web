import { Injectable, signal, untracked } from '@angular/core';

export const NOME_INDISPONIVEL = 'Nome não disponível; confira o catálogo';

export const ROTULOS_DA_ATRIBUICAO: Readonly<Record<string, string>> = {
  AUTOMATICA: 'Automática',
  MANUAL: 'Manual',
  ESCOLHA_DO_AVALIADOR: 'Escolha do avaliador',
};

export function nomeDoCatalogo(mapa: ReadonlyMap<string, string>, codigo: string): string {
  return mapa.get(codigo) || NOME_INDISPONIVEL;
}

@Injectable({ providedIn: 'root' })
export class RotulosDoCatalogo {
  readonly mapa = signal<ReadonlyMap<string, string>>(
    new Map(Object.entries(ROTULOS_DA_ATRIBUICAO)),
  );

  adicionar(opcoes: readonly { codigo: string; rotulo: string }[]): void {
    const anterior = untracked(this.mapa);
    const mapa = new Map(anterior);
    for (const opcao of opcoes) if (opcao.rotulo) mapa.set(opcao.codigo, opcao.rotulo);
    if (
      mapa.size !== anterior.size ||
      [...mapa].some(([codigo, rotulo]) => anterior.get(codigo) !== rotulo)
    )
      this.mapa.set(mapa);
  }
}
