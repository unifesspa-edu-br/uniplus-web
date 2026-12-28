import type { RecursoSemBancaDto } from '@uniplus/shared-data/selecao';

export interface LinhaDoRecurso {
  readonly id: string;
  readonly numeroInscricao: string | null;
  readonly nome: string | null;
  readonly chamada: number | null;
  readonly contestado: string;
  readonly recurso: RecursoSemBancaDto;
  /** Como o botão e os avisos identificam o recurso, sem o nome. */
  readonly descricao: string;
}

function contestadoNo({ contestado }: RecursoSemBancaDto): string {
  const { fase, etapa, tipoDeDecisao } = contestado;
  return [etapa?.nome ?? fase?.nome, tipoDeDecisao.rotulo].filter(Boolean).join(' — ');
}

/** A mesma inscrição aparece uma vez por decisão contestada, e por isso ela entra no texto. */
function descricaoDa({ numeroInscricao, chamada, contestado }: Omit<LinhaDoRecurso, 'descricao'>) {
  const identificacao = [
    numeroInscricao && `inscrição ${numeroInscricao}`,
    chamada !== null && `chamada ${chamada}`,
    contestado,
  ];
  return identificacao.filter(Boolean).join(', ');
}

export function linhaDoRecurso(recurso: RecursoSemBancaDto): LinhaDoRecurso {
  const linha = {
    id: recurso.julgamentoId,
    numeroInscricao: recurso.numeroInscricao ?? null,
    nome: recurso.nome ?? null,
    chamada: recurso.chamada?.numero ?? null,
    contestado: contestadoNo(recurso),
    recurso,
  };
  return { ...linha, descricao: descricaoDa(linha) };
}
