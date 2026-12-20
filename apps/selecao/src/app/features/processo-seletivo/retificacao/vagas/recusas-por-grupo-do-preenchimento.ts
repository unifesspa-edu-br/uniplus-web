import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { campoDoPonteiroDoPreenchimento } from './recusas-do-preenchimento-na-retificacao';

export function recusasPorGrupoDoPreenchimento(recusas: readonly RecusaOrdenada[]) {
  const grupos = {
    ocupacao: [] as RecusaOrdenada[],
    quadro: [] as RecusaOrdenada[],
    momento: [] as RecusaOrdenada[],
    ordem: [] as RecusaOrdenada[],
    blocoQuadro: [] as RecusaOrdenada[],
    linhasDaOrdem: new Map<number, RecusaOrdenada[]>(),
    linhasDoQuadro: new Map<number, RecusaOrdenada[]>(),
    semCampo: [] as RecusaOrdenada[],
  };
  recusas.forEach((recusa) => agrupar(grupos, recusa));
  return grupos;
}

type Grupos = ReturnType<typeof recusasPorGrupoDoPreenchimento>;

function agrupar(grupos: Grupos, recusa: RecusaOrdenada): void {
  if (!/^\/preenchimentoDasVagas(?:\/|$)/.test(recusa.campo)) return;
  const campo = campoDoPonteiroDoPreenchimento(recusa.campo);
  if (typeof campo === 'object' && campo) {
    const linhas = campo.linha === 'ordem' ? grupos.linhasDaOrdem : grupos.linhasDoQuadro;
    linhas.set(campo.indice, [...(linhas.get(campo.indice) ?? []), recusa]);
  } else {
    destino(grupos, campo).push(recusa);
  }
}

function destino(grupos: Grupos, campo: string | null): RecusaOrdenada[] {
  const destinos: Record<string, RecusaOrdenada[]> = {
    ocupacao: grupos.ocupacao,
    'regra-do-quadro': grupos.quadro,
    momento: grupos.momento,
    ordem: grupos.ordem,
    quadro: grupos.blocoQuadro,
  };
  return destinos[campo ?? ''] ?? grupos.semCampo;
}
