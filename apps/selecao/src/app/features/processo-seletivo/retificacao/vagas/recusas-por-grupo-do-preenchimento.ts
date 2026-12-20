import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { campoDoPonteiroDoPreenchimento } from './recusas-do-preenchimento-na-retificacao';

export function recusasPorGrupoDoPreenchimento(
  recusas: readonly RecusaOrdenada[],
  visivel = { regras: true, bloco: true },
) {
  const grupos = criarGrupos();
  recusas.forEach((recusa) => agrupar(grupos, recusa, visivel));
  return grupos;
}

function criarGrupos() {
  return {
    ocupacao: [] as RecusaOrdenada[],
    quadro: [] as RecusaOrdenada[],
    momento: [] as RecusaOrdenada[],
    ordem: [] as RecusaOrdenada[],
    blocoQuadro: [] as RecusaOrdenada[],
    linhasDaOrdem: new Map<number, RecusaOrdenada[]>(),
    linhasDoQuadro: new Map<number, RecusaOrdenada[]>(),
    semCampo: [] as RecusaOrdenada[],
  };
}

type Grupos = ReturnType<typeof recusasPorGrupoDoPreenchimento>;

function agrupar(
  grupos: Grupos,
  recusa: RecusaOrdenada,
  visivel: { regras: boolean; bloco: boolean },
): void {
  if (!/^\/preenchimentoDasVagas(?:\/|$)/.test(recusa.campo)) return;
  const campo = campoDoPonteiroDoPreenchimento(recusa.campo);
  if (!estaVisivel(campo, visivel)) {
    grupos.semCampo.push(recusa);
    return;
  }
  if (typeof campo === 'object' && campo) return agruparLinha(grupos, campo, recusa);
  destino(grupos, campo).push(recusa);
}

function agruparLinha(
  grupos: Grupos,
  campo: { linha: string; indice: number },
  recusa: RecusaOrdenada,
): void {
  const linhas = campo.linha === 'ordem' ? grupos.linhasDaOrdem : grupos.linhasDoQuadro;
  linhas.set(campo.indice, [...(linhas.get(campo.indice) ?? []), recusa]);
}

function estaVisivel(
  campo: ReturnType<typeof campoDoPonteiroDoPreenchimento>,
  visivel: { regras: boolean; bloco: boolean },
): boolean {
  return (
    visivel.regras &&
    (visivel.bloco ||
      (!(campo && typeof campo === 'object') && campo !== 'ordem' && campo !== 'quadro'))
  );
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
