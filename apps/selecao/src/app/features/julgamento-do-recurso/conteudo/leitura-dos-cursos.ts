import type { ResultadoContestadoParaABancaDto } from '@uniplus/shared-data/selecao';

type Curso = NonNullable<ResultadoContestadoParaABancaDto['cursos']>[number];
type Edicao = NonNullable<Curso['edicoes']>[number];
type Causa = Edicao['causas'][number];

function leituraDaCausa(causa: Causa) {
  return { rotulo: causa.rotulo, descricao: causa.descricao };
}

function notasDaEdicao(edicao: Edicao) {
  return edicao.notasDasAreas.map(({ area, nota, presente }) => ({
    area: { codigo: area.codigo, rotulo: area.rotulo },
    nota,
    presente,
  }));
}

function leituraDaEdicao(edicao: Edicao) {
  return {
    edicao: edicao.edicao,
    situacao: { rotulo: edicao.situacao.rotulo },
    valor: edicao.valor,
    valorSemAcrescimo: edicao.valorSemAcrescimo,
    usada: edicao.usada,
    motivoDaEscolha: edicao.motivoDaEscolha && { rotulo: edicao.motivoDaEscolha.rotulo },
    areaDoDesempate: edicao.areaDoDesempate && { rotulo: edicao.areaDoDesempate.rotulo },
    zeroPorAusencia: edicao.zeroPorAusencia,
    causas: edicao.causas.map(leituraDaCausa),
    notasDasAreas: notasDaEdicao(edicao),
  };
}

function leituraDaVaga(vaga: NonNullable<Curso['vaga']>) {
  return {
    modalidadeDaVaga: { nome: vaga.modalidadeDaVaga.nome },
    modalidadeUtilizada: { nome: vaga.modalidadeUtilizada.nome },
    remanejada: vaga.remanejada,
  };
}

function colocacoesDoCurso(curso: Curso) {
  return {
    modalidades: curso.modalidades?.map(({ nome }) => ({ nome })),
    vaga: curso.vaga && leituraDaVaga(curso.vaga),
    colocacoesNaListaDeEspera: curso.colocacoesNaListaDeEspera?.map(
      ({ modalidade, colocacao }) => ({ modalidade: { nome: modalidade.nome }, colocacao }),
    ),
    desempate: curso.desempate && {
      rotulo: curso.desempate.rotulo,
      area: curso.desempate.area && { rotulo: curso.desempate.area.rotulo },
    },
    empateSemCriterio: curso.empateSemCriterio,
  };
}

function eliminacoesDoCurso(curso: Curso) {
  return {
    causas: curso.causas.map(({ edicao, zeroPorAusencia, causas }) => ({
      edicao,
      zeroPorAusencia,
      causas: causas.map(leituraDaCausa),
    })),
    edicoes: curso.edicoes?.map(leituraDaEdicao),
  };
}

export function leituraDoCurso(curso: Curso) {
  return {
    opcao: curso.opcao,
    nome: curso.nome,
    eliminada: curso.eliminada,
    posicao: curso.posicao,
    notaFinal: curso.notaFinal,
    notaSemAcrescimo: curso.notaSemAcrescimo,
    acrescimoAplicado: curso.acrescimoAplicado,
    situacao: curso.situacao && { rotulo: curso.situacao.rotulo },
    ...colocacoesDoCurso(curso),
    ...eliminacoesDoCurso(curso),
  };
}
