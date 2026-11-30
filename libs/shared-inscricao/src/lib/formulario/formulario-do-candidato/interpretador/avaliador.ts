import { agregar, derivar } from './avaliacao-de-derivados';
import { avaliarGrupo } from './avaliacao-do-grupo';
import { avaliarItem, type ItemResolvido, obrigatorioSeVisivel } from './avaliacao-do-item';
import type {
  AvaliacaoInterna,
  EntradaDaAvaliacao,
  GrupoAvaliadoInterno,
  ItemAvaliado,
} from './avaliacao-interna';
import type {
  DefinicaoAgregado,
  DefinicaoDerivacao,
  DefinicaoPagina,
  DefinicaoFormulario,
  DefinicaoGrupo,
  DefinicaoItem,
} from './definicao-do-formulario';
import { FALSO, DADO_INDETERMINADO, type DadoResolvido, type Dados, INDETERMINADO } from './logica';
import { type DadoOuGrupoAOrdenar, ordenar, PRIORIDADE_DERIVADO } from './ordem-de-avaliacao';
import { avaliarOuVerdadeiro, dadosCitadosPor } from './predicado';

export type {
  AvaliacaoInterna,
  EntradaDaAvaliacao,
  GrupoAvaliadoInterno,
  ItemAvaliado,
  OcorrenciaAvaliadaInterna,
  OcorrenciaRespondida,
} from './avaliacao-interna';

interface ItemDaPagina {
  readonly pagina: DefinicaoPagina;
  readonly item: DefinicaoItem;
}

interface GrupoDaPagina {
  readonly pagina: DefinicaoPagina;
  readonly grupo: DefinicaoGrupo;
}

/** O formulário indexado pelos códigos que a avaliação resolve, na ordem em que as regras os declaram. */
interface Indice {
  readonly itens: readonly ItemDaPagina[];
  readonly grupos: readonly GrupoDaPagina[];
  readonly itemPorDado: ReadonlyMap<string, ItemDaPagina>;
  readonly grupoPorCodigo: ReadonlyMap<string, GrupoDaPagina>;
  readonly derivacaoPorDado: ReadonlyMap<string, DefinicaoDerivacao>;
  readonly agregadoPorDado: ReadonlyMap<string, DefinicaoAgregado>;
}

/** O que a avaliação já resolveu, preenchido na ordem topológica. */
interface Andamento {
  readonly dados: Map<string, DadoResolvido>;
  readonly itens: Map<string, ItemAvaliado>;
  readonly grupos: Map<string, GrupoAvaliadoInterno>;
}

/**
 * Avalia o formulário contra as respostas, como o avaliador da API: resolve cada dado em ordem
 * topológica, com derivados e agregados assim que as dependências ficam prontas, e diz por campo se
 * aparece, se é obrigatório, quais restrições a resposta viola, se impede e quais opções valem; por
 * grupo, o mesmo para cada ocorrência; por termo, se aparece e se é obrigatório.
 *
 * O estado do dado de um campo segue esta ordem: oculto, não aplicável; exibição indeterminada,
 * indeterminado; resposta que atende, resolvido; validade que depende de resposta desconhecida,
 * indeterminado; sem resposta que valha, pendente se obrigatório ou com a seção aberta, e não
 * informado no opcional de seção concluída. O que pertence a um ciclo, ou depende de um, fica
 * indeterminado: o avaliador não decide sobre o que não consegue ordenar.
 */
export function avaliar(
  definicao: DefinicaoFormulario,
  entrada: EntradaDaAvaliacao,
): AvaliacaoInterna {
  const indice = indexar(definicao);
  const { ordem, foraDeOrdem } = ordenar(dadosEGruposAOrdenarDa(definicao, indice));
  const andamento: Andamento = {
    dados: new Map(entrada.dadosConhecidos),
    itens: new Map(),
    grupos: new Map(),
  };
  for (const codigo of ordem) resolverDadoOuGrupo(codigo, indice, entrada, andamento);
  for (const codigo of foraDeOrdem) deixarIndeterminado(codigo, indice, andamento);
  return montarAvaliacao(definicao, indice, andamento);
}

function indexar(definicao: DefinicaoFormulario): Indice {
  const itens = itensComAPagina(definicao);
  const grupos = gruposComAPagina(definicao);
  return {
    itens,
    grupos,
    itemPorDado: new Map(itens.map((par) => [par.item.dadoCodigo, par])),
    grupoPorCodigo: new Map(grupos.map((par) => [par.grupo.codigo, par])),
    derivacaoPorDado: new Map(definicao.derivacoes.map((d) => [d.dadoCodigo, d])),
    agregadoPorDado: new Map(definicao.agregados.map((a) => [a.codigo, a])),
  };
}

function itensComAPagina(definicao: DefinicaoFormulario): ItemDaPagina[] {
  return definicao.paginas.flatMap((pagina) => pagina.itens.map((item) => ({ pagina, item })));
}

function gruposComAPagina(definicao: DefinicaoFormulario): GrupoDaPagina[] {
  return definicao.paginas.flatMap((pagina) => pagina.grupos.map((grupo) => ({ pagina, grupo })));
}

function dadosEGruposAOrdenarDa(
  definicao: DefinicaoFormulario,
  { itens, grupos }: Indice,
): readonly DadoOuGrupoAOrdenar[] {
  return [
    ...dependenciasDosCampos(itens),
    ...dependenciasDosGrupos(grupos, itens.length),
    ...dependenciasDosDerivados(definicao),
  ];
}

function dependenciasDosCampos(itens: readonly ItemDaPagina[]): DadoOuGrupoAOrdenar[] {
  return itens.map((par, posicao) => ({
    codigo: par.item.dadoCodigo,
    citados: [...dadosCitadosPor(par.pagina.exibicao), ...par.item.dadosCitados],
    prioridade: posicao,
  }));
}

function dependenciasDosGrupos(
  grupos: readonly GrupoDaPagina[],
  primeiraPrioridade: number,
): DadoOuGrupoAOrdenar[] {
  return grupos.map((par, posicao) => ({
    codigo: par.grupo.codigo,
    citados: [
      ...dadosCitadosPor(par.pagina.exibicao),
      ...par.grupo.dadosDoCandidatoCitados,
      ...(par.grupo.incluiCandidato ? ['DATA_NASCIMENTO'] : []),
    ],
    prioridade: primeiraPrioridade + posicao,
  }));
}

function dependenciasDosDerivados(definicao: DefinicaoFormulario): DadoOuGrupoAOrdenar[] {
  return [
    ...definicao.derivacoes.map((d) => ({
      codigo: d.dadoCodigo,
      citados: d.dependencias,
      prioridade: PRIORIDADE_DERIVADO,
    })),
    ...definicao.agregados.map((a) => ({
      codigo: a.codigo,
      citados: [a.grupoCodigo],
      prioridade: PRIORIDADE_DERIVADO,
    })),
  ];
}

function resolverDadoOuGrupo(
  codigo: string,
  indice: Indice,
  entrada: EntradaDaAvaliacao,
  andamento: Andamento,
): void {
  const derivado = dadoDerivado(codigo, indice, andamento);
  if (derivado) andamento.dados.set(codigo, derivado);
  else if (indice.grupoPorCodigo.has(codigo)) {
    const par = indice.grupoPorCodigo.get(codigo) as GrupoDaPagina;
    andamento.grupos.set(codigo, avaliarGrupo(par.pagina, par.grupo, entrada, andamento.dados));
  } else resolverCampo(codigo, indice, entrada, andamento);
}

function dadoDerivado(
  codigo: string,
  indice: Indice,
  { dados, grupos }: Andamento,
): DadoResolvido | undefined {
  const derivacao = indice.derivacaoPorDado.get(codigo);
  if (derivacao) return derivar(derivacao, dados);
  const agregado = indice.agregadoPorDado.get(codigo);
  if (agregado) return agregar(grupos.get(agregado.grupoCodigo) as GrupoAvaliadoInterno, agregado);
  return undefined;
}

function resolverCampo(
  codigo: string,
  indice: Indice,
  entrada: EntradaDaAvaliacao,
  andamento: Andamento,
): void {
  const avaliado = avaliarItemDaPagina(
    indice.itemPorDado.get(codigo) as ItemDaPagina,
    entrada,
    andamento.dados,
  );
  andamento.dados.set(codigo, avaliado.dado);
  andamento.itens.set(codigo, avaliado.avaliacao);
}

function avaliarItemDaPagina(
  { pagina, item }: ItemDaPagina,
  entrada: EntradaDaAvaliacao,
  dados: Dados,
): ItemResolvido {
  return avaliarItem(item, entrada.respostas.get(item.dadoCodigo), {
    paginaCodigo: pagina.codigo,
    visivelDoContentor: avaliarOuVerdadeiro(pagina.exibicao, dados),
    paginaConcluida: entrada.paginasConcluidas.has(pagina.codigo),
    diaDoEnvio: entrada.diaDoEnvio,
    dados,
    fixo: entrada.dadosFixos?.has(item.dadoCodigo) ?? false,
  });
}

/** O que não se consegue ordenar não é decidido: o grupo e o campo ficam indeterminados. */
function deixarIndeterminado(codigo: string, indice: Indice, andamento: Andamento): void {
  const doGrupo = indice.grupoPorCodigo.get(codigo);
  if (doGrupo) {
    andamento.grupos.set(codigo, grupoIndeterminado(codigo, doGrupo.pagina.codigo));
    return;
  }
  andamento.dados.set(codigo, DADO_INDETERMINADO);
  const par = indice.itemPorDado.get(codigo);
  if (par) andamento.itens.set(codigo, campoIndeterminado(codigo, par));
}

function grupoIndeterminado(codigo: string, paginaCodigo: string): GrupoAvaliadoInterno {
  return {
    codigo,
    paginaCodigo,
    visivel: INDETERMINADO,
    obrigatorio: INDETERMINADO,
    estado: INDETERMINADO,
    contagemValida: true,
    ocorrenciaDoCandidatoValida: true,
    ocorrencias: [],
  };
}

function campoIndeterminado(codigo: string, par: ItemDaPagina): ItemAvaliado {
  return {
    dadoCodigo: codigo,
    paginaCodigo: par.pagina.codigo,
    visivel: INDETERMINADO,
    obrigatorio: INDETERMINADO,
    restricoesVioladas: [],
    impedido: par.item.impedimento ? INDETERMINADO : FALSO,
    opcoes: null,
  };
}

function montarAvaliacao(
  definicao: DefinicaoFormulario,
  indice: Indice,
  { dados, itens, grupos }: Andamento,
): AvaliacaoInterna {
  return {
    dados,
    paginas: paginasAvaliadas(definicao.paginas, dados),
    itens: indice.itens.map((par) => itens.get(par.item.dadoCodigo) as ItemAvaliado),
    grupos: indice.grupos.map((par) => grupos.get(par.grupo.codigo) as GrupoAvaliadoInterno),
    termos: termosAvaliados(definicao.termos, dados),
  };
}

function paginasAvaliadas(
  paginas: DefinicaoFormulario['paginas'],
  dados: Dados,
): AvaliacaoInterna['paginas'] {
  return paginas.map((pagina) => ({
    codigo: pagina.codigo,
    visivel: avaliarOuVerdadeiro(pagina.exibicao, dados),
  }));
}

function termosAvaliados(
  termos: DefinicaoFormulario['termos'],
  dados: Dados,
): AvaliacaoInterna['termos'] {
  return termos.map((termo) => {
    const visivel = avaliarOuVerdadeiro(termo.exibicao, dados);
    return {
      codigo: termo.codigo,
      visivel,
      obrigatorio: obrigatorioSeVisivel(visivel, termo.obrigatoriedade, dados),
    };
  });
}
