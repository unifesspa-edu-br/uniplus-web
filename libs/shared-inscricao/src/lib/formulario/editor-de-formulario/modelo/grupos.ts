import { formarCodigoUnicoDoNome } from '@uniplus/shared-utils';

import {
  DADO_PARENTESCO,
  PROPRIO_CANDIDATO,
} from '../../formulario-do-candidato/interpretador/ocorrencia-do-candidato';
import { campoNovo } from './catalogo-de-campos';
import { nomesDoCatalogo } from '../../editor-de-condicoes/condicoes/dados-escolhiveis';
import { recusaDaCitacaoPosterior } from './conferencia-de-ordem';
import { citaveisAntesDe, dadosCitadosPeloCampo, todosOsCampos } from './citacoes';
import { camposExigidosPelaCitacao } from './dependencias-de-membro';
import { nomeDoDado } from './codigos';
import { LIMITES_DO_FORMULARIO, REGRAS_INICIAIS } from './constantes';
import { ordemNoFimDaSecao, renumerar } from './ordem-das-entradas';
import {
  ConteudoDoFormulario,
  DadoDoFormulario,
  GrupoDoFormulario,
  ItemDoFormulario,
  OcorrenciasDoGrupo,
  ResultadoDaEdicao,
  ResultadoDoGrupo,
} from './tipos';

/** Quantos campos o formulário tem no teto da API: itens, grupos e campos de grupo (`QuantidadeNoTeto`). */
export function quantidadeNoTeto(conteudo: ConteudoDoFormulario): number {
  return (
    (conteudo.itens ?? []).length +
    (conteudo.grupos ?? []).reduce((total, grupo) => total + 1 + grupo.subitens.length, 0)
  );
}

export { DADO_PARENTESCO, PROPRIO_CANDIDATO };

/** O teto de campos de cada ocorrência de um grupo (`FormaDoGrupo.MaximoDeSubitens`). */
export const MAXIMO_DE_CAMPOS_DO_GRUPO = 30;

/**
 * Um grupo repetível novo no fim da seção, já com o primeiro campo — a API recusa grupo sem campo —,
 * obrigatório e sem limite de ocorrências. O código vem do rótulo e não repete nenhum código do
 * catálogo nem do formulário: o grafo recusa grupo com o código de um dado.
 */
export interface NovoGrupo {
  readonly rotulo: string;
  readonly paginaCodigo: string;
  readonly primeiroCampo: DadoDoFormulario;
}

export function acrescentarGrupo(
  conteudo: ConteudoDoFormulario,
  novo: NovoGrupo,
  catalogo: readonly DadoDoFormulario[],
): ResultadoDaEdicao {
  const recusa = recusaDoNovoGrupo(conteudo, novo.rotulo);
  if (recusa !== null) return { ok: false, recusa };
  const usados = codigosEmUso(conteudo, catalogo);
  const limite = LIMITES_DO_FORMULARIO.codigo;
  const codigo = formarCodigoUnicoDoNome(novo.rotulo, 'GRUPO', usados, limite);
  if (!codigo.ok) return recusaDoCodigoDoGrupo(codigo.limite);
  const grupos = [...(conteudo.grupos ?? []), grupoNovo(conteudo, novo, codigo.codigo)];
  return { ok: true, conteudo: renumerar({ ...conteudo, grupos }) };
}

function recusaDoCodigoDoGrupo(limite: number): ResultadoDaEdicao {
  return {
    ok: false,
    recusa: `O código formado a partir deste rótulo passa de ${limite} caracteres. Use um rótulo mais curto.`,
  };
}

function recusaDoNovoGrupo(conteudo: ConteudoDoFormulario, rotulo: string): string | null {
  if (rotulo.trim() === '') return 'Dê um rótulo ao grupo antes de acrescentá-lo.';
  return quantidadeNoTeto(conteudo) + 2 > LIMITES_DO_FORMULARIO.itens
    ? `O formulário chegou ao máximo de ${LIMITES_DO_FORMULARIO.itens} campos, contando grupos e campos de grupo.`
    : null;
}

function codigosEmUso(
  conteudo: ConteudoDoFormulario,
  catalogo: readonly DadoDoFormulario[],
): ReadonlySet<string> {
  return new Set([
    ...catalogo.map((dado) => dado.codigo),
    ...todosOsCampos(conteudo).map((campo) => campo.dadoCodigo),
    ...(conteudo.grupos ?? []).map((grupo) => grupo.codigo),
    ...(conteudo.pressupostos ?? []),
  ]);
}

function grupoNovo(
  conteudo: ConteudoDoFormulario,
  novo: NovoGrupo,
  codigo: string,
): GrupoDoFormulario {
  return {
    codigo,
    ordem: ordemNoFimDaSecao(conteudo, novo.paginaCodigo),
    rotulo: novo.rotulo.trim().slice(0, LIMITES_DO_FORMULARIO.rotulo),
    paginaCodigo: novo.paginaCodigo,
    ocorrencias: { minimo: 0, maximo: null, incluiCandidato: false },
    regras: REGRAS_INICIAIS,
    subitens: [campoNovo(novo.primeiroCampo, 0, null)],
  };
}

/** O grupo que só o conteúdo de depois tem. */
export function grupoAcrescentado(
  antes: ConteudoDoFormulario,
  depois: ConteudoDoFormulario,
): GrupoDoFormulario | undefined {
  const codigosAnteriores = new Set((antes.grupos ?? []).map((grupo) => grupo.codigo));
  return (depois.grupos ?? []).find((grupo) => !codigosAnteriores.has(grupo.codigo));
}

/** Troca o grupo pelo editado, sem mexer na posição dele. */
export function comGrupo(
  conteudo: ConteudoDoFormulario,
  editado: GrupoDoFormulario,
): ConteudoDoFormulario {
  return {
    ...conteudo,
    grupos: (conteudo.grupos ?? []).map((grupo) =>
      grupo.codigo === editado.codigo ? editado : grupo,
    ),
  };
}

/** Remove o grupo. Nada fora dele cita o grupo nem os campos dele — o grafo da API recusa —, então não há a quem recusar. */
export function removerGrupo(conteudo: ConteudoDoFormulario, codigo: string): ConteudoDoFormulario {
  return renumerar({
    ...conteudo,
    grupos: (conteudo.grupos ?? []).filter((grupo) => grupo.codigo !== codigo),
  });
}

/** Os campos do grupo em ordem. */
export function camposDoGrupo(grupo: GrupoDoFormulario): readonly ItemDoFormulario[] {
  return [...grupo.subitens].sort((a, b) => a.ordem - b.ordem);
}

/** A recusa do campo a mais quando o grupo ou o formulário chegou ao teto; nula quando cabe. */
export function recusaDoTeto(
  conteudo: ConteudoDoFormulario,
  grupo: GrupoDoFormulario,
): string | null {
  if (grupo.subitens.length >= MAXIMO_DE_CAMPOS_DO_GRUPO)
    return `O grupo chegou ao máximo de ${MAXIMO_DE_CAMPOS_DO_GRUPO} campos por ocorrência.`;
  return quantidadeNoTeto(conteudo) + 1 > LIMITES_DO_FORMULARIO.itens
    ? `O formulário chegou ao máximo de ${LIMITES_DO_FORMULARIO.itens} campos, contando grupos e campos de grupo.`
    : null;
}

/** O campo de membro no fim do grupo, se cabem mais um no grupo (trinta) e no formulário (o teto global). */
export function acrescentarCampoAoGrupo(
  conteudo: ConteudoDoFormulario,
  grupo: GrupoDoFormulario,
  dado: DadoDoFormulario,
): ResultadoDoGrupo {
  const teto = recusaDoTeto(conteudo, grupo);
  if (teto !== null) return { ok: false, recusa: teto };
  // Renumera o grupo inteiro: a ordem gravada pode começar acima de zero ou ter buraco.
  const campos = [...camposDoGrupo(grupo), campoNovo(dado, 0, null)];
  return { ok: true, grupo: comCamposRenumerados(grupo, campos) };
}

function comCamposRenumerados(
  grupo: GrupoDoFormulario,
  campos: readonly ItemDoFormulario[],
): GrupoDoFormulario {
  return { ...grupo, subitens: campos.map((campo, ordem) => ({ ...campo, ordem })) };
}

/** Troca o campo do grupo pelo editado. */
export function comCampoDoGrupo(
  grupo: GrupoDoFormulario,
  editado: ItemDoFormulario,
): GrupoDoFormulario {
  return {
    ...grupo,
    subitens: grupo.subitens.map((campo) =>
      campo.dadoCodigo === editado.dadoCodigo ? editado : campo,
    ),
  };
}

/**
 * Remove o campo do grupo. Recusa o último — o grupo tem ao menos um campo —, o parentesco do
 * grupo que inclui o candidato e o campo que outro campo do grupo cita.
 */
export function removerCampoDoGrupo(
  grupo: GrupoDoFormulario,
  dadoCodigo: string,
  catalogo: readonly DadoDoFormulario[],
): ResultadoDoGrupo {
  const recusa = recusaDaRemocaoDoCampo(grupo, dadoCodigo, catalogo);
  if (recusa !== null) return { ok: false, recusa };
  const restantes = camposDoGrupo(grupo).filter((campo) => campo.dadoCodigo !== dadoCodigo);
  return { ok: true, grupo: comCamposRenumerados(grupo, restantes) };
}

function recusaDaRemocaoDoCampo(
  grupo: GrupoDoFormulario,
  dadoCodigo: string,
  catalogo: readonly DadoDoFormulario[],
): string | null {
  if (grupo.subitens.length <= 1)
    return 'O grupo precisa de ao menos um campo: remova o grupo inteiro se não precisar dele.';
  if (grupo.ocorrencias.incluiCandidato && dadoCodigo === DADO_PARENTESCO)
    return 'O grupo inclui o candidato e precisa do parentesco: é por ele que se reconhece a ocorrência do candidato.';
  const quem = campoQueCita(grupo, dadoCodigo, catalogo);
  if (!quem) return null;
  return mensagemDaRemocao(quem, dadoCodigo, catalogo);
}

function mensagemDaRemocao(
  quem: CitacaoDoCampo,
  dadoCodigo: string,
  catalogo: readonly DadoDoFormulario[],
): string {
  const nomes = nomesDoCatalogo(catalogo);
  const inicio = `Não é possível remover “${nomeDoDado(nomes, dadoCodigo)}”: o campo “${quem.campo.apresentacao.rotulo}”`;
  const orientacao =
    ' Antes de remover, altere a regra que cita esse dado (condição ou restrição).';
  return quem.citado === quem.exigido
    ? `${inicio} cita esse campo.${orientacao}`
    : `${inicio} cita “${nomeDoDado(nomes, quem.citado)}”, calculado a partir desse campo.${orientacao}`;
}

/** Troca o campo do grupo de lugar com o vizinho. */
export function moverCampoNoGrupo(
  grupo: GrupoDoFormulario,
  dadoCodigo: string,
  direcao: -1 | 1,
  catalogo: readonly DadoDoFormulario[],
): ResultadoDoGrupo {
  const campos = [...camposDoGrupo(grupo)];
  const indice = campos.findIndex((campo) => campo.dadoCodigo === dadoCodigo);
  const alvo = indice + direcao;
  if (indice < 0 || alvo < 0 || alvo >= campos.length)
    return { ok: false, recusa: 'Não é possível mover nessa direção.' };
  [campos[indice], campos[alvo]] = [campos[alvo], campos[indice]];
  return comCamposEmOrdem(grupo, campos, catalogo);
}

/** Renumera os campos, recusando uma nova citação de campo posterior. */
export function comCamposEmOrdem(
  grupo: GrupoDoFormulario,
  campos: readonly ItemDoFormulario[],
  catalogo: readonly DadoDoFormulario[],
): ResultadoDoGrupo {
  const posterior = citacaoPosteriorNoGrupo(campos, grupo, catalogo);
  if (posterior === null) return { ok: true, grupo: comCamposRenumerados(grupo, campos) };
  const nomes = nomesDoCatalogo(catalogo);
  const descricao = `“${posterior.campo.apresentacao.rotulo}”`;
  const recusa =
    posterior.citado === posterior.exigido
      ? recusaDaCitacaoPosterior(descricao, posterior.citado, nomes)
      : `${descricao} cita “${nomeDoDado(nomes, posterior.citado)}”, calculado a partir de “${nomeDoDado(nomes, posterior.exigido)}”, que ficaria depois. Mantenha “${nomeDoDado(nomes, posterior.exigido)}” antes de ${descricao} ou altere a regra que cita o dado (condição ou restrição).`;
  return { ok: false, recusa };
}

type CitacaoDoCampo = { campo: ItemDoFormulario; citado: string; exigido: string };

function citacoesDoCampo(
  campo: ItemDoFormulario,
  catalogo: ReadonlyMap<string, DadoDoFormulario>,
): CitacaoDoCampo[] {
  return dadosCitadosPeloCampo(campo)
    .filter((citado) => citado !== campo.dadoCodigo)
    .flatMap((citado) =>
      camposExigidosPelaCitacao(citado, catalogo).map((exigido) => ({ campo, citado, exigido })),
    );
}

function campoQueCita(
  grupo: GrupoDoFormulario,
  codigo: string,
  catalogo: readonly DadoDoFormulario[],
): CitacaoDoCampo | undefined {
  const porCodigo = new Map(catalogo.map((dado) => [dado.codigo, dado]));
  const ordens = ordensDosCampos(grupo);
  return grupo.subitens
    .filter((campo) => campo.dadoCodigo !== codigo)
    .flatMap((campo) => citacoesDoCampo(campo, porCodigo))
    .find((c) => c.exigido === codigo && (c.citado === codigo || exigidoVemAntes(c, ordens)));
}

function citacaoPosteriorNoGrupo(
  campos: readonly ItemDoFormulario[],
  grupo: GrupoDoFormulario,
  catalogo: readonly DadoDoFormulario[],
): CitacaoDoCampo | null {
  const anteriores = ordensDosCampos(grupo);
  const posicao = new Map(campos.map((campo, ordem) => [campo.dadoCodigo, ordem]));
  const porCodigo = new Map(catalogo.map((dado) => [dado.codigo, dado]));
  return (
    campos
      .flatMap((campo) => citacoesDoCampo(campo, porCodigo))
      .find((c) => deixaDeVirAntes(c, anteriores, posicao)) ?? null
  );
}

function deixaDeVirAntes(
  citacao: CitacaoDoCampo,
  anteriores: ReadonlyMap<string, number>,
  novas: ReadonlyMap<string, number>,
): boolean {
  if (!novas.has(citacao.exigido)) return false;
  return exigidoVemAntes(citacao, anteriores) && !exigidoVemAntes(citacao, novas);
}

function ordensDosCampos(grupo: GrupoDoFormulario): ReadonlyMap<string, number> {
  return new Map(grupo.subitens.map((campo) => [campo.dadoCodigo, campo.ordem]));
}

function exigidoVemAntes(citacao: CitacaoDoCampo, ordens: ReadonlyMap<string, number>): boolean {
  const exigido = ordens.get(citacao.exigido);
  const citante = ordens.get(citacao.campo.dadoCodigo);
  return exigido !== undefined && citante !== undefined && exigido < citante;
}

/**
 * Os dados que um campo do grupo pode citar: os conhecidos antes do grupo e os campos anteriores
 * da mesma ocorrência, que ela já respondeu — nunca o próprio.
 */
export function dadosCitaveisPeloCampoDoGrupo(
  conteudo: ConteudoDoFormulario,
  grupo: GrupoDoFormulario,
  dadoCodigo: string,
): ReadonlySet<string> {
  return new Set([
    ...citaveisAntesDe(conteudo, grupo.ordem, null),
    ...camposAnterioresDoCampoDoGrupo(grupo, dadoCodigo),
  ]);
}

export function camposAnterioresDoCampoDoGrupo(
  grupo: GrupoDoFormulario,
  dadoCodigo: string,
): ReadonlySet<string> {
  const campos = camposDoGrupo(grupo);
  const posicao = campos.findIndex((campo) => campo.dadoCodigo === dadoCodigo);
  return new Set(campos.slice(0, Math.max(posicao, 0)).map((campo) => campo.dadoCodigo));
}

/** Os dados que a exibição e a obrigatoriedade do grupo podem citar: os conhecidos antes dele. */
export function dadosCitaveisPeloGrupo(
  conteudo: ConteudoDoFormulario,
  grupo: GrupoDoFormulario,
): ReadonlySet<string> {
  return citaveisAntesDe(conteudo, grupo.ordem, null);
}

/** Por que o grupo não pode ser removido: remover o grupo leva os campos dele, e um campo travado trava o grupo. */
export function motivoDaRemocaoTravadaDoGrupo(
  grupo: GrupoDoFormulario,
  remocoesTravadas: ReadonlyMap<string, string>,
): string | null {
  return (
    grupo.subitens
      .map((campo) => remocoesTravadas.get(campo.dadoCodigo))
      .find((motivo) => motivo !== undefined) ?? null
  );
}

/** O que impede a contagem de ocorrências do grupo de ser gravada, nos termos da API; nulo quando nada. */
export interface ProblemasDasOcorrencias {
  readonly minimo: string | null;
  readonly maximo: string | null;
  /** A relação entre os dois só se confere quando cada um é válido. */
  readonly relacao: string | null;
}

export function problemasDasOcorrencias(
  ocorrencias: Pick<OcorrenciasDoGrupo, 'minimo' | 'maximo'>,
): ProblemasDasOcorrencias {
  const minimo = Number(ocorrencias.minimo);
  const maximo = ocorrencias.maximo === null ? null : Number(ocorrencias.maximo);
  const doMinimo = problemaDoMinimo(minimo);
  const doMaximo = problemaDoMaximo(maximo);
  const semRelacao = doMinimo !== null || doMaximo !== null || maximo === null || maximo >= minimo;
  return {
    minimo: doMinimo,
    maximo: doMaximo,
    relacao: semRelacao ? null : 'O máximo não pode ficar abaixo do mínimo.',
  };
}

function problemaDoMinimo(minimo: number): string | null {
  return Number.isInteger(minimo) && minimo >= 0
    ? null
    : 'O mínimo é um número inteiro, a partir de zero.';
}

function problemaDoMaximo(maximo: number | null): string | null {
  return maximo === null || (Number.isInteger(maximo) && maximo >= 1)
    ? null
    : 'O máximo é um número inteiro, a partir de um.';
}
