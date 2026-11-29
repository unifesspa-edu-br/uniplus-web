import {
  BlocoSistemaCodigo,
  type OperadorCodigo,
  TipoPaginaFormularioCodigo,
  TipoRestricaoValorCodigo,
  TipoObrigatoriedadeCodigo,
  type TipoDeCampoCodigo,
} from '@uniplus/shared-data/configuracao';
import { codigoExigidoDoContrato } from '@uniplus/shared-data/utils';
import { EscolhaFaltando, escolhaExigida } from '../../shared/contrato';
import type { ConteudoDoFormulario } from '@uniplus/shared-inscricao/formulario';

type Conteudo = ConteudoDoFormulario<number, OperadorCodigo, TipoDeCampoCodigo>;
type Item = NonNullable<Conteudo['itens']>[number];
type Grupo = NonNullable<Conteudo['grupos']>[number];
type Termo = NonNullable<Conteudo['termos']>[number];
type Regras = Item['regras'] | Grupo['regras'] | Termo['regras'];

function tipoDeObrigatoriedade(tipo: string | null): TipoObrigatoriedadeCodigo {
  return escolhaExigida(TipoObrigatoriedadeCodigo, tipo, 'a obrigatoriedade');
}

/** As regras com o tipo de obrigatoriedade no membro do enum do contrato. */
function regrasParaOModelo<R extends Regras>(regras: R) {
  const { obrigatoriedade } = regras;
  return {
    ...regras,
    obrigatoriedade: { ...obrigatoriedade, tipo: tipoDeObrigatoriedade(obrigatoriedade.tipo) },
  };
}

function restricoesParaOModelo(restricoes: Item['regras']['restricoes']) {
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

/** O impedimento sem condição ou sem mensagem não vira pedido: falta a pessoa preencher. */
function impedimentoParaOModelo(impedimento: Item['regras']['impedimento']) {
  if (!impedimento) return impedimento;
  const { quando, mensagem } = impedimento;
  if (quando === null || quando === undefined)
    throw new EscolhaFaltando('a condição do impedimento');
  if (mensagem === null || mensagem === undefined || mensagem.trim() === '') {
    throw new EscolhaFaltando('a mensagem do impedimento');
  }
  return { quando, mensagem };
}

function itemParaOModelo(item: Item) {
  return {
    ...item,
    regras: {
      ...regrasParaOModelo(item.regras),
      impedimento: impedimentoParaOModelo(item.regras.impedimento),
      restricoes: restricoesParaOModelo(item.regras.restricoes),
    },
  };
}

/** Os itens, com a obrigatoriedade no código do contrato. */
export function itensParaOModelo(itens: Conteudo['itens']) {
  return itens?.map(itemParaOModelo) ?? [];
}

/** Os grupos, com a obrigatoriedade deles e a dos subitens no código do contrato. */
export function gruposParaOModelo(grupos: Conteudo['grupos']) {
  return (
    grupos?.map((grupo) => ({
      ...grupo,
      regras: regrasParaOModelo(grupo.regras),
      subitens: grupo.subitens.map(itemParaOModelo),
    })) ?? []
  );
}

/** Os termos, com a obrigatoriedade no código do contrato. */
export function termosParaOModelo(termos: Conteudo['termos']) {
  return termos?.map((termo) => ({ ...termo, regras: regrasParaOModelo(termo.regras) })) ?? [];
}

/**
 * As páginas, com o tipo e o bloco no membro do enum do contrato.
 *
 * @throws Error quando o tipo ou o bloco não existe no contrato: os dois vêm da API ou das
 * constantes do editor, então um valor desconhecido é defeito do código, não da pessoa que preenche.
 */
export function paginasParaOModelo<
  E extends { readonly tipo: string; readonly bloco: string | null },
>(paginas: readonly E[] | null | undefined) {
  return (
    paginas?.map((pagina) => ({
      ...pagina,
      tipo: codigoExigidoDoContrato(TipoPaginaFormularioCodigo, pagina.tipo, 'tipo de página'),
      bloco:
        pagina.bloco === null
          ? null
          : codigoExigidoDoContrato(BlocoSistemaCodigo, pagina.bloco, 'bloco da página'),
    })) ?? []
  );
}
