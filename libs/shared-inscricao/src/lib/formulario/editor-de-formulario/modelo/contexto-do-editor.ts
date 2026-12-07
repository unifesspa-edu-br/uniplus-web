import type { ValoresDaTela } from './citacoes';
import { ehDadoCalculado } from '../../editor-de-condicoes/condicoes/citacao-de-dado-calculado';
import {
  dadosEscolhiveis,
  nomesDoCatalogo,
  type DadoEscolhivel,
} from '../../editor-de-condicoes/condicoes/dados-escolhiveis';
import { dadosDeMembroParaAcrescentar, dadosParaAcrescentar } from './catalogo-de-campos';
import {
  comDadosConhecidosAntes,
  dadosCitaveisPelaSecao,
  dadosCitaveisPeloItem,
  dadosCitaveisPelosTermos,
  dadosOferecidos,
  dadosQueExigemResposta,
  predicadosDasRegras,
  predicadosSobreRespostasAnteriores,
} from './citacoes';
import { FINALIDADE_INSCRICAO, LIMITES_DO_FORMULARIO } from './constantes';
import { quantidadeNoTeto } from './grupos';
import { impedimentoCabe } from './impedimento';
import { ufsAnteriores } from './itens';
import { type RecusasDoConteudo } from './recusas';
import { type TiposDeRestricaoDoEditor } from './tipos-de-restricao';
import { fontesDasOpcoes } from './restricoes-de-valor';
import {
  ESCOPO_CANDIDATO,
  type ConteudoDoFormulario,
  type DadoDoFormulario,
  type ItemDoFormulario,
  type PredicadoNoWire,
  type TermoDisponivel,
  type TipoDeCampoDoVocabulario,
} from './tipos';

/** O que o editor recebe do hospedeiro e de que depende tudo o que ele mostra. */
export interface EntradasDoEditor {
  readonly conteudo: ConteudoDoFormulario;
  readonly catalogo: readonly DadoDoFormulario[];
  readonly finalidade: string;
  readonly idBase: string;
  readonly disabled: boolean;
  readonly recusas: RecusasDoConteudo | null;
  readonly termosDisponiveis: readonly TermoDisponivel[];
  readonly dadosDaInscricao: readonly string[] | null;
  readonly dadosIndisponiveis: readonly string[];
  readonly dadosQueExigemRespostaPorFora: readonly string[];
  readonly remocoesTravadas: ReadonlyMap<string, string>;
  readonly tiposDeCampo: readonly TipoDeCampoDoVocabulario[];
  /** As condições citam município só quando o hospedeiro provê a busca de onde sai o valor. */
  readonly valores: ValoresDaTela;
  /** Os tipos de restrição que a API oferece por tipo de campo; o editor só os reduz, nunca os acrescenta. */
  readonly tiposDeRestricao: TiposDeRestricaoDoEditor;
}

/** O que o campo precisa para as regras sobre a própria resposta. */
export interface RegrasProprias extends OpcoesProprias, ImpedimentoProprio {}

interface OpcoesProprias {
  readonly valoresConhecidos: readonly string[];
  readonly fontesDeOpcoes: readonly { readonly codigo: string; readonly nome: string }[];
  readonly ufs: readonly { readonly codigo: string; readonly nome: string }[];
}

interface ImpedimentoProprio {
  readonly impedimentoPermitido: boolean;
  readonly dadosDoImpedimento: readonly DadoEscolhivel[];
}

/** As entradas do editor e o que se deriva delas, calculado uma vez por mudança. */
export interface ContextoDoEditor extends EntradasDoEditor {
  readonly catalogoDasDependencias: readonly DadoDoFormulario[];
  readonly dadosCalculadosSemDependencias: ReadonlySet<string>;
  /** O conteúdo com os dados da inscrição conhecidos antes de tudo; serve só às citações e nunca é gravado. */
  readonly conteudoParaCitacoes: ConteudoDoFormulario;
  /** O que este formulário não pode coletar: o que outra finalidade coleta e, fora da inscrição, todo dado da inscrição. */
  readonly naoColetaveisAqui: readonly string[];
  readonly nomes: ReadonlyMap<string, string>;
  readonly exigemResposta: ReadonlySet<string>;
  readonly desativados: ReadonlySet<string>;
  readonly paraAcrescentar: readonly DadoDoFormulario[];
  readonly dadosDeMembro: readonly DadoDoFormulario[];
  readonly noTeto: boolean;
  readonly dadosDoItem: ReadonlyMap<string, readonly DadoEscolhivel[]>;
  readonly regrasProprias: ReadonlyMap<string, RegrasProprias>;
  readonly dadosDaSecao: ReadonlyMap<string, readonly DadoEscolhivel[]>;
  readonly dadosDosTermos: readonly DadoEscolhivel[];
}

export type ContextoDaRemocao = Pick<
  ContextoDoEditor,
  'nomes' | 'catalogoDasDependencias' | 'dadosCalculadosSemDependencias'
>;

export function contextoDoEditor(entradas: EntradasDoEditor): ContextoDoEditor {
  const conteudoParaCitacoes = conteudoParaCitar(entradas);
  const escolhiveis = escolhiveisDo(entradas);
  const dadosDoItem = dadosQueOItemPodeCitar(conteudoParaCitacoes, escolhiveis);
  return {
    ...entradas,
    ...dadosDoFormulario(entradas),
    conteudoParaCitacoes,
    nomes: nomesDoCatalogo(entradas.catalogo),
    dadosDoItem,
    regrasProprias: regrasPropriasDosCampos({ entradas, conteudoParaCitacoes, dadosDoItem }),
    dadosDaSecao: dadosQueASecaoPodeCitar(conteudoParaCitacoes, escolhiveis),
    dadosDosTermos: dadosQueOsTermosPodemCitar(conteudoParaCitacoes, escolhiveis),
  };
}

function dependenciasDoCatalogo(entradas: EntradasDoEditor) {
  const catalogoDasDependencias =
    entradas.valores.lugar?.dadosCalculadosPeloProcesso === undefined ? entradas.catalogo : [];
  const dadosCalculadosSemDependencias = new Set(
    catalogoDasDependencias
      .filter((dado) => ehDadoCalculado(dado.binding) && dado.dependencias?.length === 0)
      .map((dado) => dado.codigo),
  );
  return { catalogoDasDependencias, dadosCalculadosSemDependencias };
}

function dadosDoFormulario(entradas: EntradasDoEditor) {
  const naoColetaveisAqui = dadosNaoColetaveisAqui(entradas);
  const { conteudo, catalogo } = entradas;
  return {
    naoColetaveisAqui,
    ...dependenciasDoCatalogo(entradas),
    exigemResposta: dadosQueExigemRespostaNoEditor(entradas),
    desativados: new Set(catalogo.filter((dado) => !dado.ativo).map((dado) => dado.codigo)),
    paraAcrescentar: dadosParaAcrescentar(conteudo, catalogo, ESCOPO_CANDIDATO, naoColetaveisAqui),
    dadosDeMembro: dadosDeMembroParaAcrescentar(conteudo, catalogo, naoColetaveisAqui),
    noTeto: quantidadeNoTeto(conteudo) >= LIMITES_DO_FORMULARIO.itens,
  };
}

function dadosQueExigemRespostaNoEditor(entradas: EntradasDoEditor): ReadonlySet<string> {
  return new Set([
    ...dadosQueExigemResposta(entradas.conteudo),
    ...entradas.dadosQueExigemRespostaPorFora,
  ]);
}

type Escolhiveis = (
  citaveis: ReadonlySet<string>,
  predicados: readonly PredicadoNoWire[],
) => readonly DadoEscolhivel[];

function escolhiveisDo(entradas: EntradasDoEditor): Escolhiveis {
  return (citaveis, predicados) =>
    dadosOferecidos(entradas.catalogo, citaveis, predicados, entradas.valores);
}

function dadosNaoColetaveisAqui(entradas: EntradasDoEditor): readonly string[] {
  return [
    ...entradas.dadosIndisponiveis,
    ...(entradas.finalidade === FINALIDADE_INSCRICAO ? [] : (entradas.dadosDaInscricao ?? [])),
  ];
}

/**
 * Na própria inscrição os dados dela têm posição: torná-los conhecidos antes deixaria um campo
 * citar outro que vem depois. Fora dela, só os dados do candidato — o de membro existe uma vez por
 * ocorrência do grupo e não tem valor fora dele.
 */
function conteudoParaCitar(entradas: EntradasDoEditor): ConteudoDoFormulario {
  if (entradas.finalidade === FINALIDADE_INSCRICAO) return entradas.conteudo;
  const doCandidato = new Set(
    entradas.catalogo.filter((dado) => dado.escopo === ESCOPO_CANDIDATO).map((dado) => dado.codigo),
  );
  const conhecidos = (entradas.dadosDaInscricao ?? []).filter((codigo) => doCandidato.has(codigo));
  return comDadosConhecidosAntes(entradas.conteudo, conhecidos);
}

/** Os dados que as condições de cada item podem citar, e os que ele já cita — para a condição gravada aparecer. */
function dadosQueOItemPodeCitar(
  conteudo: ConteudoDoFormulario,
  escolhiveis: Escolhiveis,
): ReadonlyMap<string, readonly DadoEscolhivel[]> {
  return new Map(
    (conteudo.itens ?? []).map((item) => [
      item.dadoCodigo,
      escolhiveis(
        dadosCitaveisPeloItem(conteudo, item.dadoCodigo),
        predicadosSobreRespostasAnteriores(item),
      ),
    ]),
  );
}

function dadosQueASecaoPodeCitar(
  conteudo: ConteudoDoFormulario,
  escolhiveis: Escolhiveis,
): ReadonlyMap<string, readonly DadoEscolhivel[]> {
  return new Map(
    (conteudo.paginas ?? []).map((pagina) => [
      pagina.codigo,
      escolhiveis(dadosCitaveisPelaSecao(conteudo, pagina.codigo), [pagina.exibicao ?? null]),
    ]),
  );
}

function dadosQueOsTermosPodemCitar(
  conteudo: ConteudoDoFormulario,
  escolhiveis: Escolhiveis,
): readonly DadoEscolhivel[] {
  return escolhiveis(
    dadosCitaveisPelosTermos(conteudo),
    (conteudo.termos ?? []).flatMap((termo) => predicadosDasRegras(termo.regras)),
  );
}

/**
 * O que cada item precisa para as regras sobre a própria resposta: os valores que as opções
 * permitidas marcam, os campos anteriores de onde as opções podem vir, as UFs de onde o município
 * tira a lista, e se cabe o impedimento — com os dados que a condição dele cita, o próprio campo
 * primeiro, para a alternativa nova nascer com ele.
 */
function regrasPropriasDosCampos(base: BaseDasRegras): ReadonlyMap<string, RegrasProprias> {
  const { entradas, conteudoParaCitacoes } = base;
  const escolhiveis = new Map(
    dadosEscolhiveis(entradas.catalogo, new Map(), [], entradas.valores.comMunicipios).map(
      (dado) => [dado.codigo, dado],
    ),
  );
  return new Map(
    (conteudoParaCitacoes.itens ?? []).map((item) => [
      item.dadoCodigo,
      regrasPropriasDo(base, item, escolhiveis.get(item.dadoCodigo)),
    ]),
  );
}

interface BaseDasRegras {
  readonly entradas: EntradasDoEditor;
  readonly conteudoParaCitacoes: ConteudoDoFormulario;
  readonly dadosDoItem: ReadonlyMap<string, readonly DadoEscolhivel[]>;
}

function regrasPropriasDo(
  base: BaseDasRegras,
  item: ItemDoFormulario,
  proprio: DadoEscolhivel | undefined,
): RegrasProprias {
  return { ...opcoesPropriasDo(base, item, proprio), ...impedimentoProprioDo(base, item, proprio) };
}

function opcoesPropriasDo(
  base: BaseDasRegras,
  item: ItemDoFormulario,
  proprio: DadoEscolhivel | undefined,
): OpcoesProprias {
  const { catalogo } = base.entradas;
  const { dadoCodigo } = item;
  const citaveis = dadosCitaveisPeloItem(base.conteudoParaCitacoes, dadoCodigo);
  return {
    valoresConhecidos: proprio?.tipoDominio === 'CATEGORICO_ESTATICO' ? proprio.valores : [],
    fontesDeOpcoes: fontesDasOpcoes(catalogo, citaveis, dadoCodigo).map(codigoENome),
    ufs: ufsAnteriores(base.conteudoParaCitacoes, catalogo, dadoCodigo).map(codigoENome),
  };
}

function codigoENome(dado: { codigo: string; nome: string }): { codigo: string; nome: string } {
  return { codigo: dado.codigo, nome: dado.nome };
}

function impedimentoProprioDo(
  base: BaseDasRegras,
  item: ItemDoFormulario,
  proprio: DadoEscolhivel | undefined,
): ImpedimentoProprio {
  const { finalidade } = base.entradas;
  const anteriores = (base.dadosDoItem.get(item.dadoCodigo) ?? []).filter(
    (dado) => dado.codigo !== item.dadoCodigo,
  );
  const tipoDeCampo = item.apresentacao.tipoDeCampo;
  return {
    impedimentoPermitido: impedimentoCabe(finalidade, tipoDeCampo, proprio !== undefined),
    dadosDoImpedimento: proprio === undefined ? anteriores : [proprio, ...anteriores],
  };
}
