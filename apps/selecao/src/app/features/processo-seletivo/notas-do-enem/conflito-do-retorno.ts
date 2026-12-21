import {
  OFERTA_NAO_IDENTIFICADA,
  type ConflitoDoRetornoDoInepDto,
} from '@uniplus/shared-data/selecao';
import { formatarNumeroPtBr } from '@uniplus/shared-utils';
import {
  podeResolverConflitoDoInep,
  type CapacidadesNaBanca,
} from '../../../acesso/capacidades-na-banca';
import { comparaInscricao, listaDeLinhas } from './resultado-do-lote';

export type CursoDoConflito = ConflitoDoRetornoDoInepDto['cursos'][number];
export type LinhaDoConflito = ConflitoDoRetornoDoInepDto['linhas'][number];
export type CandidatoDoConflito = ConflitoDoRetornoDoInepDto['candidato'];

export function conflitosDoLote(
  conflitos: readonly ConflitoDoRetornoDoInepDto[],
  loteId: string,
): ConflitoDoRetornoDoInepDto[] {
  return conflitos
    .filter((conflito) => conflito.loteId === loteId)
    .sort(
      (primeiro, segundo) =>
        Number(segundo.situacao.pendente) - Number(primeiro.situacao.pendente) ||
        comparaInscricao(primeiro.candidato.numeroDeInscricao, segundo.candidato.numeroDeInscricao),
    );
}
export function pendentesDoLote(conflitos: readonly ConflitoDoRetornoDoInepDto[]): number {
  return conflitos.filter((conflito) => conflito.situacao.pendente).length;
}
export function situacaoDoConflito(conflito: ConflitoDoRetornoDoInepDto): string {
  if (!conflito.situacao.vigente) return 'Importação que já não vale';
  return conflito.situacao.pendente ? 'Pendente de decisão' : 'Decidido';
}
export function resumoDosPendentes(pendentes: number, total: number): string {
  const quantidade = pendentes === 0 ? 'Nenhum' : formatarNumeroPtBr(pendentes);
  const nome = pendentes <= 1 ? 'conflito pendente' : 'conflitos pendentes';
  return `${quantidade} ${nome} de ${formatarNumeroPtBr(total)}.`;
}
export function cursosEmOrdem(conflito: ConflitoDoRetornoDoInepDto): CursoDoConflito[] {
  return [...conflito.cursos].sort(
    (primeiro, segundo) => primeiro.oferta.ordem - segundo.oferta.ordem,
  );
}
export function nomeDoCurso(curso: CursoDoConflito): string {
  return curso.oferta.nome ?? OFERTA_NAO_IDENTIFICADA;
}
export function linhasEscolhiveis(curso: CursoDoConflito): number[] {
  return curso.valoresDasLinhas
    .filter((valor) => !valor.eliminada)
    .map((valor) => valor.numeroDaLinha);
}
export function linhaEstaEliminada(curso: CursoDoConflito, numeroDaLinha: number): boolean {
  return curso.valoresDasLinhas.some(
    (valor) => valor.numeroDaLinha === numeroDaLinha && valor.eliminada,
  );
}
export function valorDaLinhaNoCurso(curso: CursoDoConflito, numeroDaLinha: number): string | null {
  const valor = curso.valoresDasLinhas.find((item) => item.numeroDaLinha === numeroDaLinha);
  return valor ? String(valor.valorNaPrecisao).replace('.', ',') : null;
}
export function areasQueDiferem(linhas: readonly LinhaDoConflito[]): Set<string> {
  const areas = new Set(linhas.flatMap((linha) => linha.notas.map((nota) => nota.areaCodigo)));
  return new Set(
    [...areas].filter((area) => {
      const notas = linhas.map((linha) => linha.notas.find((nota) => nota.areaCodigo === area));
      return notas.some(
        (nota) =>
          nota?.nota !== notas[0]?.nota || nota?.situacao.codigo !== notas[0]?.situacao.codigo,
      );
    }),
  );
}
export function resumoDoNumeroDoEnem(linhas: readonly LinhaDoConflito[]): string {
  const iguais =
    linhas.length > 1 &&
    linhas.every((linha) =>
      linhas.every(
        (outra) => linha === outra || linha.mesmoNumeroDoEnemQue.includes(outra.numeroDaLinha),
      ),
    );
  return iguais
    ? `Mesmo número de inscrição no ENEM nas linhas ${listaDeLinhas(linhas.map((linha) => linha.numeroDaLinha))}`
    : 'Números de inscrição no ENEM diferentes entre as linhas';
}
export function identificacaoDoCandidato(candidato: CandidatoDoConflito): {
  nome: string;
  cpf: string;
  semPermissao: boolean;
} {
  return {
    nome: candidato.nome ?? 'sem permissão para ver',
    cpf: candidato.cpfMascarado ?? 'sem permissão para ver',
    semPermissao: !candidato.nome && !candidato.cpfMascarado,
  };
}
export function decisaoPermitida(
  capacidades: CapacidadesNaBanca,
  conflito: ConflitoDoRetornoDoInepDto,
  curso: CursoDoConflito,
  numeroDaLinha: number,
): boolean {
  return (
    podeResolverConflitoDoInep(capacidades) &&
    conflito.situacao.editavel &&
    linhasEscolhiveis(curso).includes(numeroDaLinha)
  );
}
