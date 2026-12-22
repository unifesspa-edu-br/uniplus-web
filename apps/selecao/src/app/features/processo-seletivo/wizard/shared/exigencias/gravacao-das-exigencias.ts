import {
  CriterioDeDistincaoDasApresentacoesCodigo,
  ConsequenciaDoDescumprimentoCodigo,
  TipoAbrangenciaCodigo,
  StatusBaseLegalCodigo,
  OperadorCodigo,
  AplicabilidadeCodigo,
  FormaDeComprovacaoCodigo,
  type ItemDocumentoExigidoInput,
  type RegraDeComprovacaoInformada,
} from '@uniplus/shared-data/selecao';
import { codigoExigidoDoContrato } from '@uniplus/shared-data/utils';
import { baseLegalParaEnvio, basesLegaisParaEnvio, type BaseLegal } from '@uniplus/shared-utils';

import type {
  CondicaoGatilhoConfig,
  ExigenciaDeDocumento,
  CriteriosDoComprovante,
  ExigenciasDoRascunho,
  RegraDeComprovacao,
} from '../../processo-seletivo.models';

import { prazoEValidadeParaEnvio } from './prazo-e-validade';
import { formatosParaEnvio } from './formatos-aceitos';
import { comAlcanceDeTodasAsFases } from './alcance-das-exigencias';
import { faseDoDocumento } from './documentos-sem-fase';
import {
  condicoesDaExigencia,
  etapaDeColetaValida,
  formularioDoDocumento,
  formularioHerdadoDaRegra,
  type ProcessoVivoDasExigencias,
} from './preparo-da-gravacao';

export interface OrigemDaRegraEnviada {
  readonly identificadorDaRegra: string;
  readonly faseCodigo?: string;
  readonly identificadorDaExigenciaDeOrigem?: string;
  readonly itens: readonly OrigemDaRegraEnviada[];
}

export interface ExigenciasParaEnvio {
  readonly regras: readonly RegraDeComprovacaoInformada[];
  readonly origens: readonly OrigemDaRegraEnviada[];
}

export function regrasDeComprovacaoParaEnvio(
  exigencias: ExigenciasDoRascunho,
  processo: ProcessoVivoDasExigencias,
): ExigenciasParaEnvio {
  const origensDasCopias = new Map<string, string>();
  const fases = [...processo.faseIdPorCodigo.keys()];
  const completas = comAlcanceDeTodasAsFases(exigencias, fases, origensDasCopias);
  const preparadas = completas.regrasDeComprovacao.flatMap((regra) =>
    prepararExigenciasParaEnvio([regra], processo, formularioHerdadoDaRegra(regra, processo)),
  );
  return {
    regras: preparadas.map((item) => item.regra),
    origens: origensParaApresentacao(preparadas, completas, origensDasCopias),
  };
}

function origensParaApresentacao(
  preparadas: readonly RegraPreparada[],
  completas: ExigenciasDoRascunho,
  origensDasCopias: ReadonlyMap<string, string>,
): OrigemDaRegraEnviada[] {
  return preparadas.map(({ origem }) =>
    origemParaApresentacao(origem, completas, origensDasCopias),
  );
}

function origemParaApresentacao(
  origem: OrigemDaRegraEnviada,
  completas: ExigenciasDoRascunho,
  origensDasCopias: ReadonlyMap<string, string>,
): OrigemDaRegraEnviada {
  const identificador = origensDasCopias.get(origem.identificadorDaRegra);
  if (!identificador) return origem;
  const regra = completas.regrasDeComprovacao.find(
    (item) => item.identificadorNoRascunho === origem.identificadorDaRegra,
  );
  if (!regra?.documento) return origem;
  return origemDaCopia(origem, regra.documento, identificador);
}

function origemDaCopia(
  origem: OrigemDaRegraEnviada,
  documento: ExigenciaDeDocumento,
  identificador: string,
): OrigemDaRegraEnviada {
  return {
    ...origem,
    identificadorDaExigenciaDeOrigem: identificador,
    identificadorDaRegra: documento.tipoDocumentoId,
    faseCodigo: documento.faseCodigo,
  };
}

interface RegraPreparada {
  readonly regra: RegraDeComprovacaoInformada;
  readonly origem: OrigemDaRegraEnviada;
}

function prepararExigenciasParaEnvio(
  regras: readonly RegraDeComprovacao[],
  processo: ProcessoVivoDasExigencias,
  formularioCodigo: string | null,
): RegraPreparada[] {
  return regras.flatMap((regra) => {
    if (regra.forma === 'DOCUMENTO')
      return documentoDaExigenciaParaEnvio(regra, processo, formularioCodigo);
    const itens = prepararExigenciasParaEnvio(regra.itens ?? [], processo, formularioCodigo);
    if ((regra.itens?.length ?? 0) > 0 && itens.length === 0) return [];
    return [grupoPreparado(regra, itens)];
  });
}

function grupoPreparado(
  regra: RegraDeComprovacao,
  itens: readonly RegraPreparada[],
): RegraPreparada {
  return {
    regra: { ...dadosDaExigenciaParaEnvio(regra), itens: itens.map((item) => item.regra) },
    origem: {
      identificadorDaRegra: regra.identificadorNoRascunho,
      itens: itens.map((item) => item.origem),
    },
  };
}

function documentoDaExigenciaParaEnvio(
  regra: RegraDeComprovacao,
  processo: ProcessoVivoDasExigencias,
  formularioCodigo: string | null,
): RegraPreparada[] {
  const documento = regra.documento;
  const faseId = documento === null ? null : faseDoDocumento(documento, processo.faseIdPorCodigo);
  if (documento === null || faseId === null) return [];
  const formulario = formularioDoDocumento(documento, formularioCodigo);
  if (formulario === null) return [];
  const momento = momentoParaEnvio(documento, faseId, processo, formulario);
  return [documentoPreparado(regra, prepararDocumentoParaEnvio(documento, momento, processo))];
}

function documentoPreparado(
  regra: RegraDeComprovacao,
  documento: ItemDocumentoExigidoInput,
): RegraPreparada {
  return {
    regra: { ...dadosDaExigenciaParaEnvio(regra), documento },
    origem: { identificadorDaRegra: regra.identificadorNoRascunho, itens: [] },
  };
}

/** Os campos da regra que o rascunho carrega sem tocar, inclusive os que a tela não edita. */
function dadosDaExigenciaParaEnvio(regra: RegraDeComprovacao): RegraDeComprovacaoInformada {
  return {
    forma: codigoExigidoDoContrato(FormaDeComprovacaoCodigo, regra.forma, 'forma de comprovação'),
    documento: null,
    cardinalidade: cardinalidadeParaEnvio(regra),
    indeferimento: indeferimentoDoGrupoParaEnvio(regra),
    itens: null,
    grupoDoFormularioParaRepeticao: regra.grupoDoFormularioParaRepeticao,
  };
}

function cardinalidadeParaEnvio(
  regra: RegraDeComprovacao,
): RegraDeComprovacaoInformada['cardinalidade'] {
  const { quantidadeMinima, criterioDeDistincao, dataReferencia, ocorrenciasEsperadas } = regra;
  const semDistincao =
    criterioDeDistincao === null && dataReferencia === null && ocorrenciasEsperadas === null;
  if (quantidadeMinima === null && semDistincao) return null;
  return { quantidadeMinima, distincao: semDistincao ? null : distincaoParaEnvio(regra) };
}

function distincaoParaEnvio(regra: RegraDeComprovacao) {
  return {
    criterioDeDistincao: codigoOpcional(
      CriterioDeDistincaoDasApresentacoesCodigo,
      regra.criterioDeDistincao,
    ),
    dataReferencia: regra.dataReferencia,
    ocorrenciasEsperadas: regra.ocorrenciasEsperadas,
  };
}

function indeferimentoDoGrupoParaEnvio(
  regra: RegraDeComprovacao,
): RegraDeComprovacaoInformada['indeferimento'] {
  if (regra.consequencia === null && regra.basesLegais === null) {
    return null;
  }
  return {
    consequenciaDoDescumprimento: codigoOpcional(
      ConsequenciaDoDescumprimentoCodigo,
      regra.consequencia,
    ),
    basesLegais: regra.basesLegais === null ? null : regra.basesLegais.map(baseParaEnvio),
  };
}

function prepararDocumentoParaEnvio(
  documento: ExigenciaDeDocumento,
  momento: ItemDocumentoExigidoInput['momento'],
  processo: ProcessoVivoDasExigencias,
): ItemDocumentoExigidoInput {
  return {
    ...(documento.chave === null ? {} : { chave: documento.chave }),
    ...envioEmOutraParaEnvio(documento),
    tipoDocumento: { id: documento.tipoDocumentoId },
    dadosComprovados: documento.dadosComprovados ?? [],
    momento,
    aplicabilidade: aplicabilidadeParaEnvio(documento, processo.modalidadesOfertadas),
    indeferimento: indeferimentoDoDocumentoParaEnvio(documento),
    requisitos: requisitosParaEnvio(documento, processo.faseIdPorCodigo),
  };
}

/** O envio substitui a lista inteira: omitir o campo desfaz o vínculo já gravado. */
function envioEmOutraParaEnvio({ exigenciaDeEnvioChave }: ExigenciaDeDocumento) {
  return exigenciaDeEnvioChave === null ? {} : { exigenciaDeEnvioChave };
}

function aplicabilidadeParaEnvio(
  documento: ExigenciaDeDocumento,
  modalidadesOfertadas: readonly string[],
): ItemDocumentoExigidoInput['aplicabilidade'] {
  return {
    tipo: codigoExigidoDoContrato(AplicabilidadeCodigo, documento.aplicabilidade, 'aplicabilidade'),
    condicoes: condicoesParaEnvio(documento, modalidadesOfertadas),
  };
}

function momentoParaEnvio(
  documento: ExigenciaDeDocumento,
  faseId: string,
  processo: ProcessoVivoDasExigencias,
  formularioCodigo: string,
): ItemDocumentoExigidoInput['momento'] {
  return {
    faseId,
    etapaId: etapaDeColetaValida(documento, processo.etapaIdPorChave),
    formularioCodigo,
  };
}

function indeferimentoDoDocumentoParaEnvio(
  documento: ExigenciaDeDocumento,
): ItemDocumentoExigidoInput['indeferimento'] {
  return {
    obrigatorio: documento.obrigatorio,
    consequenciaDoDescumprimento: codigoOpcional(
      ConsequenciaDoDescumprimentoCodigo,
      documento.consequenciaIndeferimento || null,
    ),
    basesLegais: basesLegaisParaEnvio(documento.basesLegais).map(baseParaEnvio),
  };
}

function condicoesParaEnvio(
  documento: ExigenciaDeDocumento,
  modalidadesOfertadas: readonly string[],
): CondicoesDaAplicabilidade {
  return condicoesDaExigencia(documento, modalidadesOfertadas).map(condicaoParaEnvio);
}

type CondicoesDaAplicabilidade = NonNullable<
  NonNullable<ItemDocumentoExigidoInput['aplicabilidade']>['condicoes']
>;

function condicaoParaEnvio(condicao: CondicaoGatilhoConfig): CondicoesDaAplicabilidade[number] {
  return {
    ...condicao,
    operador: codigoExigidoDoContrato(OperadorCodigo, condicao.operador, 'operador da condição'),
  };
}

function requisitosParaEnvio(
  documento: CriteriosDoComprovante,
  faseIdPorCodigo: ReadonlyMap<string, string>,
): ItemDocumentoExigidoInput['requisitos'] {
  return {
    ...prazoEValidadeParaEnvio(documento, faseIdPorCodigo),
    formatosPermitidos: documento.formatosHerdados
      ? null
      : formatosParaEnvio(documento.formatosPermitidos),
    tamanhoMaximoBytes: documento.tamanhoHerdado ? null : documento.tamanhoMaximoBytes,
    formatosHerdados: documento.formatosHerdados ?? false,
    tamanhoHerdado: documento.tamanhoHerdado ?? false,
  };
}

function codigoOpcional<E extends Record<string, string>>(contrato: E, valor: string | null) {
  if (valor === null) return null;
  return codigoExigidoDoContrato(contrato, valor, 'exigência');
}

function baseParaEnvio(base: BaseLegal) {
  const normalizada = baseLegalParaEnvio(base);
  const abrangencia = codigoExigidoDoContrato(
    TipoAbrangenciaCodigo,
    normalizada.abrangencia,
    'abrangência',
  );
  const situacao = codigoExigidoDoContrato(StatusBaseLegalCodigo, normalizada.situacao, 'situação');
  return { ...normalizada, abrangencia, situacao };
}
