import {
  calculadosQueDependemDe,
  citaveisAntesDe,
  dadosCitadosPeloCampo,
  dadosDoPredicado,
  predicadosDasRegras,
} from './citacoes';
import type { ContextoDaRemocao } from './contexto-do-editor';
import { nomeDoDado, recusaPorCalculadoEmUso } from './codigos';
import { paginasEmOrdem, primeiraOrdemDaPagina } from './ordem-das-entradas';
import {
  ConteudoDoFormulario,
  PaginaDoFormulario,
  GrupoDoFormulario,
  ItemDoFormulario,
  ResultadoDaEdicao,
} from './tipos';

/**
 * Recusa apenas a citação que o movimento tira de ordem. Pressupostos são conhecidos antes;
 * dados calculados dependem dos campos que os formam.
 */
interface VerificacaoDeOrdem {
  readonly chave: string;
  readonly ordem: number;
  readonly citados: readonly string[];
  readonly descricao: string;
}

function verificacaoDoItem(item: ItemDoFormulario): VerificacaoDeOrdem {
  return {
    chave: `campo:${item.dadoCodigo}`,
    ordem: item.ordem,
    citados: dadosCitadosPeloCampo(item).filter((dado) => dado !== item.dadoCodigo),
    descricao: `“${item.apresentacao.rotulo}”`,
  };
}

function verificacaoDoGrupo(grupo: GrupoDoFormulario): VerificacaoDeOrdem {
  return {
    chave: `grupo:${grupo.codigo}`,
    ordem: grupo.ordem,
    // Os campos do grupo também citam: o dado de membro não tem posição e não entra na conta.
    citados: [
      ...predicadosDasRegras(grupo.regras).flatMap(dadosDoPredicado),
      ...grupo.subitens.flatMap(dadosCitadosPeloCampo),
    ],
    descricao: `O grupo “${grupo.rotulo}”`,
  };
}

function verificacaoDaSecao(
  conteudo: ConteudoDoFormulario,
  pagina: PaginaDoFormulario,
): VerificacaoDeOrdem {
  return {
    chave: `secao:${pagina.codigo}`,
    ordem: primeiraOrdemDaPagina(conteudo, pagina.ordem),
    citados: dadosDoPredicado(pagina.exibicao ?? null),
    descricao: `A seção “${pagina.apresentacao.titulo}”`,
  };
}

function verificacoesDeOrdem(conteudo: ConteudoDoFormulario): readonly VerificacaoDeOrdem[] {
  return [
    ...(conteudo.itens ?? []).map(verificacaoDoItem),
    ...(conteudo.grupos ?? []).map(verificacaoDoGrupo),
    ...paginasEmOrdem(conteudo).map((pagina) => verificacaoDaSecao(conteudo, pagina)),
  ];
}

export function recusaDaCitacaoPosterior(
  descricao: string,
  citado: string,
  nomes: ReadonlyMap<string, string>,
): string {
  return `${descricao} cita “${nomeDoDado(nomes, citado)}”, que ficaria depois. Mova primeiro o campo citado.`;
}

function dependenciasDosCalculados(
  contexto: ContextoDaRemocao,
): ReadonlyMap<string, readonly string[]> {
  const dependencias = new Map<string, string[]>();
  for (const dado of contexto.catalogoDasDependencias) {
    for (const calculado of calculadosQueDependemDe(dado.codigo, contexto)) {
      dependencias.set(calculado, [...(dependencias.get(calculado) ?? []), dado.codigo]);
    }
  }
  return dependencias;
}

type CitacaoForaDeOrdem = { verificacao: VerificacaoDeOrdem; citado: string; origem: string };
type ConteudosComparados = {
  antes: ConteudoDoFormulario;
  depois: ConteudoDoFormulario;
};
type ComparacaoDeOrdem = {
  verificacoesAnteriores: Map<string, VerificacaoDeOrdem>;
  dependencias: ReadonlyMap<string, readonly string[]>;
  conteudos: ConteudosComparados;
};

function verificacoesPorChave(conteudo: ConteudoDoFormulario): Map<string, VerificacaoDeOrdem> {
  return new Map(
    verificacoesDeOrdem(conteudo).map((verificacao) => [verificacao.chave, verificacao]),
  );
}

function prepararComparacaoDeOrdem(
  antes: ConteudoDoFormulario,
  depois: ConteudoDoFormulario,
  contexto: ContextoDaRemocao,
): ComparacaoDeOrdem {
  return {
    verificacoesAnteriores: verificacoesPorChave(antes),
    dependencias: dependenciasDosCalculados(contexto),
    conteudos: { antes, depois },
  };
}

function origensIndisponiveis(
  origens: readonly string[],
  ordens: { antes: number; depois: number },
  conteudos: ConteudosComparados,
): readonly string[] {
  if (origens.some((origem) => !citaveisAntesDe(conteudos.antes, ordens.antes, null).has(origem)))
    return [];
  return origens.filter(
    (origem) => !citaveisAntesDe(conteudos.depois, ordens.depois, null).has(origem),
  );
}

function novasCitacoesDaVerificacao(
  verificacao: VerificacaoDeOrdem,
  comparacao: ComparacaoDeOrdem,
): CitacaoForaDeOrdem[] {
  const anterior = comparacao.verificacoesAnteriores.get(verificacao.chave);
  if (anterior === undefined) return [];
  const ordens = { antes: anterior.ordem, depois: verificacao.ordem };
  return verificacao.citados.flatMap((citado) => {
    const origens = comparacao.dependencias.get(citado) ?? [citado];
    const indisponiveis = origensIndisponiveis(origens, ordens, comparacao.conteudos);
    return indisponiveis.map((origem) => ({ verificacao, citado, origem }));
  });
}

function novasCitacoesForaDeOrdem(
  antes: ConteudoDoFormulario,
  depois: ConteudoDoFormulario,
  contexto: ContextoDaRemocao,
): CitacaoForaDeOrdem[] {
  const comparacao = prepararComparacaoDeOrdem(antes, depois, contexto);
  return verificacoesDeOrdem(depois).flatMap((verificacao) =>
    novasCitacoesDaVerificacao(verificacao, comparacao),
  );
}

function textoDaRecusaPorCalculado(
  nova: CitacaoForaDeOrdem,
  nomes: ReadonlyMap<string, string>,
): string {
  const { verificacao, citado, origem } = nova;
  return recusaPorCalculadoEmUso({
    acao: 'mover para essa posição',
    verbo: 'mover',
    quem: verificacao.descricao.charAt(0).toLowerCase() + verificacao.descricao.slice(1),
    calculado: nomeDoDado(nomes, citado),
    origem: `de “${nomeDoDado(nomes, origem)}”, e esse campo ficaria depois de quem o usa`,
  });
}

function ehCitacaoDireta(citacao: CitacaoForaDeOrdem): boolean {
  return citacao.origem === citacao.citado;
}

export function conferirOrdem(
  antes: ConteudoDoFormulario,
  depois: ConteudoDoFormulario,
  contexto: ContextoDaRemocao,
): ResultadoDaEdicao {
  const novas = novasCitacoesForaDeOrdem(antes, depois, contexto);
  const nova = novas.find(ehCitacaoDireta) ?? novas[0];
  if (nova === undefined) return { ok: true, conteudo: depois };
  const recusa = ehCitacaoDireta(nova)
    ? recusaDaCitacaoPosterior(nova.verificacao.descricao, nova.citado, contexto.nomes)
    : textoDaRecusaPorCalculado(nova, contexto.nomes);
  return { ok: false, recusa };
}
