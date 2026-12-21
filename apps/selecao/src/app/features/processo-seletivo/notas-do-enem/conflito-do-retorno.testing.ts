import type { ConflitoDoRetornoDoInepDto } from '@uniplus/shared-data/selecao';
import type { CursoDoConflito, LinhaDoConflito } from './conflito-do-retorno';

export function umaLinha(sobrescritas: Partial<LinhaDoConflito> = {}): LinhaDoConflito {
  return {
    numeroDaLinha: 12,
    numeroDeInscricaoNoEnemMascarado: '********1234',
    mesmoNumeroDoEnemQue: [13],
    notas: [],
    ...sobrescritas,
  };
}
export function umCurso(sobrescritas: Partial<CursoDoConflito> = {}): CursoDoConflito {
  return {
    oferta: { id: '00000000-0000-0000-0000-000000000001', nome: 'Curso de Teste', ordem: 1 },
    valoresDasLinhas: [{ numeroDaLinha: 12, valorNaPrecisao: 712.4, eliminada: false }],
    linhaIndicada: 12,
    motivo: { codigo: 'SO_UMA_NOTA' as CursoDoConflito['motivo']['codigo'], rotulo: 'Só uma nota' },
    areaQueDecidiu: null,
    decisaoVigente: null,
    ...sobrescritas,
  };
}
const candidatoDeTeste = {
  inscricaoId: '00000000-0000-0000-0000-000000000004',
  numeroDeInscricao: '2027000123',
  nome: 'Pessoa Candidata de Teste',
  cpfMascarado: '***.456.789-**',
};

export function umConflito(
  sobrescritas: Partial<ConflitoDoRetornoDoInepDto> = {},
): ConflitoDoRetornoDoInepDto {
  return {
    ocorrenciaId: '00000000-0000-0000-0000-000000000002',
    loteId: '00000000-0000-0000-0000-000000000003',
    candidato: candidatoDeTeste,
    situacao: { vigente: true, pendente: true, editavel: true },
    linhas: [umaLinha()],
    cursos: [umCurso()],
    ...sobrescritas,
  };
}
