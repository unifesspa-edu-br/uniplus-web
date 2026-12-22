import { CONSEQUENCIAS_DO_DESCUMPRIMENTO } from './vocabularios-da-comprovacao';
import { valorDoEnum } from './valor-do-enum';
import type { DocumentoExigidoDto, RegraDeComprovacaoDto } from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';

export type RegraDaExigencia = JsonDaApi<RegraDeComprovacaoDto>;
type DocumentoDaExigencia = JsonDaApi<DocumentoExigidoDto>;

export interface DocumentoDaRegra {
  readonly id: string;
  readonly faseId: string;
  readonly tipoDocumento: Pick<DocumentoDaExigencia['tipoDocumento'], 'id' | 'codigo' | 'nome'>;
  readonly obrigatorio: boolean;
  readonly consequenciaDoDescumprimento: NonNullable<
    DocumentoDaExigencia['indeferimento']['consequenciaDoDescumprimento']
  >['codigo'];
  readonly condicoes?: DocumentoDaExigencia['aplicabilidade']['condicoes'];
}

const BASE_LEGAL_DO_EDITAL = {
  referencia: 'Edital nº 1/2027, Anexo III',
  abrangencia: valorDoEnum('INTERNA_EDITAL', 'Edital'),
  situacao: valorDoEnum('RESOLVIDO', 'Resolvido'),
  observacao: null,
};

const PROTECAO_DO_DOCUMENTO: DocumentoDaExigencia['tipoDocumento']['protecao'] = {
  classificacao: 'PESSOAL',
  finalidade: 'Comprovar a condição declarada na inscrição.',
  hipoteseLegal: 'EXECUCAO_POLITICAS_PUBLICAS',
};

const REQUISITOS_DO_ARQUIVO = {
  formatosPermitidos: [{ formato: valorDoEnum('PDF', 'PDF'), tamanhoMaximoBytesMax: null }],
  tamanhoMaximoBytes: 10485760,
  prazoDeEmissao: null,
  validade: null,
};

function indeferimentoDoDocumento(regra: DocumentoDaRegra): DocumentoDaExigencia['indeferimento'] {
  const consequencia = CONSEQUENCIAS_DO_DESCUMPRIMENTO.find(
    (opcao) => opcao.codigo === regra.consequenciaDoDescumprimento,
  );
  if (!consequencia)
    throw new Error(`Consequência desconhecida: ${regra.consequenciaDoDescumprimento}`);
  return {
    obrigatorio: regra.obrigatorio,
    consequenciaDoDescumprimento: valorDoEnum(
      regra.consequenciaDoDescumprimento,
      consequencia.rotulo,
    ),
    basesLegais: [{ id: `${regra.id}-norma`, ...BASE_LEGAL_DO_EDITAL }],
  };
}

function aplicabilidadeDoDocumento(
  regra: DocumentoDaRegra,
): DocumentoDaExigencia['aplicabilidade'] {
  const condicoes = regra.condicoes ?? [];
  const tipo =
    condicoes.length === 0
      ? valorDoEnum('GERAL', 'Geral')
      : valorDoEnum('CONDICIONAL', 'Condicional');
  return { tipo, condicoes };
}

function tipoDoDocumento(regra: DocumentoDaRegra): DocumentoDaExigencia['tipoDocumento'] {
  return { ...regra.tipoDocumento, categoria: 'IDENTIFICACAO', protecao: PROTECAO_DO_DOCUMENTO };
}

function documentoDaRegra(regra: DocumentoDaRegra): DocumentoDaExigencia {
  return {
    id: `${regra.id}-doc`,
    chave: `${regra.id}-doc`,
    exigenciaDeEnvioChave: null,
    tipoDocumento: tipoDoDocumento(regra),
    momento: { faseId: regra.faseId, etapaId: null, formularioCodigo: 'INSCRICAO' },
    aplicabilidade: aplicabilidadeDoDocumento(regra),
    indeferimento: indeferimentoDoDocumento(regra),
    requisitos: REQUISITOS_DO_ARQUIVO,
    dadosComprovados: [],
  };
}

/** A regra de documento devolvida no detalhe do processo. */
export function regraDaExigencia(regra: DocumentoDaRegra): RegraDaExigencia {
  return {
    id: regra.id,
    forma: { codigo: 'DOCUMENTO', rotulo: 'Documento' },
    documento: documentoDaRegra(regra),
    cardinalidade: { quantidadeMinima: null, distincao: null },
    indeferimento: {
      consequenciaDoDescumprimento: null,
      basesLegais: [],
    },
    itens: [],
    grupoDoFormularioParaRepeticao: null,
  };
}
