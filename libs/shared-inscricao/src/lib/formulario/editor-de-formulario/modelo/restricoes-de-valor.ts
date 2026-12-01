import type { CodigoDoTipoDeRestricao } from '../../codigos-do-contrato';
import {
  DadoDoFormulario,
  ItemDoFormulario,
  LimiteDeDataNoWire,
  OpcoesCondicionadas,
  RestricaoDeValor,
} from './tipos';
import type { TipoDeRestricaoOferecido } from './tipos-de-restricao';

export const RESTRICAO_FAIXA_NUMERICA = 'FAIXA_NUMERICA' satisfies CodigoDoTipoDeRestricao;
export const RESTRICAO_TAMANHO_TEXTO = 'TAMANHO_TEXTO' satisfies CodigoDoTipoDeRestricao;
export const RESTRICAO_OPCOES_PERMITIDAS = 'OPCOES_PERMITIDAS' satisfies CodigoDoTipoDeRestricao;
export const RESTRICAO_OPCOES_DAS_RESPOSTAS =
  'OPCOES_DAS_RESPOSTAS' satisfies CodigoDoTipoDeRestricao;
export const RESTRICAO_MUNICIPIOS_DA_UF = 'MUNICIPIOS_DA_UF' satisfies CodigoDoTipoDeRestricao;
export const RESTRICAO_FAIXA_DE_DATA = 'FAIXA_DE_DATA' satisfies CodigoDoTipoDeRestricao;

export const LIMITE_EM_DATA_FIXA = 'DATA_FIXA';
export const LIMITE_CONTADO_DO_ENVIO = 'ENVIO';

/** As casas decimais que a faixa admite: as do edital (`FormaDoItem.CasasDecimaisDaFaixa`). */
export const CASAS_DECIMAIS_DA_FAIXA = 4;

/** Sobre quais condições do campo uma restrição de opções faz sentido. */
export interface CondicoesDoAcrescimo {
  /** O domínio do dado enumera valores, para as opções permitidas os marcarem. */
  readonly temValoresConhecidos: boolean;
  /** Há campo anterior de onde as opções venham. */
  readonly temFontesDeOpcoes: boolean;
}

/**
 * As restrições que o administrador pode acrescentar ao campo: as que a API oferece ao tipo de campo
 * — ela filtra —, na ordem dela, menos as que o campo já tem (uma por tipo), as opções permitidas
 * sem valores conhecidos para marcar, as opções das respostas sem campo anterior de onde venham e
 * as que a tela põe sozinha. O editor só retira da lista: nunca acrescenta o que a API não ofereceu.
 * A API não oferece o formato do texto; ele vem do dado no catálogo.
 */
export function restricoesParaAcrescentar(
  item: ItemDoFormulario,
  oferecidas: readonly TipoDeRestricaoOferecido[],
  condicoes: CondicoesDoAcrescimo,
): readonly TipoDeRestricaoOferecido[] {
  const presentes = new Set((item.regras.restricoes ?? []).map((restricao) => restricao.tipo));
  return oferecidas.filter(
    ({ codigo }) => !presentes.has(codigo) && cabeNoCampo(codigo, condicoes),
  );
}

function cabeNoCampo(codigo: CodigoDoTipoDeRestricao, condicoes: CondicoesDoAcrescimo): boolean {
  if (codigo === RESTRICAO_OPCOES_PERMITIDAS) return condicoes.temValoresConhecidos;
  if (codigo === RESTRICAO_OPCOES_DAS_RESPOSTAS) return condicoes.temFontesDeOpcoes;
  return codigo !== RESTRICAO_MUNICIPIOS_DA_UF;
}

/**
 * A restrição recém-acrescentada, ainda sem limite nem valor: o problema dela orienta o preenchimento.
 * A API não oferece o formato do texto; ele vem do dado no catálogo.
 */
export function restricaoNova(tipo: CodigoDoTipoDeRestricao): RestricaoDeValor {
  switch (tipo) {
    case RESTRICAO_OPCOES_PERMITIDAS:
      return { tipo, entradas: [entradaDeOpcoesNova()] };
    case RESTRICAO_OPCOES_DAS_RESPOSTAS:
      return { tipo, dados: [] };
    case RESTRICAO_FAIXA_DE_DATA:
      return { tipo, dataMinima: null, dataMaxima: null };
    default:
      return { tipo, minimo: null, maximo: null };
  }
}

/** O grupo de opções novo: sem condição — vale sempre — e sem valor, que o problema dele pede. */
export function entradaDeOpcoesNova(): OpcoesCondicionadas {
  return { quando: null, valores: [] };
}

/** O limite novo, na referência escolhida: a data fixa ainda sem data, ou o dia do envio sem deslocamento. */
export function limiteDeDataNovo(referencia: string): LimiteDeDataNoWire {
  return referencia === LIMITE_EM_DATA_FIXA
    ? { ancora: referencia, data: null }
    : { ancora: LIMITE_CONTADO_DO_ENVIO, anos: 0, dias: 0 };
}

/**
 * Se toda resposta possível do campo de onde vêm as opções é opção do campo que as recebe
 * (`ConferenciaNoCatalogo.OpcoesDaFonteCabemNoAlvo`): o mesmo domínio e, quando os dois enumeram os
 * valores, os da fonte contidos nos do alvo; quando nenhum enumera, a mesma fonte de valores.
 */
export function opcoesDaFonteCabemNoAlvo(
  alvo: DadoComValores,
  fonte: DadoComValores,
  dominiosDinamicos: ReadonlyMap<string, readonly string[]> = new Map(),
): boolean {
  if (fonte.dominio.codigo !== alvo.dominio.codigo) return false;
  const daFonte = valoresDoDominio(fonte, dominiosDinamicos);
  const doAlvo = valoresDoDominio(alvo, dominiosDinamicos);
  if (daFonte === null && doAlvo === null) return mesmaFonteDeValores(fonte, alvo);
  return daFonte !== null && doAlvo !== null && [...daFonte].every((valor) => doAlvo.has(valor));
}

function mesmaFonteDeValores(a: DadoComValores, b: DadoComValores): boolean {
  return (a.fonteValores?.codigo ?? null) === (b.fonteValores?.codigo ?? null);
}

/**
 * Os campos de onde as opções do campo podem vir: os citáveis por ele — anteriores ou conhecidos
 * antes do formulário — cujas opções cabem nas dele, em ordem de nome.
 */
export function fontesDasOpcoes(
  catalogo: readonly DadoDoFormulario[],
  citaveis: ReadonlySet<string>,
  alvoCodigo: string,
): readonly DadoDoFormulario[] {
  const alvo = catalogo.find((dado) => dado.codigo === alvoCodigo);
  if (alvo === undefined) return [];
  return catalogo
    .filter((dado) => ehFonteDasOpcoes(dado, alvo, citaveis))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function ehFonteDasOpcoes(
  dado: DadoDoFormulario,
  alvo: DadoDoFormulario,
  citaveis: ReadonlySet<string>,
): boolean {
  return (
    dado.codigo !== alvo.codigo && citaveis.has(dado.codigo) && opcoesDaFonteCabemNoAlvo(alvo, dado)
  );
}

type DadoComValores = Pick<
  DadoDoFormulario,
  'codigo' | 'dominio' | 'fonteValores' | 'valoresDominio'
>;

/** Os valores enumerados do domínio — do catálogo ou do processo —; nulo no domínio que não os enumera. */
function valoresDoDominio(
  dado: DadoComValores,
  dominiosDinamicos: ReadonlyMap<string, readonly string[]>,
): ReadonlySet<string> | null {
  if ((dado.valoresDominio ?? []).length > 0) return new Set(dado.valoresDominio);
  const dinamicos = dominiosDinamicos.get(dado.codigo);
  return dinamicos === undefined ? null : new Set(dinamicos);
}
