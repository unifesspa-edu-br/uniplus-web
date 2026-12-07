import {
  dadoCalculadoCitavel,
  ehDadoCalculado,
  ehDadoDeCampo,
  type LugarDaCitacao,
} from '../../editor-de-condicoes/condicoes/citacao-de-dado-calculado';
import {
  comRotulosDosValores,
  dominiosDeModalidade,
  rotulosDeModalidade,
  type ModalidadesOferecidas,
} from '../../editor-de-condicoes/condicoes/valores-de-modalidade';
import { type DadoEscolhivel } from '../../editor-de-condicoes/condicoes/dados-escolhiveis';
import { ofertaComCitacoes } from '../../editor-de-condicoes/condicoes/oferta-com-citacoes';
import { ehNegacao } from '../../formulario-do-candidato/interpretador/predicado';
import { nomeDoDado, recusaPorCalculadoEmUso } from './codigos';
import { primeiraOrdemDaPagina } from './ordem-das-entradas';
import { camposExigidosPelaCitacao, dependenciasColetadas } from './dependencias-de-membro';
import type { DocumentoExigidoDoFormulario } from '../../editor-de-documentos-exigidos/documentos-exigidos';
import type { ContextoDaRemocao } from './contexto-do-editor';
import {
  ConteudoDoFormulario,
  ExibicaoEObrigatoriedade,
  DadoDoFormulario,
  ItemDoFormulario,
  PredicadoNoWire,
  ehCampoDeMembro,
} from './tipos';

/**
 * Os dados que as condições de um item podem citar: os dos itens anteriores a ele — os dados
 * básicos inclusive — e os pressupostos, nunca o próprio. Uma condição sobre dado posterior
 * dependeria de resposta que o candidato ainda não deu.
 */
export function dadosCitaveisPeloItem(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
): ReadonlySet<string> {
  const item = (conteudo.itens ?? []).find((i) => i.dadoCodigo === dadoCodigo);
  const limite = item === undefined ? -Infinity : item.ordem;
  return citaveisAntesDe(conteudo, limite, dadoCodigo);
}

/** Os dados que a exibição de uma seção pode citar: os das seções anteriores e os pressupostos. */
export function dadosCitaveisPelaSecao(
  conteudo: ConteudoDoFormulario,
  paginaCodigo: string,
): ReadonlySet<string> {
  const pagina = (conteudo.paginas ?? []).find((e) => e.codigo === paginaCodigo);
  const limite = pagina === undefined ? -Infinity : primeiraOrdemDaPagina(conteudo, pagina.ordem);
  return citaveisAntesDe(conteudo, limite, null);
}

/**
 * Os dados cujo campo precisa ser obrigatório sempre: o citado por negação (`DIFERENTE`, `NENHUM_DE`)
 * em qualquer regra, e o que tem impedimento. Sem resposta, todo operador dá falso, e a negação ou
 * o impedimento dariam resultado que o candidato não declarou (UNI-REQ-0074).
 */
export function dadosQueExigemResposta(conteudo: ConteudoDoFormulario): ReadonlySet<string> {
  const dados = new Set<string>();
  for (const predicado of todosOsPredicados(conteudo)) {
    for (const condicao of (predicado ?? []).flat()) {
      if (ehNegacao(condicao.operador)) dados.add(condicao.dado);
    }
  }
  for (const campo of todosOsCampos(conteudo)) {
    if (campo.regras.impedimento != null) dados.add(campo.dadoCodigo);
  }
  return dados;
}

/**
 * Os dados que um termo pode citar: todos os campos do formulário e os pressupostos — o termo é
 * aceito na revisão e aceite, depois de tudo respondido.
 */
export function dadosCitaveisPelosTermos(conteudo: ConteudoDoFormulario): ReadonlySet<string> {
  return citaveisAntesDe(conteudo, Infinity, null);
}

export interface ValoresDaTela {
  readonly comMunicipios: boolean;
  readonly modalidades?: ModalidadesOferecidas | null;
  readonly lugar?: LugarDaCitacao;
  readonly camposAnterioresDoGrupo?: ReadonlySet<string>;
}

/**
 * Os dados que um editor de condições oferece: os citáveis e os que as condições já citam — para a
 * condição gravada aparecer mesmo que o dado tenha deixado de ser citável.
 */
export function dadosOferecidos(
  catalogo: readonly DadoDoFormulario[],
  citaveis: ReadonlySet<string>,
  predicados: readonly PredicadoNoWire[],
  valores: ValoresDaTela = { comMunicipios: false },
): readonly DadoEscolhivel[] {
  const permitidos = codigosCitaveis(catalogo, citaveis, valores);
  const dados = dadosComCitacoes(catalogo, permitidos, predicados, valores);
  const rotulos = rotulosDeModalidade(catalogo, valores.modalidades?.rotulos ?? new Map());
  return comRotulosDosValores(dados, rotulos);
}

function codigosCitaveis(
  catalogo: readonly DadoDoFormulario[],
  citaveis: ReadonlySet<string>,
  valores: ValoresDaTela,
): ReadonlySet<string> {
  const catalogoPorCodigo = new Map(catalogo.map((dado) => [dado.codigo, dado]));
  return new Set(
    catalogo
      .filter((dado) => dadoCitavel(dado, citaveis, valores, catalogoPorCodigo))
      .map((dado) => dado.codigo),
  );
}

function dadosComCitacoes(
  catalogo: readonly DadoDoFormulario[],
  permitidos: ReadonlySet<string>,
  predicados: readonly PredicadoNoWire[],
  valores: ValoresDaTela,
): readonly DadoEscolhivel[] {
  const dominios = dominiosDeModalidade(catalogo, valores.modalidades?.codigos ?? []);
  return ofertaComCitacoes(catalogo, permitidos, citacoesDosPredicados(predicados), {
    dominios,
    omitidos: [],
    comMunicipios: valores.comMunicipios,
  });
}

function citacoesDosPredicados(predicados: readonly PredicadoNoWire[]) {
  return predicados
    .flatMap((predicado) => (predicado ?? []).flat())
    .map((condicao) => ({
      dado: condicao.dado,
      valores: (Array.isArray(condicao.valor) ? condicao.valor : [condicao.valor]).filter(
        (valor): valor is string => typeof valor === 'string',
      ),
    }));
}

function dadoCitavel(
  dado: DadoDoFormulario,
  citaveis: ReadonlySet<string>,
  valores: ValoresDaTela,
  catalogo: ReadonlyMap<string, DadoDoFormulario>,
): boolean {
  if (ehDadoDeCampo(dado.binding)) return citaveis.has(dado.codigo);
  if (!ehDadoCalculado(dado.binding)) return false;
  if (ehCampoDeMembro(dado)) return membroCitavel(dado, valores, catalogo);
  return valores.lugar === undefined
    ? citaveis.has(dado.codigo)
    : dadoCalculadoCitavel(dado, valores.lugar);
}

function membroCitavel(
  dado: DadoDoFormulario,
  valores: ValoresDaTela,
  catalogo: ReadonlyMap<string, DadoDoFormulario>,
): boolean {
  return (
    valores.camposAnterioresDoGrupo !== undefined &&
    valores.lugar?.pontosConhecidos != null &&
    dadoCalculadoCitavel(dado, valores.lugar) &&
    dependenciasColetadas(dado, catalogo, valores.camposAnterioresDoGrupo, new Set())
  );
}

/**
 * O conteúdo com os dados de outro formulário conhecidos antes de tudo — no processo, os da
 * inscrição, que as outras finalidades citam sem coletar. Serve só às citações: nunca é gravado.
 */
export function comDadosConhecidosAntes(
  conteudo: ConteudoDoFormulario,
  dados: readonly string[],
): ConteudoDoFormulario {
  return dados.length === 0
    ? conteudo
    : { ...conteudo, pressupostos: [...new Set([...(conteudo.pressupostos ?? []), ...dados])] };
}

export function citaveisAntesDe(
  conteudo: ConteudoDoFormulario,
  limite: number,
  excluido: string | null,
): ReadonlySet<string> {
  const dados = new Set(conteudo.pressupostos ?? []);
  for (const item of conteudo.itens ?? []) {
    if (item.ordem < limite) dados.add(item.dadoCodigo);
  }
  if (excluido !== null) dados.delete(excluido);
  return dados;
}

/** Todos os campos: os itens e os campos dos grupos. */
export function todosOsCampos(conteudo: ConteudoDoFormulario): readonly ItemDoFormulario[] {
  return [...(conteudo.itens ?? []), ...(conteudo.grupos ?? []).flatMap((grupo) => grupo.subitens)];
}

/**
 * Os dados que alguma regra do próprio formulário cita: exibição, obrigatoriedade, impedimento e
 * restrições dos campos, e a exibição e a obrigatoriedade das seções, dos grupos e dos termos.
 */
export function dadosCitadosPeloConteudo(conteudo: ConteudoDoFormulario): ReadonlySet<string> {
  return new Set([
    ...todosOsPredicados(conteudo).flatMap(dadosDoPredicado),
    ...todosOsCampos(conteudo).flatMap((campo) =>
      (campo.regras.restricoes ?? []).flatMap((restricao) => restricao.dados ?? []),
    ),
  ]);
}

/**
 * Os predicados do campo que citam só respostas anteriores a ele: a exibição, a obrigatoriedade e a
 * condição de cada grupo de opções. O impedimento fica de fora: cita a resposta do próprio campo.
 */
export function predicadosSobreRespostasAnteriores(
  campo: ItemDoFormulario,
): readonly PredicadoNoWire[] {
  return [
    ...predicadosDasRegras(campo.regras),
    ...(campo.regras.restricoes ?? []).flatMap((restricao) =>
      (restricao.entradas ?? []).map((entrada) => entrada.quando),
    ),
  ];
}

function predicadosDoCampo(campo: ItemDoFormulario): readonly PredicadoNoWire[] {
  return [...predicadosSobreRespostasAnteriores(campo), campo.regras.impedimento?.quando ?? null];
}

/** A exibição e o predicado da obrigatoriedade: o que o grupo, o termo e o campo têm em comum. */
export function predicadosDasRegras(regras: ExibicaoEObrigatoriedade): readonly PredicadoNoWire[] {
  return [regras.exibicao, regras.obrigatoriedade.predicado];
}

export function dadosCitadosPeloCampo(campo: ItemDoFormulario): readonly string[] {
  return [
    ...predicadosDoCampo(campo).flatMap(dadosDoPredicado),
    ...(campo.regras.restricoes ?? []).flatMap((restricao) => restricao.dados ?? []),
  ];
}

export function dadosDoPredicado(predicado: PredicadoNoWire): readonly string[] {
  return (predicado ?? []).flat().map((condicao) => condicao.dado);
}

function todosOsPredicados(conteudo: ConteudoDoFormulario): readonly PredicadoNoWire[] {
  return [
    ...todosOsCampos(conteudo).flatMap(predicadosDoCampo),
    ...(conteudo.paginas ?? []).map((pagina) => pagina.exibicao ?? null),
    ...(conteudo.grupos ?? []).flatMap((grupo) => predicadosDasRegras(grupo.regras)),
    ...(conteudo.termos ?? []).flatMap((termo) => predicadosDasRegras(termo.regras)),
    ...todosOsDocumentosExigidos(conteudo).map((documento) => documento.quando),
  ];
}

interface Citante {
  /** O dado do campo que cita, quando quem cita é um campo. */
  readonly dadoCodigo: string | null;
  /** Quem cita, para a frase de recusa. */
  readonly descricao: string;
}

interface PossivelCitante {
  readonly citados: readonly string[];
  readonly citante: Citante;
}

const dePredicados = (predicados: readonly PredicadoNoWire[]): readonly string[] =>
  predicados.flatMap(dadosDoPredicado);

const citanteSemCampo = (descricao: string): Citante => ({ dadoCodigo: null, descricao });

function citantesDosCampos(conteudo: ConteudoDoFormulario): readonly PossivelCitante[] {
  return todosOsCampos(conteudo).map((campo) => ({
    citados: dadosCitadosPeloCampo(campo),
    citante: { dadoCodigo: campo.dadoCodigo, descricao: `o campo “${campo.apresentacao.rotulo}”` },
  }));
}

function citantesDasPaginas(conteudo: ConteudoDoFormulario): readonly PossivelCitante[] {
  return (conteudo.paginas ?? []).map((pagina) => ({
    citados: dePredicados([pagina.exibicao ?? null]),
    citante: citanteSemCampo(`a seção “${pagina.apresentacao.titulo}”`),
  }));
}

function citantesDosGrupos(conteudo: ConteudoDoFormulario): readonly PossivelCitante[] {
  return (conteudo.grupos ?? []).map((grupo) => ({
    citados: dePredicados(predicadosDasRegras(grupo.regras)),
    citante: citanteSemCampo(`o grupo “${grupo.rotulo}”`),
  }));
}

function citantesDosTermos(conteudo: ConteudoDoFormulario): readonly PossivelCitante[] {
  return (conteudo.termos ?? []).map((termo) => ({
    citados: dePredicados(predicadosDasRegras(termo.regras)),
    citante: citanteSemCampo(`o termo ${termo.codigo}`),
  }));
}

export function todosOsDocumentosExigidos(
  conteudo: ConteudoDoFormulario,
): readonly DocumentoExigidoDoFormulario[] {
  return [
    ...(conteudo.documentosExigidos ?? []),
    ...(conteudo.gruposDeDocumentos ?? []).flatMap((grupo) => grupo.documentos),
  ];
}

export function dadosCitadosPeloDocumento(
  documento: DocumentoExigidoDoFormulario,
): readonly string[] {
  return [
    ...dadosDoPredicado(documento.quando),
    ...(documento.porOpcao ? [documento.porOpcao.dadoCodigo] : []),
  ];
}

function citantesDosDocumentos(conteudo: ConteudoDoFormulario): readonly PossivelCitante[] {
  return todosOsDocumentosExigidos(conteudo).map((documento) => ({
    citados: dadosCitadosPeloDocumento(documento),
    citante: citanteSemCampo(`o documento exigido ${documento.tipoDocumentoCodigo}`),
  }));
}

function possiveisCitantes(conteudo: ConteudoDoFormulario): readonly PossivelCitante[] {
  return [
    ...citantesDosCampos(conteudo),
    ...citantesDasPaginas(conteudo),
    ...citantesDosGrupos(conteudo),
    ...citantesDosTermos(conteudo),
    ...citantesDosDocumentos(conteudo),
  ];
}

export function quemCita(conteudo: ConteudoDoFormulario, dado: string): readonly Citante[] {
  return possiveisCitantes(conteudo)
    .filter((possivel) => possivel.citados.includes(dado))
    .map((possivel) => possivel.citante);
}

export interface CitanteDeCalculado extends Citante {
  readonly citado: string;
}

export function calculadosQueDependemDe(
  campo: string,
  contexto: ContextoDaRemocao,
): ReadonlySet<string> {
  const { catalogoDasDependencias, dadosCalculadosSemDependencias } = contexto;
  const catalogo = new Map(catalogoDasDependencias.map((dado) => [dado.codigo, dado]));
  const dependeDoCampo = (dado: DadoDoFormulario) =>
    ehDadoCalculado(dado.binding) &&
    camposExigidosPelaCitacao(dado.codigo, catalogo, dadosCalculadosSemDependencias).includes(
      campo,
    );
  return new Set(catalogoDasDependencias.filter(dependeDoCampo).map((dado) => dado.codigo));
}

export function quemUsaCalculadoDe(
  conteudo: ConteudoDoFormulario,
  campo: string,
  contexto: ContextoDaRemocao,
): CitanteDeCalculado | undefined {
  const calculados = calculadosQueDependemDe(campo, contexto);
  for (const possivel of possiveisCitantes(conteudo)) {
    if (possivel.citante.dadoCodigo === campo) continue;
    const citado = possivel.citados.find((c) => calculados.has(c));
    if (citado !== undefined) return { ...possivel.citante, citado };
  }
  return undefined;
}

export function recusaPorCalculadoUsado(
  conteudo: ConteudoDoFormulario,
  dadoCodigo: string,
  contexto: ContextoDaRemocao,
  textos: { acao: string; verbo: string; origem: string },
): string | null {
  const quem = quemUsaCalculadoDe(conteudo, dadoCodigo, contexto);
  if (quem === undefined) return null;
  return recusaPorCalculadoEmUso({
    ...textos,
    quem: quem.descricao,
    calculado: nomeDoDado(contexto.nomes, quem.citado),
  });
}
