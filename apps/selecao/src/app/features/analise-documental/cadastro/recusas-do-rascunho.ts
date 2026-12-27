import { MENSAGEM_SEM_RESPOSTA, type ProblemDetails } from '@uniplus/shared-core/http';

import { mensagensDasRecusas, type TabelaDeRecusas } from '@uniplus/shared-ui/components';
import type { FalhasDaGravacao } from './mudancas-por-gravar';
import { CHAVE_DO_PARECER, type CorpoDoEnvio } from './partes-do-rascunho';
import { chaveDoItem } from './pontos-do-cadastro';
import { chaveDaMarcacaoApontada } from './recusas-das-marcacoes';
import { providenciaDaRecusa, type ProvidenciaDaRecusa } from './providencia-da-recusa';

const SEM_VERSAO =
  'Não foi possível conferir qual versão do cadastro você estava vendo. Confira e grave de novo.';

export const MUDOU_EM_OUTRA_ABA =
  'As informações deste cadastro mudaram em outra aba. O que você fez aqui foi mantido: confira e grave de novo.';
export const FORA_DE_ANALISE =
  'Este cadastro não está mais em análise com você, e nada mais é gravado nele.';

const TABELA: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.'],
  textos: {
    'avaliacao.precondicao_falhou':
      'O cadastro mudou depois que você o abriu. Confira e grave de novo.',
    'avaliacao.precondicao_requerida': SEM_VERSAO,
    precondicao_malformada: SEM_VERSAO,
    'conferencia_da_banca.alterada_em_outra_aba': MUDOU_EM_OUTRA_ABA,
  },
};

const CAMPO_DO_PARECER = /^parecerPreliminar(\.|$)/;
const PARECER: ItemApontado = { parte: 'parecer', chave: CHAVE_DO_PARECER };
const CAMPO_DO_PEDIDO = /^(pedidos|pedidosRetirados)\[(\d+)\]/;

/** Os motivos da recusa em cada item, pela parte do rascunho a que ele pertence. */
export interface FalhasPorParte {
  readonly marcacoes: FalhasDaGravacao;
  readonly pedidos: FalhasDaGravacao;
  readonly parecer: FalhasDaGravacao;
}

export interface ItemApontado {
  readonly parte: keyof FalhasPorParte;
  readonly chave: string;
}

export interface RecusaDoPedido {
  readonly motivoId: string | null | undefined;
  readonly explicacao: string | null | undefined;
  readonly campos: Readonly<Record<string, string>>;
  readonly semCampo: string;
}

/**
 * O que um envio sem êxito deixa para fazer. `sem-resposta`: pode ter sido gravado. `parar`: o que a
 * pessoa vê já não vale, e nada segue sem ação dela. `recusar`: falham só os itens informados.
 */
export type DesfechoSemGravacao =
  | { readonly tipo: 'sem-resposta' | 'parar'; readonly motivo: string }
  | {
      readonly tipo: 'recusar';
      readonly falhas: FalhasPorParte;
      readonly motivoDoParecer?: string;
      readonly recusasDosPedidos: Readonly<Record<string, RecusaDoPedido>>;
    };

function podeTerGravado(problema: ProblemDetails | null): boolean {
  return problema === null || problema.status === 0 || problema.status >= 500;
}

/** Sem saber o que ficou gravado, ou recusados os itens, a tela só segue depois de ler de novo. */
export function providenciaDaGravacao(problema: ProblemDetails | null): ProvidenciaDaRecusa {
  if (problema === null || podeTerGravado(problema)) return 'reler';
  const providencia = providenciaDaRecusa(problema);
  return providencia === 'nenhuma' && problema.status === 422 ? 'reler' : providencia;
}

export function desfechoSemGravacao(
  problema: ProblemDetails | null,
  corpo: CorpoDoEnvio,
): DesfechoSemGravacao {
  const motivo = problema ? mensagensDasRecusas(problema, TABELA).join(' ') : MENSAGEM_SEM_RESPOSTA;
  if (problema === null || podeTerGravado(problema)) return { tipo: 'sem-resposta', motivo };
  if (problema.status !== 422 && providenciaDaRecusa(problema) !== 'nenhuma') {
    return { tipo: 'parar', motivo };
  }
  return recusaDosItens(problema, corpo, motivo);
}

function recusaDosItens(
  problema: ProblemDetails,
  corpo: CorpoDoEnvio,
  motivo: string,
): DesfechoSemGravacao {
  const apontados = motivosPorItem(problema, corpo, TABELA);
  const envioInteiro = itensDoCorpo(corpo).map((item) => ({ ...item, motivo }));
  const motivoDoParecer = mensagemDoMotivoDoParecer(problema, TABELA);
  return {
    tipo: 'recusar',
    falhas: porParte(apontados ?? envioInteiro),
    recusasDosPedidos: recusasDosPedidos(problema, corpo, apontados === null),
    ...(motivoDoParecer ? { motivoDoParecer } : {}),
  };
}

function recusasDosPedidos(problema: ProblemDetails, corpo: CorpoDoEnvio, envioInteiro: boolean) {
  const campos = camposDosPedidos(problema, corpo, TABELA);
  const recusas: Record<string, RecusaDoPedido> = {};
  for (const pedido of corpo.pedidos ?? []) {
    const chave = chaveDoItem(pedido);
    const semCampo = mensagensSemCampo(problema, corpo, chave, envioInteiro);
    recusas[chave] = {
      motivoId: pedido.motivoId,
      explicacao: pedido.explicacao,
      campos: campos[chave] ?? {},
      semCampo: problema.errors?.length
        ? semCampo
        : mensagensDasRecusas(problema, TABELA).join(' '),
    };
  }
  return recusas;
}

function mensagensSemCampo(
  problema: ProblemDetails,
  corpo: CorpoDoEnvio,
  chave: string,
  envioInteiro: boolean,
): string {
  const causas = (problema.errors ?? []).filter((causa) => {
    if (/^pedidos\[\d+\]\.(motivoId|explicacao)$/.test(causa.field ?? '')) return false;
    const item = itemApontado(causa, corpo);
    return (item?.parte === 'pedidos' && item.chave === chave) || (envioInteiro && !item);
  });
  return causas.length
    ? mensagensDasRecusas({ ...problema, errors: causas }, TABELA).join(' ')
    : '';
}

export function camposDosPedidos(
  problema: ProblemDetails,
  corpo: CorpoDoEnvio,
  tabela: TabelaDeRecusas,
): Readonly<Record<string, Readonly<Record<string, string>>>> {
  const campos: Record<string, Record<string, string>> = {};
  for (const causa of problema.errors ?? []) {
    const apontado = campoDoPedido(causa, corpo);
    if (!apontado) continue;
    const mensagem = mensagensDasRecusas({ ...problema, errors: [causa] }, tabela).join(' ');
    const recusas = (campos[apontado.chave] ??= {});
    recusas[apontado.campo] = [recusas[apontado.campo], mensagem].filter(Boolean).join(' ');
  }
  return campos;
}

function campoDoPedido(causa: Causa, corpo: CorpoDoEnvio): { chave: string; campo: string } | null {
  const [, posicao, campo] =
    /^pedidos\[(\d+)\]\.(motivoId|explicacao)$/.exec(causa.field ?? '') ?? [];
  const pedido = corpo.pedidos?.[Number(posicao)];
  return pedido && campo ? { chave: chaveDoItem(pedido), campo } : null;
}

export function mensagemDoMotivoDoParecer(
  problema: ProblemDetails,
  tabela: TabelaDeRecusas,
): string | undefined {
  const errors = problema.errors?.filter((causa) => causa.field === 'parecerPreliminar.motivoId');
  return errors?.length
    ? mensagensDasRecusas({ ...problema, errors }, tabela).join(' ')
    : undefined;
}

function itensDoCorpo(corpo: CorpoDoEnvio): readonly ItemApontado[] {
  const pedidos = [...(corpo.pedidos ?? []), ...(corpo.pedidosRetirados ?? [])];
  return [
    ...(corpo.marcacoes ?? []).map(({ chave }) => ({ parte: 'marcacoes', chave }) as const),
    ...pedidos.map((pedido) => ({ parte: 'pedidos', chave: chaveDoItem(pedido) }) as const),
    ...(corpo.parecerPreliminar === undefined ? [] : [PARECER]),
  ];
}

interface MotivoDoItem extends ItemApontado {
  readonly motivo: string;
}

function daParte(motivos: readonly MotivoDoItem[], parte: ItemApontado['parte']): FalhasDaGravacao {
  const falhas: Record<string, string> = {};
  for (const { chave, motivo } of motivos.filter((item) => item.parte === parte)) {
    falhas[chave] = falhas[chave] ? `${falhas[chave]} ${motivo}` : motivo;
  }
  return falhas;
}

function porParte(motivos: readonly MotivoDoItem[]): FalhasPorParte {
  return {
    marcacoes: daParte(motivos, 'marcacoes'),
    pedidos: daParte(motivos, 'pedidos'),
    parecer: daParte(motivos, 'parecer'),
  };
}

/** Nulo quando alguma causa não aponta um item enviado: aí o envio inteiro falha. */
function motivosPorItem(
  problema: ProblemDetails,
  corpo: CorpoDoEnvio,
  tabela: TabelaDeRecusas,
): readonly MotivoDoItem[] | null {
  const causas = problema.errors ?? [];
  const apontados = causas.flatMap((causa) => motivoDaCausa(problema, causa, corpo, tabela));
  return causas.length > 0 && apontados.length === causas.length ? apontados : null;
}

type Causa = NonNullable<ProblemDetails['errors']>[number];

function motivoDaCausa(
  problema: ProblemDetails,
  causa: Causa,
  corpo: CorpoDoEnvio,
  tabela: TabelaDeRecusas,
): readonly MotivoDoItem[] {
  const item = itemApontado(causa, corpo);
  if (!item) return [];
  const [motivo] = mensagensDasRecusas({ ...problema, errors: [causa] }, tabela);
  return [{ ...item, motivo }];
}

/** Os motivos dos itens que a recusa aponta; as causas que não apontam item ficam de fora. */
export function falhasApontadas(
  problema: ProblemDetails,
  corpo: CorpoDoEnvio,
  tabela: TabelaDeRecusas,
): FalhasPorParte {
  const causas = problema.errors ?? [];
  return porParte(causas.flatMap((causa) => motivoDaCausa(problema, causa, corpo, tabela)));
}

function itemApontado(causa: Causa, corpo: CorpoDoEnvio): ItemApontado | null {
  const marcacao = chaveDaMarcacaoApontada(causa, corpo.marcacoes ?? []);
  if (marcacao) return { parte: 'marcacoes', chave: marcacao };
  if (CAMPO_DO_PARECER.test(causa.field ?? '')) return PARECER;
  const [, lista, posicao] = CAMPO_DO_PEDIDO.exec(causa.field ?? '') ?? [];
  return lista ? pedidoNaPosicao(lista, Number(posicao), corpo) : null;
}

function pedidoNaPosicao(lista: string, posicao: number, corpo: CorpoDoEnvio): ItemApontado | null {
  const pedidos = lista === 'pedidosRetirados' ? corpo.pedidosRetirados : corpo.pedidos;
  const pedido = pedidos?.[posicao];
  return pedido ? { parte: 'pedidos', chave: chaveDoItem(pedido) } : null;
}
