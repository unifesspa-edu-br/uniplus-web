import type { TipoDocumentoDto } from '@uniplus/shared-data/configuracao';
import type { DocumentoDaConfiguracao, ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';

import type {
  ExigenciaDeDocumento,
  ExigenciasDoRascunho,
  RegraDeComprovacao,
} from '../../wizard/modelos/exigencias.models';
import { edicaoDasExigencias } from '../../wizard/documento/edicoes/documentos-exigidos.edicao';
import {
  condicoesDaExigencia,
  etapaDeColetaValida,
  formularioDoDocumento,
  formularioHerdadoDaRegra,
  processoVivoDasExigencias,
  type ProcessoVivoDasExigencias,
} from '../../wizard/shared/exigencias/preparo-da-gravacao';
import type { NovasExigencias } from './alteracoes-das-exigencias';
import { chavesTomadas, type ReservasDeChaves } from '../../wizard/documento/chaves-tomadas';
import { chavesDasInclusoes, identificadoresDasInclusoes } from './chaves-das-inclusoes';

export interface DadosDasNovasExigencias {
  readonly base: DocumentoDaConfiguracao;
  readonly processo: ProcessoSeletivoDto;
  readonly tiposDeDocumento: readonly Pick<TipoDocumentoDto, 'id' | 'codigo'>[];
  readonly chavesDeVersoesAnteriores: readonly string[];
  readonly modalidadesOfertadas: readonly string[];
  readonly anteriores?: NovasExigencias;
  readonly reservas?: ReservasDeChaves;
}

export function exigenciasNovasNoDocumento(
  rascunho: ExigenciasDoRascunho,
  dados: DadosDasNovasExigencias,
): NovasExigencias {
  const mapa = chavesDisponiveis(rascunho, dados);
  const convertido = converter(rascunho, dados, mapa);
  const regras = convertido.documentosExigidos?.regrasDeComprovacao ?? [];
  const chavePorIdentificador = chavesDasInclusoes(rascunho.regrasDeComprovacao, regras);
  const exigencias = comChavesDoEnvio(convertido, chavePorIdentificador);
  return { rascunho, exigencias, regras, chavePorIdentificador };
}

/** Entre duas incluídas, o rascunho indica a que recebe pela regra; o documento, pela chave. */
function comChavesDoEnvio(
  convertido: ReturnType<typeof converter>,
  chavePorIdentificador: ReadonlyMap<string, string>,
): NovasExigencias['exigencias'] {
  return (convertido.documentosExigidos?.exigencias ?? []).map((exigencia) => {
    const chave = chavePorIdentificador.get(exigencia.exigenciaDeEnvioChave ?? '');
    return chave === undefined ? exigencia : { ...exigencia, exigenciaDeEnvioChave: chave };
  });
}

function converter(
  rascunho: ExigenciasDoRascunho,
  dados: DadosDasNovasExigencias,
  mapa: ReadonlyMap<string, string>,
) {
  const preparadas = preparar(rascunho, dados, mapa);
  const exigencias =
    dados.anteriores?.exigencias.filter((item) => [...mapa.values()].includes(item.chave)) ?? [];
  const baseVazia = { ...dados.base, documentosExigidos: { exigencias } };
  const reservas = {
    original: dados.base,
    criadas: [...(dados.reservas?.criadas ?? []), ...dados.chavesDeVersoesAnteriores],
  };
  return edicaoDasExigencias(preparadas, reservas)(baseVazia);
}

function chavesDisponiveis(rascunho: ExigenciasDoRascunho, dados: DadosDasNovasExigencias) {
  const identificadores = identificadoresDasInclusoes(rascunho.regrasDeComprovacao);
  const tomadas = chavesTomadas(dados.base, dados.chavesDeVersoesAnteriores, {
    original: dados.base,
    criadas: [],
  });
  return new Map(
    [...(dados.anteriores?.chavePorIdentificador ?? [])].filter(
      ([identificador, chave]) => identificadores.has(identificador) && !tomadas.has(chave),
    ),
  );
}

function preparar(
  rascunho: ExigenciasDoRascunho,
  dados: DadosDasNovasExigencias,
  mapa: ReadonlyMap<string, string>,
) {
  const processo = processoVivoDasExigencias(dados.processo, dados.modalidadesOfertadas);
  const regrasDeComprovacao = rascunho.regrasDeComprovacao.map((regra) => {
    const formulario = formularioHerdadoDaRegra(regra, processo);
    return prepararRegra(regra, formulario, dados, { processo, mapa });
  });
  return { ...rascunho, regrasDeComprovacao };
}

function prepararRegra(
  regra: RegraDeComprovacao,
  formulario: string | null,
  dados: DadosDasNovasExigencias,
  contexto: { processo: ProcessoVivoDasExigencias; mapa: ReadonlyMap<string, string> },
): RegraDeComprovacao {
  return {
    ...regra,
    documento: documentoPreparado(regra, formulario, dados, contexto),
    itens: regra.itens?.map((item) => prepararRegra(item, formulario, dados, contexto)) ?? null,
  };
}

function documentoPreparado(
  regra: RegraDeComprovacao,
  formulario: string | null,
  dados: DadosDasNovasExigencias,
  contexto: { processo: ProcessoVivoDasExigencias; mapa: ReadonlyMap<string, string> },
) {
  if (!regra.documento) return null;
  return {
    ...prepararDocumento(regra.documento, formulario, dados, contexto.processo),
    chave: contexto.mapa.get(regra.identificadorNoRascunho) ?? null,
  };
}

function prepararDocumento(
  documento: ExigenciaDeDocumento,
  formulario: string | null,
  dados: DadosDasNovasExigencias,
  processo: ProcessoVivoDasExigencias,
): ExigenciaDeDocumento {
  return {
    ...documento,
    tipoDocumentoCodigo: codigoDoTipo(documento, dados),
    formularioCodigo: formularioDoDocumento(documento, formulario),
    condicoes: condicoesDaExigencia(documento, dados.modalidadesOfertadas),
    etapaChave: etapaValida(documento, processo),
  };
}

function codigoDoTipo(documento: ExigenciaDeDocumento, dados: DadosDasNovasExigencias): string {
  const tipo = dados.tiposDeDocumento.find(({ id }) => id === documento.tipoDocumentoId);
  if (tipo === undefined) throw new Error('Tipo de documento não encontrado no cadastro.');
  return tipo.codigo;
}

function etapaValida(documento: ExigenciaDeDocumento, processo: ProcessoVivoDasExigencias) {
  return etapaDeColetaValida(documento, processo.etapaIdPorChave) === null
    ? null
    : documento.etapaChave;
}
