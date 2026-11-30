import {
  type ConsequenciaDoDescumprimentoCodigo,
  OperadorCodigo,
  TipoDeCampoCodigo,
  TipoRestricaoValorCodigo,
  type DefinirFormularioRequest,
  type DefinirItensDoFormularioRequest,
  type DefinirTermosDoFormularioRequest,
} from '@uniplus/shared-data/selecao';
import {
  conteudoComCodigos,
  conteudoParaEnvio,
  semDadosBasicos,
  semDadosBasicosInalterados,
  type TrocaDeCodigos,
  type ConteudoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import {
  BlocoSistemaCodigo,
  TipoPaginaFormularioCodigo,
  TipoObrigatoriedadeCodigo,
} from '@uniplus/shared-data/selecao';
import { codigoDoContrato, codigoExigidoDoContrato } from '@uniplus/shared-data/utils';
import type {
  PaginaDoFormulario,
  ExibicaoEObrigatoriedade,
  GrupoDoFormulario,
  Impedimento,
  ItemDoFormulario,
  TermoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import { camposComImpedimentoIncompleto, impedimentoCompleto } from './impedimentos-do-formulario';

function regras<O>(valor: ExibicaoEObrigatoriedade<O>) {
  return {
    ...valor,
    obrigatoriedade: {
      ...valor.obrigatoriedade,
      tipo: codigoExigidoDoContrato(
        TipoObrigatoriedadeCodigo,
        valor.obrigatoriedade.tipo ?? '',
        'tipo de obrigatoriedade',
      ),
    },
  };
}

export function paginaParaEnvio<O>(pagina: PaginaDoFormulario<O>) {
  const tipo = codigoExigidoDoContrato(TipoPaginaFormularioCodigo, pagina.tipo, 'tipo de página');
  return { ...pagina, tipo, bloco: codigoDoContrato(BlocoSistemaCodigo, pagina.bloco ?? '') };
}

function restricoesParaEnvio<N, O>(restricoes: ItemDoFormulario<N, O>['regras']['restricoes']) {
  return restricoes == null
    ? restricoes
    : restricoes.map((restricao) => ({
        ...restricao,
        tipo: codigoExigidoDoContrato(
          TipoRestricaoValorCodigo,
          restricao.tipo,
          'tipo de restrição',
        ),
      }));
}

/**
 * O impedimento do pedido exige a condição e a mensagem. `itensParaEnvio` não monta o pedido
 * enquanto algum impedimento estiver incompleto; aqui um incompleto interrompe a montagem.
 */
function impedimentoParaEnvio<O>(impedimento: Impedimento<O> | null | undefined) {
  if (impedimento == null) return impedimento;
  const completo = impedimentoCompleto(impedimento);
  if (completo === null) {
    throw new Error('O impedimento do campo precisa da condição e da mensagem para o envio.');
  }
  return completo;
}

export function itemParaEnvio<N, O, T>(item: ItemDoFormulario<N, O, T>) {
  return {
    ...item,
    regras: {
      ...item.regras,
      ...regras(item.regras),
      restricoes: restricoesParaEnvio(item.regras.restricoes),
      impedimento: impedimentoParaEnvio(item.regras.impedimento),
    },
  };
}

export function grupoParaEnvio<N, O, T>(grupo: GrupoDoFormulario<N, O, T>) {
  return { ...grupo, regras: regras(grupo.regras), subitens: grupo.subitens.map(itemParaEnvio) };
}

export function termoParaEnvio<O>(termo: TermoDoFormulario<O>) {
  return { ...termo, regras: regras(termo.regras) };
}

function semSecaoSeNecessario<T extends { readonly paginaCodigo?: string | null }>(
  item: T,
  semSecao: boolean,
): T {
  return semSecao ? { ...item, paginaCodigo: null } : item;
}

/**
 * Do texto da tela para o enum do contrato. O pedido não aceita operador nem tipo de campo vazios;
 * um código fora do contrato interrompe a montagem, como já acontece com o tipo da página.
 */
const CODIGOS_DA_SELECAO: TrocaDeCodigos<
  string | null,
  string | null,
  OperadorCodigo,
  TipoDeCampoCodigo
> = {
  operador: (codigo) => codigoExigidoDoContrato(OperadorCodigo, codigo ?? '', 'operador'),
  tipoDeCampo: (codigo) =>
    codigoExigidoDoContrato(TipoDeCampoCodigo, codigo ?? '', 'tipo de campo'),
};

/** O formulário com a fase resolvida para o id, como o cabeçalho o envia. */
export interface CabecalhoDoFormulario {
  readonly faseId: string;
  readonly obrigatorio: boolean;
  readonly consequenciaDaFaltaDeEnvio: ConsequenciaDoDescumprimentoCodigo | null;
  readonly inicioDoEnvio?: string | null;
  readonly fimDoEnvio?: string | null;
  readonly conteudo: ConteudoDoFormulario;
}

/**
 * O cabeçalho para o PUT: fase, título, obrigatoriedade, consequência da falta de envio e páginas,
 * sem a seção dos dados básicos, que a API repõe.
 */
export function cabecalhoParaEnvio(cabecalho: CabecalhoDoFormulario): DefinirFormularioRequest {
  const { faseId, obrigatorio, consequenciaDaFaltaDeEnvio, inicioDoEnvio, fimDoEnvio, conteudo } =
    cabecalho;
  return {
    faseId,
    titulo: conteudo.titulo,
    obrigatorio,
    consequenciaDaFaltaDeEnvio,
    ...(inicioDoEnvio == null ? {} : { inicioDoEnvio }),
    ...(fimDoEnvio == null ? {} : { fimDoEnvio }),
    paginas: paginasParaEnvio(conteudo),
  };
}

function paginasParaEnvio(conteudo: ConteudoDoFormulario) {
  const comCodigos = conteudoComCodigos(semDadosBasicos(conteudo), CODIGOS_DA_SELECAO);
  return (comCodigos.paginas ?? []).map(paginaParaEnvio);
}

/** Os itens e grupos para o PUT, incluindo o documento quando as opções mudaram. */
export function itensParaEnvio(
  conteudo: ConteudoDoFormulario,
  lido: ConteudoDoFormulario,
  valoresDoDocumento: readonly string[] | null,
): DefinirItensDoFormularioRequest | null {
  if (camposComImpedimentoIncompleto(conteudo).length > 0) return null;
  const selecionado = semDadosBasicosInalterados(conteudo, lido, valoresDoDocumento);
  return prepararItensParaEnvio(selecionado, false);
}

/** Retira as seções para gravar os itens antes de reorganizá-las. */
export function itensParaEnvioSemSecao(
  conteudo: ConteudoDoFormulario,
): DefinirItensDoFormularioRequest | null {
  if (camposComImpedimentoIncompleto(conteudo).length > 0) return null;
  return prepararItensParaEnvio(semDadosBasicos(conteudo), true);
}

function prepararItensParaEnvio(
  conteudo: ConteudoDoFormulario,
  semSecao: boolean,
): DefinirItensDoFormularioRequest | null {
  const enviado = conteudoParaEnvio(conteudo);
  return enviado === null ? null : montarItensParaEnvio(enviado, semSecao);
}

function montarItensParaEnvio(
  enviado: ConteudoDoFormulario<number>,
  semSecao: boolean,
): DefinirItensDoFormularioRequest {
  const { itens, grupos } = conteudoComCodigos(enviado, CODIGOS_DA_SELECAO);
  return {
    itens: (itens ?? []).map((item) => semSecaoSeNecessario(itemParaEnvio(item), semSecao)),
    grupos: (grupos ?? []).map((grupo) => semSecaoSeNecessario(grupoParaEnvio(grupo), semSecao)),
  };
}

export function termosParaEnvio(conteudo: ConteudoDoFormulario): DefinirTermosDoFormularioRequest {
  return {
    termos: (conteudoComCodigos(conteudo, CODIGOS_DA_SELECAO).termos ?? []).map(termoParaEnvio),
  };
}
