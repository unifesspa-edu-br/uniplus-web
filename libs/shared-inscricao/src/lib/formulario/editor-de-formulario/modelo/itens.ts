import { campoNovo } from './catalogo-de-campos';
import { comDadosConhecidosAntes, quemCita, quemUsaCalculadoDe } from './citacoes';
import { nomeDoDado, recusaPorCalculadoEmUso } from './codigos';
import type { ContextoDaRemocao } from './contexto-do-editor';
import { conferirOrdem } from './conferencia-de-ordem';
import { SECAO_DADOS_BASICOS } from './constantes';
import {
  TrocaComAVizinha,
  entradasDaSecao,
  ordemDa,
  ordemNoFimDaSecao,
  renumerar,
} from './ordem-das-entradas';
import { RESTRICAO_MUNICIPIOS_DA_UF } from './restricoes-de-valor';
import {
  ChaveDaEntrada,
  ConteudoDoFormulario,
  EntradaDaSecao,
  FONTE_MUNICIPIOS,
  FONTE_UNIDADES_FEDERATIVAS,
  DadoDoFormulario,
  GrupoDoFormulario,
  ItemDoFormulario,
  MULTIVALORADO,
  ResultadoDaEdicao,
  RestricaoDeValor,
} from './tipos';

/** O item novo do dado, no fim da seção: obrigatório e sem condição, com o nome do dado como rótulo. */
export function acrescentarItem(
  conteudo: ConteudoDoFormulario,
  dado: DadoDoFormulario,
  paginaCodigo: string,
): ConteudoDoFormulario {
  const novo = campoNovo(dado, ordemNoFimDaSecao(conteudo, paginaCodigo), paginaCodigo);
  return renumerar({ ...conteudo, itens: [...(conteudo.itens ?? []), novo] });
}

/** O que o município precisa para citar a UF: o catálogo e os dados de outro formulário conhecidos antes. */
export interface ContextoDeCitacao {
  readonly catalogo: readonly DadoDoFormulario[];
  readonly dadosConhecidosAntes?: readonly string[];
}

/**
 * Acrescenta o campo do dado no fim da seção. O de município nasce restrito aos municípios da UF
 * respondida no campo de UF anterior mais próximo: a API recusa município sem a UF, e sem campo de
 * UF antes a tela recusa o acréscimo, em vez de criar um campo que não se grava.
 */
export function acrescentarCampo(
  conteudo: ConteudoDoFormulario,
  dado: DadoDoFormulario,
  paginaCodigo: string,
  citacoes: ContextoDeCitacao,
): ResultadoDaEdicao {
  const comCampo = acrescentarItem(conteudo, dado, paginaCodigo);
  if (dado.fonteValores?.codigo !== FONTE_MUNICIPIOS) return { ok: true, conteudo: comCampo };
  return municipioRestritoAUfAnterior(comCampo, dado, citacoes);
}

function municipioRestritoAUfAnterior(
  comCampo: ConteudoDoFormulario,
  dado: DadoDoFormulario,
  citacoes: ContextoDeCitacao,
): ResultadoDaEdicao {
  const uf = ufsAnteriores(
    comDadosConhecidosAntes(comCampo, citacoes.dadosConhecidosAntes ?? []),
    citacoes.catalogo,
    dado.codigo,
  ).at(-1);
  if (uf === undefined) return { ok: false, recusa: recusaDoMunicipioSemUf(dado) };
  return { ok: true, conteudo: comRestricaoAosMunicipiosDaUf(comCampo, dado.codigo, uf.codigo) };
}

function recusaDoMunicipioSemUf(dado: DadoDoFormulario): string {
  return `Acrescente antes o campo de UF: “${dado.nome}” escolhe entre os municípios da UF respondida antes.`;
}

function comRestricaoAosMunicipiosDaUf(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
  uf: string,
): ConteudoDoFormulario {
  const item = (conteudo.itens ?? []).find((i) => i.dadoCodigo === dadoCodigo) as ItemDoFormulario;
  const restricoes: readonly RestricaoDeValor[] = [
    { tipo: RESTRICAO_MUNICIPIOS_DA_UF, dados: [uf] },
  ];
  return comItem(conteudo, { ...item, regras: { ...item.regras, restricoes } });
}

/**
 * Os campos de UF anteriores ao campo dado, do mais antigo ao mais próximo: o município cita a UF
 * respondida antes, de resposta única e com a lista de UFs do Geo. Os pressupostos, conhecidos
 * antes de todo o formulário, vêm primeiro.
 */
export function ufsAnteriores(
  conteudo: ConteudoDoFormulario,
  catalogo: readonly DadoDoFormulario[],
  dadoCodigo: string,
): readonly DadoDoFormulario[] {
  const porCodigo = new Map(catalogo.map((dado) => [dado.codigo, dado]));
  return dadosAntesDoCampo(conteudo, dadoCodigo).flatMap((codigo) => {
    const dado = porCodigo.get(codigo);
    return dado !== undefined && ehUfDeRespostaUnica(dado) ? [dado] : [];
  });
}

function ehUfDeRespostaUnica(dado: DadoDoFormulario): boolean {
  return (
    dado.fonteValores?.codigo === FONTE_UNIDADES_FEDERATIVAS &&
    dado.cardinalidade.codigo !== MULTIVALORADO
  );
}

/** Os pressupostos, conhecidos antes de todo o formulário, e depois os itens anteriores ao campo, em ordem. */
function dadosAntesDoCampo(conteudo: ConteudoDoFormulario, dadoCodigo: string): readonly string[] {
  const ordem =
    (conteudo.itens ?? []).find((item) => item.dadoCodigo === dadoCodigo)?.ordem ?? Infinity;
  const anteriores = [...(conteudo.itens ?? [])]
    .filter((item) => item.ordem < ordem)
    .sort((a, b) => a.ordem - b.ordem)
    .map((item) => item.dadoCodigo);
  return [...(conteudo.pressupostos ?? []), ...anteriores];
}

/** Troca o item pelo editado, sem mexer na ordem. */
export function comItem(
  conteudo: ConteudoDoFormulario,
  editado: ItemDoFormulario,
): ConteudoDoFormulario {
  return {
    ...conteudo,
    itens: (conteudo.itens ?? []).map((item) =>
      item.dadoCodigo === editado.dadoCodigo ? editado : item,
    ),
  };
}

export function ehAEntrada(entrada: EntradaDaSecao, chave: ChaveDaEntrada): boolean {
  return chave.tipo === 'item'
    ? entrada.tipo === 'item' && entrada.item.dadoCodigo === chave.dadoCodigo
    : entrada.tipo === 'grupo' && entrada.grupo.codigo === chave.codigo;
}

function paginaDaEntrada(conteudo: ConteudoDoFormulario, chave: ChaveDaEntrada): string | null {
  const pagina =
    chave.tipo === 'item'
      ? (conteudo.itens ?? []).find((item) => item.dadoCodigo === chave.dadoCodigo)?.paginaCodigo
      : (conteudo.grupos ?? []).find((grupo) => grupo.codigo === chave.codigo)?.paginaCodigo;
  return pagina ?? null;
}

function entradaEVizinha(
  conteudo: ConteudoDoFormulario,
  chave: ChaveDaEntrada,
  direcao: -1 | 1,
): TrocaComAVizinha<EntradaDaSecao> | null {
  const pagina = paginaDaEntrada(conteudo, chave);
  if (pagina === null || pagina === SECAO_DADOS_BASICOS) return null;
  const entradas = entradasDaSecao(conteudo, pagina);
  const indice = entradas.findIndex((entrada) => ehAEntrada(entrada, chave));
  const vizinha = indice >= 0 ? entradas[indice + direcao] : undefined;
  return vizinha === undefined ? null : { atual: entradas[indice], vizinha };
}

/** Se o item ou o grupo pode trocar de lugar com a entrada vizinha da mesma seção. */
export function podeMoverEntrada(
  conteudo: ConteudoDoFormulario,
  chave: ChaveDaEntrada,
  direcao: -1 | 1,
): boolean {
  return entradaEVizinha(conteudo, chave, direcao) !== null;
}

/**
 * Troca o item ou o grupo de lugar com a entrada vizinha da seção. Recusa o movimento que põe uma
 * regra antes de um dado que ela cita, ou que passa para depois dele uma regra que o cita.
 */
export function moverEntrada(
  conteudo: ConteudoDoFormulario,
  chave: ChaveDaEntrada,
  direcao: -1 | 1,
  contexto: ContextoDaRemocao,
): ResultadoDaEdicao {
  const troca = entradaEVizinha(conteudo, chave, direcao);
  if (troca === null) return { ok: false, recusa: 'Não é possível mover nessa direção.' };
  return conferirOrdem(conteudo, comEntradasTrocadas(conteudo, troca), contexto);
}

/** A entrada e a vizinha trocam de ordem; a renumeração fecha a numeração. */
function comEntradasTrocadas(
  conteudo: ConteudoDoFormulario,
  troca: TrocaComAVizinha<EntradaDaSecao>,
): ConteudoDoFormulario {
  return renumerar({
    ...conteudo,
    itens: (conteudo.itens ?? []).map((item) => comOrdemTrocada(item, troca)),
    grupos: (conteudo.grupos ?? []).map((grupo) => comOrdemTrocada(grupo, troca)),
  });
}

function comOrdemTrocada<T extends ItemDoFormulario | GrupoDoFormulario>(
  alvo: T,
  troca: TrocaComAVizinha<EntradaDaSecao>,
): T {
  const chave: ChaveDaEntrada =
    'dadoCodigo' in alvo
      ? { tipo: 'item', dadoCodigo: alvo.dadoCodigo }
      : { tipo: 'grupo', codigo: alvo.codigo };
  return { ...alvo, ordem: ordemDepoisDaTroca(troca, chave) ?? alvo.ordem };
}

function ordemDepoisDaTroca(
  troca: TrocaComAVizinha<EntradaDaSecao>,
  alvo: ChaveDaEntrada,
): number | undefined {
  if (ehAEntrada(troca.atual, alvo)) return ordemDa(troca.vizinha);
  return ehAEntrada(troca.vizinha, alvo) ? ordemDa(troca.atual) : undefined;
}

/** Se o item pode trocar de lugar com a entrada vizinha da mesma seção. */
export function podeMoverItem(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
  direcao: -1 | 1,
): boolean {
  return podeMoverEntrada(conteudo, { tipo: 'item', dadoCodigo }, direcao);
}

/** Troca o item de lugar com a entrada vizinha da seção, com a recusa de `moverEntrada`. */
export function moverItem(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
  direcao: -1 | 1,
  contexto: ContextoDaRemocao,
): ResultadoDaEdicao {
  return moverEntrada(conteudo, { tipo: 'item', dadoCodigo }, direcao, contexto);
}

/**
 * Remove o item. Recusa quando outra regra do formulário cita o dado dele: a condição ficaria
 * citando dado que o formulário não coleta.
 */
export function removerItem(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
  contexto: ContextoDaRemocao,
): ResultadoDaEdicao {
  const recusa =
    recusaPorCitacaoDireta(conteudo, dadoCodigo, contexto.nomes) ??
    recusaPorCalculadoUsado(conteudo, dadoCodigo, contexto);
  if (recusa !== null) return { ok: false, recusa };
  return { ok: true, conteudo: semOItem(conteudo, dadoCodigo) };
}

function semOItem(conteudo: ConteudoDoFormulario, dadoCodigo: string): ConteudoDoFormulario {
  return renumerar({
    ...conteudo,
    itens: (conteudo.itens ?? []).filter((item) => item.dadoCodigo !== dadoCodigo),
  });
}

function recusaPorCitacaoDireta(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
  nomes: ReadonlyMap<string, string>,
): string | null {
  const quem = quemCita(conteudo, dadoCodigo).find((citante) => citante.dadoCodigo !== dadoCodigo);
  return quem === undefined
    ? null
    : `Não é possível remover “${nomeDoDado(nomes, dadoCodigo)}”: ${quem.descricao} cita esse campo.`;
}

function recusaPorCalculadoUsado(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
  contexto: ContextoDaRemocao,
): string | null {
  const quem = quemUsaCalculadoDe(conteudo, dadoCodigo, contexto);
  if (quem === undefined) return null;
  return recusaPorCalculadoEmUso({
    acao: `remover “${nomeDoDado(contexto.nomes, dadoCodigo)}”`,
    verbo: 'remover',
    quem: quem.descricao,
    calculado: nomeDoDado(contexto.nomes, quem.citado),
    origem: 'desse campo',
  });
}
