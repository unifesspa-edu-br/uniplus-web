import {
  type CursoDoConflito,
  linhasEscolhiveis,
  valorDaLinhaNoCurso,
} from './conflito-do-retorno';
import { nomeCurtoDaArea } from './resultado-do-lote';

export function opcoesDaEscolha(
  curso: CursoDoConflito,
): { valor: number; rotulo: string; descricao: string | null }[] {
  return linhasEscolhiveis(curso)
    .sort((primeiro, segundo) => primeiro - segundo)
    .map((numero) => ({
      valor: numero,
      rotulo: `Linha ${numero} · média ${valorDaLinhaNoCurso(curso, numero)}`,
      descricao: numero === curso.linhaIndicada ? 'Indicada pelo sistema' : null,
    }));
}
export function fraseDoMotivo(curso: CursoDoConflito): string {
  if (curso.motivo.codigo === 'DESEMPATE_POR_AREA') return fraseDoDesempate(curso);
  switch (curso.motivo.codigo) {
    case 'SO_UMA_NOTA':
      return 'Só uma linha tem nota neste curso.';
    case 'MAIOR_NOTA':
      return 'A linha indicada tem a maior média ponderada neste curso.';
    case 'EMPATE':
      return 'As médias empatam e nenhuma área desempata: a banca escolhe a linha.';
    case 'NENHUMA_LINHA_CONCORRE':
      return 'Nenhuma linha concorre neste curso.';
    default:
      return curso.motivo.rotulo;
  }
}
export function linhaPreMarcada(curso: CursoDoConflito): number | null {
  const escolhiveis = linhasEscolhiveis(curso);
  const vigente = curso.decisaoVigente?.numeroDaLinha;
  if (vigente !== undefined && escolhiveis.includes(vigente)) return vigente;
  return curso.linhaIndicada !== null && escolhiveis.includes(curso.linhaIndicada)
    ? curso.linhaIndicada
    : null;
}
export function cursoPendente(curso: CursoDoConflito): boolean {
  return curso.decisaoVigente === null && linhasEscolhiveis(curso).length > 0;
}

function fraseDoDesempate(curso: CursoDoConflito): string {
  return `As médias empatam; a nota de ${curso.areaQueDecidiu ? nomeCurtoDaArea(curso.areaQueDecidiu) : 'não informada'} desempata.`;
}
