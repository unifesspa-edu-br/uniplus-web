import type { ModeloFormularioView } from '@uniplus/shared-data/configuracao';
import {
  predicadoComOperadores,
  type ClausulasNoWire,
  type ExibicaoEObrigatoriedade,
  type GrupoDoFormulario,
  type ItemDoFormulario,
  type PaginaDoFormulario,
  type RestricaoDeValor,
  type TermoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import { codigoDaResposta, type CodigoERotulo } from '../../shared/contrato';

type Conteudo = ModeloFormularioView['conteudo'];
type ItemDaResposta = Conteudo['itens'][number];
type RegrasDaResposta = ItemDaResposta['regras'];
type RestricaoDaResposta = RegrasDaResposta['restricoes'][number];
type ExibicaoDaResposta = Conteudo['grupos'][number]['regras'];

type Predicado = ClausulasNoWire<CodigoERotulo> | null;

function predicado(clausulas: Predicado): ClausulasNoWire | null {
  return predicadoComOperadores(clausulas, codigoDaResposta);
}

function restricao(r: RestricaoDaResposta): RestricaoDeValor<number> {
  return {
    ...r,
    tipo: r.tipo.codigo,
    entradas: r.entradas?.map((entrada) => ({ ...entrada, quando: predicado(entrada.quando) })),
  };
}

function exibicaoEObrigatoriedade(regras: ExibicaoDaResposta): ExibicaoEObrigatoriedade {
  return {
    exibicao: predicado(regras.exibicao),
    obrigatoriedade: {
      tipo: regras.obrigatoriedade.tipo.codigo,
      predicado: predicado(regras.obrigatoriedade.predicado),
    },
  };
}

function item(i: ItemDaResposta): ItemDoFormulario<number> {
  const { impedimento, restricoes } = i.regras;
  return {
    ...i,
    apresentacao: { ...i.apresentacao, tipoDeCampo: i.apresentacao.tipoDeCampo.codigo },
    regras: {
      ...exibicaoEObrigatoriedade(i.regras),
      restricoes: restricoes.map(restricao),
      impedimento: impedimento && { ...impedimento, quando: predicado(impedimento.quando) },
    },
  };
}

/** As páginas da resposta, com o tipo, o bloco e cada operador reduzidos ao código. */
export function paginasDaResposta(paginas: Conteudo['paginas']): PaginaDoFormulario[] {
  return paginas.map((pagina) => ({
    ...pagina,
    tipo: pagina.tipo.codigo,
    bloco: pagina.bloco === null ? null : pagina.bloco.codigo,
    exibicao: predicado(pagina.exibicao),
  }));
}

/** Os itens da resposta na forma que o editor guarda: só o código de cada enumeração. */
export function itensDaResposta(itens: Conteudo['itens']): ItemDoFormulario<number>[] {
  return itens.map(item);
}

/** Os grupos da resposta, com os subitens, na forma que o editor guarda. */
export function gruposDaResposta(grupos: Conteudo['grupos']): GrupoDoFormulario<number>[] {
  return grupos.map((grupo) => ({
    ...grupo,
    regras: exibicaoEObrigatoriedade(grupo.regras),
    subitens: grupo.subitens.map(item),
  }));
}

/** Os termos da resposta na forma que o editor guarda. */
export function termosDaResposta(termos: Conteudo['termos']): TermoDoFormulario[] {
  return termos.map((termo) => ({ ...termo, regras: exibicaoEObrigatoriedade(termo.regras) }));
}
