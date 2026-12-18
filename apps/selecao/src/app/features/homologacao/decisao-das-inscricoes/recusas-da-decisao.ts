import type { ProblemDetails } from '@uniplus/shared-core/http';
import {
  mensagensDasRecusas,
  recusaVista,
  type TabelaDeRecusas,
} from '../../../envio-de-comando/causas-da-recusa';
import type { RecusaDoComando } from '../../../envio-de-comando/envio-do-comando';

export const TABELA_DE_RECUSAS_DA_DECISAO: TabelaDeRecusas = {
  prefixos: [
    'uniplus.selecao.parecer_da_inscricao.',
    'uniplus.selecao.ato_da_banca.',
    'uniplus.concorrencia.',
  ],
  textos: {
    resultado_invalido: 'O resultado do parecer não é válido. Feche e abra a decisão de novo.',
    sem_inscricoes: 'Nenhuma inscrição foi informada. Confira o filtro e tente de novo.',
    lote_acima_do_limite:
      'O pedido tem mais inscrições do que o limite permitido. Confira o filtro e tente de novo.',
    inscricoes_repetidas: 'A mesma inscrição aparece mais de uma vez no pedido.',
    indeferimento_em_lote: 'O indeferimento é feito uma inscrição por vez.',
    texto_nao_admitido_no_deferimento: 'O deferimento não aceita texto complementar.',
    texto_invalido:
      'O texto complementar passou do tamanho permitido. Reduza o texto ou deixe o campo em branco.',
    configuracao_mudou:
      'A configuração do processo mudou enquanto você decidia. Atualize a lista e repita a operação.',
    motivo_nao_informado: 'Escolha o motivo do parecer.',
    motivo_nao_aceito: 'O motivo escolhido não pode ser usado nesta fase. Escolha outro.',
    motivo_com_sentido_incompativel:
      'O motivo escolhido não combina com o resultado. No deferimento use motivo favorável; no indeferimento, desfavorável.',
    resultado_ja_publicado: 'O resultado desta etapa já foi publicado e não aceita novo parecer.',
    fase_anterior_nao_concluida:
      'A fase anterior ainda não terminou. O parecer só pode ser registrado depois dela.',
    designacao_mudou:
      'Sua designação na banca mudou antes de o parecer ser registrado. Atualize a tela e, se ainda for titular, repita a operação.',
    inscricao_nao_disponivel:
      'Não foi possível usar esta inscrição neste pedido. Atualize a lista; ela pode ter saído do alcance da banca.',
    deferimento_sem_sugestao: 'A apuração não sugere deferir esta inscrição.',
    parecer_repetido: 'A inscrição já tem este parecer, com o mesmo conteúdo.',
    conflito:
      'A inscrição mudou antes de o parecer ser registrado. Atualize a lista e repita a operação.',
    espera_esgotada: 'O sistema está ocupado. Aguarde um instante e tente de novo.',
  },
};
export const TEXTO_DA_RESPOSTA_INCERTA_DA_DECISAO =
  'Não sabemos se o parecer foi registrado. Pode repetir: o sistema não registra duas vezes o mesmo pedido. Para conferir, atualize a lista.';
export function avisoDoPedidoAnterior(identificacao: string): string {
  return `Este é o envio anterior, sem confirmação (${identificacao}). Repita-o para saber o resultado.`;
}
export const CAMPO_DO_CODIGO_DA_DECISAO: Readonly<Record<string, string>> = {
  motivo_nao_informado: 'motivoId',
  motivo_nao_aceito: 'motivoId',
  motivo_com_sentido_incompativel: 'motivoId',
  texto_invalido: 'textoComplementar',
};
export function recusaDaDecisao(recusa: RecusaDoComando | null) {
  return recusaVista(recusa, CAMPO_DO_CODIGO_DA_DECISAO, TABELA_DE_RECUSAS_DA_DECISAO);
}
export function mudouConfiguracao(recusa: RecusaDoComando | null): boolean {
  const codigos = ['configuracao_mudou', 'designacao_mudou'].map(
    (codigo) => `uniplus.selecao.ato_da_banca.${codigo}`,
  );
  const problema = recusa?.problema;
  return (
    !!problema &&
    (codigos.includes(problema.code) ||
      !!problema.errors?.some((erro) => codigos.includes(erro.code)))
  );
}
export function posicaoDaInscricao(field: string | undefined): number | null {
  const indice = /^inscricaoIds\[(\d+)\]$/.exec(field ?? '')?.[1];
  if (indice === undefined) return null;
  const posicao = Number(indice);
  return Number.isSafeInteger(posicao) ? posicao : null;
}
export function recusasPorPosicao(
  problema: ProblemDetails,
): ReadonlyMap<number, readonly string[]> {
  const grupos = new Map<number, string[]>();
  for (const causa of problema.errors ?? []) {
    const posicao = posicaoDaInscricao(causa.field);
    if (posicao === null) continue;
    const mensagens = mensagensDasRecusas(
      { ...problema, errors: [causa] },
      TABELA_DE_RECUSAS_DA_DECISAO,
    );
    grupos.set(posicao, [...(grupos.get(posicao) ?? []), ...mensagens]);
  }
  return grupos;
}
