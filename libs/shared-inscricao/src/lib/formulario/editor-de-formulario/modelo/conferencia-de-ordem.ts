import { dadosCitadosPeloCampo, dadosDoPredicado, predicadosDasRegras } from './citacoes';
import { nomeDoDado } from './codigos';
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
 * antes dele. Só os itens do formulário entram na conta: o pressuposto é conhecido antes, e o
 * derivado — cuja posição depende das dependências dele — fica com a API.
 */
interface VerificacaoDeOrdem {
  readonly ordem: number;
  readonly citados: readonly string[];
  readonly descricao: string;
}

function verificacaoDoItem(item: ItemDoFormulario): VerificacaoDeOrdem {
  return {
    ordem: item.ordem,
    citados: dadosCitadosPeloCampo(item).filter((dado) => dado !== item.dadoCodigo),
    descricao: `“${item.apresentacao.rotulo}”`,
  };
}

function verificacaoDoGrupo(grupo: GrupoDoFormulario): VerificacaoDeOrdem {
  return {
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

export function conferirOrdem(
  conteudo: ConteudoDoFormulario,
  nomes: ReadonlyMap<string, string>,
): ResultadoDaEdicao {
  const ficaDepois = ficaDepoisNoConteudo(conteudo);
  for (const verificacao of verificacoesDeOrdem(conteudo)) {
    const dado = verificacao.citados.find((citado) => ficaDepois(citado, verificacao.ordem));
    if (dado !== undefined) {
      return { ok: false, recusa: recusaDaCitacaoPosterior(verificacao.descricao, dado, nomes) };
    }
  }
  return { ok: true, conteudo };
}
