import { ehDadoDeCampo } from './citacao-de-dado-calculado';
/**
 * Condições sobre dados do candidato: o predicado em forma normal disjuntiva que o gatilho de
 * uma exigência documental, o critério de desempate e a regra de um item de formulário
 * escrevem. As CLÁUSULAS se combinam por OU; as condições de dentro de uma cláusula, por E.
 *
 * O que este módulo decide — que forma o valor tem, o que a condição alcança — é espelho do que
 * o servidor confere (ADR-0111), e por isso cada regra daqui tem contrapartida no validador de
 * predicado do domínio. O que ele NÃO faz é escrever a lista de dados nem os operadores que cada
 * um admite: ambos são catálogo institucional e chegam pela API.
 *
 * Nada aqui conhece o modelo de um módulo: as funções trabalham sobre a tripla
 * `{dado, operador, valor}` e, quando há alternativas, sobre a lista de condições com o número
 * da cláusula em que cada uma vive.
 */

import { CodigoComRotulo } from '@uniplus/shared-ui/components';

/** Os quatro domínios que o vocabulário distingue, no formato que o wire usa. */
export type TipoDeDominio = 'BOOLEANO' | 'NUMERICO' | 'CATEGORICO_ESTATICO' | 'CATEGORICO_DINAMICO';

/**
 * O que o editor precisa saber de um dado do catálogo. É estrutural de propósito: o DTO da
 * API satisfaz esta forma sem que a biblioteca dependa dele.
 */
export interface DadoDoCatalogo {
  readonly codigo: string;
  readonly nome: string;
  readonly dominio: CodigoComRotulo<string>;
  readonly valoresDominio?: readonly string[] | null;
  readonly binding: string;
  readonly dependencias?: readonly string[];
  readonly pontoResolucao?: string;
  readonly origem?: CodigoComRotulo<string>;
  /**
   * As comparações que a API admite para o dado, na ordem de oferta — a primeira é a padrão.
   * Vazia quando o dado não pode ser citado em regra.
   */
  readonly operadoresAdmitidos: readonly CodigoComRotulo<string>[];
  /** De onde vêm os valores do categórico (`MUNICIPIOS`, `OPCOES_DO_PROCESSO`...); nulo nos demais. */
  readonly fonteValores?: CodigoComRotulo<string> | null;
  /** Os valores do categórico com a descrição que o cadastro deu a cada um, quando há. */
  readonly valoresDominioDeclarados?: readonly ValorDoCatalogo[] | null;
  /** Se a proteção de dados aprovou a proteção do dado; sem a aprovação, o dado não aceita vínculo novo. */
  readonly protecaoAprovada?: boolean;
}

/** Um valor do domínio declarado no catálogo, com a descrição que a tela mostra no lugar do código. */
export interface ValorDoCatalogo {
  readonly codigo: string;
  readonly descricao?: string | null;
}

/**
 * Um dado do catálogo na forma que a tela precisa: o domínio resolvido em um dos quatro
 * tipos, e os valores que ele aceita quando são conhecidos de antemão.
 */
export interface DadoEscolhivel {
  readonly codigo: string;
  readonly nome: string;
  readonly tipoDominio: TipoDeDominio;
  /** As comparações que o dado admite, na ordem de oferta; a primeira é a padrão. */
  readonly operadoresAdmitidos: readonly CodigoComRotulo<string>[];
  /** Os valores declarados, quando o domínio é categórico estático; vazio nos demais. */
  readonly valores: readonly string[];
  /** A descrição de cada valor que tem uma, pelo código; o valor sem descrição se mostra pelo código. */
  readonly rotulos?: ReadonlyMap<string, string>;
  /**
   * Se o dado é perguntado ao candidato no formulário. O derivado — modalidade, faixa
   * etária, renda — resolve por outro caminho e nunca vira campo.
   */
  readonly coletavel: boolean;
  /**
   * O valor é um município, escolhido pela busca no Geo e gravado pelo código IBGE. O domínio não
   * é enumerado: o servidor confere só a forma do código (ADR-0090).
   */
  readonly municipio?: boolean;
  /** Motivo pelo qual o dado só pode permanecer em condições que já o citam. */
  readonly soSeMantemOndeJaCitado?:
    | 'PROTECAO_PENDENTE'
    | 'FORA_DO_ALCANCE'
    | 'DOMINIO_DINAMICO_VAZIO';
}

/** A fonte dos valores do dado de município. */
export const FONTE_MUNICIPIOS = 'MUNICIPIOS';

/**
 * Traduz um dado do catálogo para o que a tela oferece, ou `null` quando o domínio dele não é
 * um dos quatro conhecidos.
 *
 * Categórico com valores declarados é ESTÁTICO — o domínio está no catálogo; sem eles é
 * DINÂMICO, e o domínio vem do que o próprio processo oferta. É a mesma leitura que o
 * comando faz ao montar o vocabulário, e descasá-la faria a tela oferecer operador que o
 * servidor recusa.
 */
export function dadoEscolhivel(dado: DadoDoCatalogo): DadoEscolhivel | null {
  const tipoDominio = tipoDoDominio(dado);
  if (tipoDominio === null) return null;
  return {
    codigo: dado.codigo,
    nome: dado.nome,
    tipoDominio,
    operadoresAdmitidos: dado.operadoresAdmitidos,
    valores: tipoDominio === 'CATEGORICO_ESTATICO' ? [...(dado.valoresDominio ?? [])] : [],
    coletavel: ehDadoDeCampo(dado.binding),
    ...atributosDeEscolha(dado),
  };
}

function atributosDeEscolha(dado: DadoDoCatalogo): Partial<DadoEscolhivel> {
  const rotulos = rotulosDeclarados(dado);
  return {
    ...(dado.protecaoAprovada === false ? { soSeMantemOndeJaCitado: 'PROTECAO_PENDENTE' } : {}),
    ...(rotulos.size > 0 ? { rotulos } : {}),
  };
}

function tipoDoDominio(dado: DadoDoCatalogo): TipoDeDominio | null {
  switch (dado.dominio.codigo) {
    case 'SIM_OU_NAO':
      return 'BOOLEANO';
    case 'NUMERICO':
      return dado.dominio.codigo;
    case 'OPCAO':
      return (dado.valoresDominio ?? []).length > 0 ? 'CATEGORICO_ESTATICO' : 'CATEGORICO_DINAMICO';
    default:
      return null;
  }
}

function rotulosDeclarados(dado: DadoDoCatalogo): ReadonlyMap<string, string> {
  const rotulos = new Map<string, string>();
  for (const valor of dado.valoresDominioDeclarados ?? []) {
    const descricao = valor.descricao?.trim() ?? '';
    if (descricao !== '') rotulos.set(valor.codigo, descricao);
  }
  return rotulos;
}

/** A comparação que uma condição nova sobre o dado começa usando; vazio quando o dado não admite nenhuma. */
export function operadorPadrao(dado: DadoEscolhivel): string {
  return dado.operadoresAdmitidos[0]?.codigo ?? '';
}

/** Como a tela mostra a comparação: pelo rótulo da API, ou pelo código quando o dado não a traz. */
export function rotuloDoOperador(dado: DadoEscolhivel, codigo: string): string {
  return dado.operadoresAdmitidos.find((opcao) => opcao.codigo === codigo)?.rotulo ?? codigo;
}

/** Como a tela mostra um valor do dado: pela descrição do cadastro, ou pelo código quando não há. */
export function rotuloDoValor(dado: DadoEscolhivel, valor: string): string {
  return dado.rotulos?.get(valor) ?? valor;
}

/**
 * Os dados que um editor oferece, na ordem do catálogo.
 *
 * Os dados de domínio dinâmico só entram quando o chamador sabe dizer que valores o processo
 * oferta para eles: sem isso, a tela proporia um valor que o servidor recusaria por não
 * conseguir conferir o domínio. `omitidos` são os dados que outro controle da tela já escreve.
 * O dado de município é a exceção: entra quando `comMunicipios` diz que o hospedeiro tem a busca
 * de onde a tela tira o valor.
 */
export function dadosEscolhiveis(
  dados: readonly DadoDoCatalogo[],
  dominiosDinamicos: ReadonlyMap<string, readonly string[]> = new Map(),
  omitidos: readonly string[] = [],
  comMunicipios = false,
): readonly DadoEscolhivel[] {
  return dados
    .filter((dado) => !omitidos.includes(dado.codigo))
    .map((dado) => oferecido(dado, dominiosDinamicos, comMunicipios))
    .filter((dado) => dado !== null);
}

/** Conserva as condições gravadas quando o domínio dinâmico ainda não tem valores. */
export function dadosEscolhiveisComCitacoes(
  dados: readonly DadoDoCatalogo[],
  dominios: ReadonlyMap<string, readonly string[]>,
  citados: ReadonlySet<string>,
  opcoes: { readonly omitidos: readonly string[]; readonly comMunicipios: boolean },
): readonly DadoEscolhivel[] {
  return dados
    .filter((dado) => !opcoes.omitidos.includes(dado.codigo))
    .flatMap((dado) => {
      const oferecido = dadosEscolhiveis([dado], dominios, [], opcoes.comMunicipios)[0];
      const escolhido = oferecido ?? (citados.has(dado.codigo) ? dadoCitado(dado) : null);
      return escolhido && escolhido.operadoresAdmitidos.length > 0 ? [escolhido] : [];
    });
}

function dadoCitado(dado: DadoDoCatalogo): DadoEscolhivel | null {
  const citado = dadoEscolhivel(dado);
  return citado && dado.fonteValores?.codigo === 'MODALIDADE' ? { ...citado, valores: [] } : citado;
}

function oferecido(
  view: DadoDoCatalogo,
  dominiosDinamicos: ReadonlyMap<string, readonly string[]>,
  comMunicipios: boolean,
): DadoEscolhivel | null {
  const dado = dadoEscolhivel(view);
  if (dado === null || dado.operadoresAdmitidos.length === 0) return null;
  if (view.fonteValores?.codigo === 'MODALIDADE') return comDominio(dado, dominiosDinamicos);
  if (dado.tipoDominio !== 'CATEGORICO_DINAMICO') return dado;
  if (comMunicipios && view.fonteValores?.codigo === FONTE_MUNICIPIOS) {
    return { ...dado, municipio: true };
  }
  return comDominio(dado, dominiosDinamicos);
}

function comDominio(
  dado: DadoEscolhivel,
  dominios: ReadonlyMap<string, readonly string[]>,
): DadoEscolhivel | null {
  const valores = dominios.get(dado.codigo) ?? [];
  return valores.length === 0 ? null : { ...dado, valores: [...valores] };
}

/** O nome de cada dado do catálogo, oferecido pelo editor ou não — para nomear a recusa. */
export function nomesDoCatalogo(dados: readonly DadoDoCatalogo[]): ReadonlyMap<string, string> {
  return new Map(dados.map((dado) => [dado.codigo, dado.nome]));
}
