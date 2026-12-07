import {
  calculadosQueDependemDe,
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
 * Recusa a ordem em que um item, um grupo ou uma seção cita dado coletado por item que não vem
 * antes dele. Pressupostos são conhecidos antes; dados calculados dependem dos campos que os formam.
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

function ficaDepoisNoConteudo(
  conteudo: ConteudoDoFormulario,
): (dado: string, ordem: number) => boolean {
  const posicao = new Map((conteudo.itens ?? []).map((item) => [item.dadoCodigo, item.ordem]));
  const pressupostos = new Set(conteudo.pressupostos ?? []);
  return (dado, ordem) => !pressupostos.has(dado) && (posicao.get(dado) ?? -Infinity) >= ordem;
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

type PosicoesDoFormulario = {
  antes: ReturnType<typeof ficaDepoisNoConteudo>;
  depois: ReturnType<typeof ficaDepoisNoConteudo>;
};

function recusaDoCalculado(
  antes: VerificacaoDeOrdem,
  depois: VerificacaoDeOrdem,
  dependencias: ReadonlyMap<string, readonly string[]>,
  posicoes: PosicoesDoFormulario,
): { campo: string; calculado: string } | undefined {
  for (const calculado of depois.citados) {
    const campos = dependencias.get(calculado) ?? [];
    if (campos.some((campo) => posicoes.antes(campo, antes.ordem))) continue;
    const campo = campos.find((dado) => posicoes.depois(dado, depois.ordem));
    if (campo !== undefined) return { campo, calculado };
  }
  return undefined;
}

function ficaIndisponivelNoConteudo(conteudo: ConteudoDoFormulario) {
  const ficaDepois = ficaDepoisNoConteudo(conteudo);
  const conhecidos = new Set([
    ...(conteudo.itens ?? []).map((item) => item.dadoCodigo),
    ...(conteudo.pressupostos ?? []),
  ]);
  return (dado: string, ordem: number) => !conhecidos.has(dado) || ficaDepois(dado, ordem);
}

function posicoesDosConteudos(
  antes: ConteudoDoFormulario,
  depois: ConteudoDoFormulario,
): PosicoesDoFormulario {
  return { antes: ficaIndisponivelNoConteudo(antes), depois: ficaIndisponivelNoConteudo(depois) };
}

function recusaDeOrdemDoCalculado(
  antes: ConteudoDoFormulario,
  depois: ConteudoDoFormulario,
  contexto: ContextoDaRemocao,
): string | null {
  const anteriores = new Map(verificacoesDeOrdem(antes).map((v) => [v.chave, v]));
  const dependencias = dependenciasDosCalculados(contexto);
  const posicoes = posicoesDosConteudos(antes, depois);
  for (const verificacao of verificacoesDeOrdem(depois)) {
    const anterior = anteriores.get(verificacao.chave);
    const recusa = anterior && recusaDoCalculado(anterior, verificacao, dependencias, posicoes);
    if (recusa !== undefined) return textoDaRecusa(recusa, verificacao, contexto.nomes);
  }
  return null;
}

function textoDaRecusa(
  recusa: { campo: string; calculado: string },
  verificacao: VerificacaoDeOrdem,
  nomes: ReadonlyMap<string, string>,
): string {
  return recusaPorCalculadoEmUso({
    acao: 'mover para essa posição',
    verbo: 'mover',
    quem: verificacao.descricao.charAt(0).toLowerCase() + verificacao.descricao.slice(1),
    calculado: nomeDoDado(nomes, recusa.calculado),
    origem: `de “${nomeDoDado(nomes, recusa.campo)}”, e esse campo ficaria depois de quem o usa`,
  });
}

function recusaDaOrdemDireta(
  conteudo: ConteudoDoFormulario,
  nomes: ReadonlyMap<string, string>,
): string | null {
  const ficaDepois = ficaDepoisNoConteudo(conteudo);
  for (const verificacao of verificacoesDeOrdem(conteudo)) {
    const dado = verificacao.citados.find((citado) => ficaDepois(citado, verificacao.ordem));
    if (dado !== undefined) return recusaDaCitacaoPosterior(verificacao.descricao, dado, nomes);
  }
  return null;
}

export function conferirOrdem(
  antes: ConteudoDoFormulario,
  depois: ConteudoDoFormulario,
  contexto: ContextoDaRemocao,
): ResultadoDaEdicao {
  const recusa =
    recusaDaOrdemDireta(depois, contexto.nomes) ??
    recusaDeOrdemDoCalculado(antes, depois, contexto);
  return recusa === null ? { ok: true, conteudo: depois } : { ok: false, recusa };
}
