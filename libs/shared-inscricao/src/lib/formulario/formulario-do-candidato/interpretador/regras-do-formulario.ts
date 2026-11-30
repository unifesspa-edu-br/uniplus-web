/**
 * As regras de um formulário, as respostas simuladas e a avaliação, na forma em que a API as publica
 * e as devolve (ADR-0139 da API). O interpretador só conhece este vocabulário: operadores, tipos de
 * restrição, obrigatoriedades e estados. Nenhum dado e nenhuma regra específica vivem aqui.
 *
 * Os tipos espelham o contrato da API. Quem chama passa os tipos gerados do OpenAPI, e o compilador
 * acusa a divergência quando o contrato muda.
 */

import type { CodigoDoFormato, CodigoDoTipoDeRestricao } from '../../codigos-do-contrato';

/** Um valor JSON qualquer: a resposta de um campo, o valor de uma condição. */
export type ValorJson =
  | string
  | number
  | boolean
  | null
  | readonly ValorJson[]
  | { readonly [chave: string]: ValorJson };

/**
 * Uma condição sobre um dado: `{ dado, operador, valor }`. O valor chega como qualquer JSON — o contrato o
 * declara sem forma — e a leitura das regras confere se ele cabe no operador. O operador ausente ou
 * desconhecido é recusado na leitura.
 */
export interface CondicaoDasRegras {
  readonly dado: string;
  readonly operador: string | null;
  readonly valor?: unknown;
}

/**
 * Um predicado na forma normal disjuntiva: a lista externa é o OU de cláusulas, e cada cláusula é o E
 * de condições. Nulo é ausência de condição; a lista vazia é o predicado sem cláusula, que avalia falso.
 */
export type PredicadoDasRegras = readonly (readonly CondicaoDasRegras[])[] | null | undefined;

export interface OpcoesCondicionadasDasRegras {
  readonly quando?: PredicadoDasRegras;
  readonly valores?: readonly string[] | null;
}

/**
 * Um limite da faixa de data: `DATA_FIXA` com a data `AAAA-MM-DD`, ou `ENVIO` com os anos e os dias
 * somados ao dia do envio — o que falta vale zero.
 */
export interface LimiteDeDataDasRegras {
  readonly ancora: string;
  readonly data?: string | null;
  readonly anos?: number | null;
  readonly dias?: number | null;
}

export interface RestricaoDasRegras {
  readonly tipo: CodigoDoTipoDeRestricao;
  readonly minimo?: number | null;
  readonly maximo?: number | null;
  readonly entradas?: readonly OpcoesCondicionadasDasRegras[] | null;
  readonly dados?: readonly string[] | null;
  readonly dataMinima?: LimiteDeDataDasRegras | null;
  readonly dataMaxima?: LimiteDeDataDasRegras | null;
}

export interface ImpedimentoDasRegras {
  readonly quando?: PredicadoDasRegras;
  readonly mensagem?: string | null;
}

/** A obrigatoriedade: o tipo e, só em `QUANDO`, o predicado. */
export interface ObrigatoriedadeDasRegras {
  readonly tipo: string;
  readonly predicado?: PredicadoDasRegras;
}

/** O que decide se um elemento aparece e se é obrigatório. */
export interface ExibicaoEObrigatoriedadeDasRegras {
  readonly exibicao?: PredicadoDasRegras;
  readonly obrigatoriedade: ObrigatoriedadeDasRegras;
}

export interface RegrasDoItemDasRegras extends ExibicaoEObrigatoriedadeDasRegras {
  readonly restricoes?: readonly RestricaoDasRegras[] | null;
  readonly impedimento?: ImpedimentoDasRegras | null;
}

export interface ItemDasRegras {
  readonly dadoCodigo: string;
  readonly regras: RegrasDoItemDasRegras;
  readonly oferta?: readonly string[] | null;
  readonly formato?: CodigoDoFormato | null;
  readonly multivalorado?: boolean | null;
  readonly quantidadeMinimaDeEscolhas?: number | null;
  readonly quantidadeMaximaDeEscolhas?: number | null;
}

/** A contagem de ocorrências de um grupo repetível. */
export interface OcorrenciasDoGrupoDasRegras {
  readonly minimo: number;
  readonly maximo?: number | null;
  readonly incluiCandidato: boolean;
}

export interface GrupoDasRegras {
  readonly codigo: string;
  readonly ocorrencias: OcorrenciasDoGrupoDasRegras;
  readonly regras: ExibicaoEObrigatoriedadeDasRegras;
  readonly subitens?: readonly ItemDasRegras[] | null;
}

export interface PaginaDasRegras {
  readonly codigo: string;
  readonly exibicao?: PredicadoDasRegras;
  readonly itens?: readonly ItemDasRegras[] | null;
  readonly grupos?: readonly GrupoDasRegras[] | null;
}

export interface TermoDasRegras {
  readonly codigo: string;
  readonly regras: ExibicaoEObrigatoriedadeDasRegras;
}

export interface RegraDeDerivacaoDasRegras {
  readonly quando?: PredicadoDasRegras;
  readonly contribui?: string | null;
}

export interface DerivacaoDasRegras {
  readonly dadoCodigo: string;
  readonly booleano: boolean;
  readonly regras?: readonly RegraDeDerivacaoDasRegras[] | null;
}

export interface AgregadoDasRegras {
  readonly codigo: string;
  readonly grupoCodigo: string;
  readonly dadoDeMembro: string;
  readonly operacao: string;
}

/** As regras de um formulário, como o formulário apresentado as traz em `regras`. */
export interface RegrasDoFormulario {
  readonly paginas?: readonly PaginaDasRegras[] | null;
  readonly termos?: readonly TermoDasRegras[] | null;
  readonly derivacoes?: readonly DerivacaoDasRegras[] | null;
  readonly agregados?: readonly AgregadoDasRegras[] | null;
}

/** Uma ocorrência de grupo repetível: a identidade própria dela e as respostas, por dado. */
export interface OcorrenciaSimulada {
  readonly id: string;
  readonly respostas?: Readonly<Record<string, ValorJson>> | null;
}

export interface DataDeReferenciaDoDado {
  readonly dado: string;
  readonly data: string;
}

/**
 * As respostas simuladas: as do formulário, por dado; as ocorrências de cada grupo; as seções dadas
 * como concluídas, pelo código delas nas regras; e os pressupostos, dados conhecidos de fora do
 * formulário. É o corpo da avaliação sem cadastro da API, menos as regras.
 */
export interface SimulacaoDoFormulario {
  readonly datasDeReferenciaDosDados?: readonly DataDeReferenciaDoDado[];
  readonly respostas?: Readonly<Record<string, ValorJson>> | null;
  readonly grupos?: Readonly<Record<string, readonly OcorrenciaSimulada[] | null>> | null;
  readonly paginasConcluidas?: readonly string[] | null;
  readonly pressupostos?: Readonly<Record<string, ValorJson>> | null;
  /** O envio contra o qual contam os limites de data; sem ele, o limite contado do envio fica indeterminado. */
  readonly envio?: EnvioDasRespostas | null;
}

/** O instante do envio e o fuso em que ele vira o dia do envio, como na avaliação sem cadastro da API. */
export interface EnvioDasRespostas {
  readonly instante: string;
  readonly fuso: string;
}

/** As opções que o campo de escolha permite; definitivas quando nenhuma resposta pendente pode mudá-las. */
export interface OpcoesVigentes {
  /** Opcional e anulável no contrato da API; o interpretador sempre o preenche. */
  readonly codigos?: readonly string[] | null;
  readonly definitivas: boolean;
}

export interface PaginaAvaliada {
  readonly codigo: string;
  readonly visivel: string;
}

export interface RegrasDoCampoAvaliadas {
  readonly visivel: string;
  readonly obrigatorio: string;
  readonly restricoesVioladas: readonly string[];
  readonly impedido: string;
}

export interface CampoAvaliado {
  readonly dadoCodigo: string;
  readonly paginaCodigo: string;
  readonly estado: string;
  readonly regras: RegrasDoCampoAvaliadas;
  readonly opcoes: OpcoesVigentes | null;
}

export interface OcorrenciaAvaliada {
  readonly id: string;
  readonly estado: string;
  readonly campos: readonly CampoAvaliado[];
}

export interface ExibicaoEObrigatoriedadeAvaliadas {
  readonly visivel: string;
  readonly obrigatorio: string;
}

export interface OcorrenciasAvaliadas {
  readonly contagemValida: boolean;
  readonly ocorrenciaDoCandidatoValida: boolean;
  readonly lista: readonly OcorrenciaAvaliada[];
}

export interface GrupoAvaliado {
  readonly codigo: string;
  readonly paginaCodigo: string;
  readonly estado: string;
  readonly regras: ExibicaoEObrigatoriedadeAvaliadas;
  readonly ocorrencias: OcorrenciasAvaliadas;
}

export interface TermoAvaliado {
  readonly codigo: string;
  readonly visivel: string;
  readonly obrigatorio: string;
}

/** A avaliação do formulário, na forma que a avaliação sem cadastro da API devolve. */
export interface AvaliacaoDoFormulario {
  readonly paginas: readonly PaginaAvaliada[];
  readonly campos: readonly CampoAvaliado[];
  readonly grupos: readonly GrupoAvaliado[];
  readonly termos: readonly TermoAvaliado[];
  readonly recusasDasEscolhas?: readonly { readonly campo: string; readonly codigo: string }[];
}
