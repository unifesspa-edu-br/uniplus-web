import type {
  ConteudoDoRecursoParaABancaDto,
  RecursoParaABancaDto,
} from '@uniplus/shared-data/selecao';
import { leituraDoCurso } from './leitura-dos-cursos';

type Resultado = NonNullable<ConteudoDoRecursoParaABancaDto['resultadoContestado']>;

function leituraDoDocumento(documento: Resultado['documentos'][number]) {
  return {
    exigencia: documento.exigencia.nome,
    pessoa: documento.pessoa?.nome || documento.pessoa?.rotulo,
    resultado: documento.resultado?.rotulo,
    motivo: documento.motivo?.nome,
    justificativa: documento.justificativa,
    arquivos: documento.arquivos,
  };
}

function leituraDoResultado(resultado: Resultado) {
  return {
    situacao: resultado.situacao.rotulo,
    resultado: resultado.resultado?.rotulo,
    motivo: resultado.motivo?.nome,
    justificativa: resultado.justificativa,
    itensDoEdital: resultado.itensDoEdital,
    documentos: resultado.documentos.map(leituraDoDocumento),
    cursos: resultado.cursos?.map(leituraDoCurso),
  };
}

function leituraDoDocumentoDoRecurso(documento: RecursoParaABancaDto['documentos'][number]) {
  return {
    nome: documento.nome,
    rotulo: documento.rotulo,
    arquivos: documento.podeAbrir
      ? [{ arquivoId: documento.arquivoId, rotulo: documento.rotulo }]
      : [],
    pessoa: documento.pessoa?.nome,
    situacao: documento.situacao.rotulo,
  };
}

function leituraDoRecurso(recurso: RecursoParaABancaDto) {
  return {
    versao: recurso.versao,
    apresentadaEm: recurso.apresentadaEm,
    secoes: recurso.secoes,
    documentos: recurso.documentos.map(leituraDoDocumentoDoRecurso),
  };
}

export function leituraDoConteudo(conteudo: ConteudoDoRecursoParaABancaDto) {
  return {
    pessoa: {
      nome: conteudo.pessoa.nome,
      cpf: conteudo.pessoa.cpf,
    },
    recursos: conteudo.recursos.map(leituraDoRecurso),
    resultadoContestado: conteudo.resultadoContestado
      ? leituraDoResultado(conteudo.resultadoContestado)
      : undefined,
  };
}
