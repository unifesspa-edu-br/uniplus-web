import type { RecusaDoComando } from '@uniplus/shared-core/http';
import { recusaVista, type TabelaDeRecusas } from '@uniplus/shared-ui/components';
import { TEXTO_DO_RESULTADO_JA_PUBLICADO } from '../../parecer-da-banca/recusas-do-ato';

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
    resultado_ja_publicado: TEXTO_DO_RESULTADO_JA_PUBLICADO,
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
export const CAMPO_DO_CODIGO_DA_DECISAO: Readonly<Record<string, string>> = {
  motivo_nao_informado: 'motivoId',
  motivo_nao_aceito: 'motivoId',
  motivo_com_sentido_incompativel: 'motivoId',
  texto_invalido: 'textoComplementar',
};
export function recusaDaDecisao(recusa: RecusaDoComando | null) {
  return recusaVista(recusa, CAMPO_DO_CODIGO_DA_DECISAO, TABELA_DE_RECUSAS_DA_DECISAO);
}
