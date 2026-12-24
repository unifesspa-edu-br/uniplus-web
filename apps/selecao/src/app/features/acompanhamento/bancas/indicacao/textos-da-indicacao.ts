import type { TabelaDeRecusas } from '@uniplus/shared-ui/components';

export const PREFIXO_DAS_RECUSAS = 'uniplus.selecao.indicacao_de_banca.';

export const TEXTO_DO_MODO_AUTOMATICO =
  'O sistema distribui as pessoas desta análise. Para indicar, mude o modo de distribuição para manual, na aba Bancas do processo.';

export const TEXTO_DO_ENCAMINHAMENTO_PELO_SISTEMA =
  'O sistema encaminha as pessoas desta análise às bancas.';

export const COMPOSICAO_QUE_IMPEDE = 'não está confirmada ou não está completa.';

export const TEXTOS_DAS_RECUSAS_DA_INDICACAO: TabelaDeRecusas = {
  prefixos: [PREFIXO_DAS_RECUSAS],
  textos: {
    analise_inexistente: 'Esta análise não está disponível para a sua conta nesta fase.',
    analise_automatica: TEXTO_DO_MODO_AUTOMATICO,
    banca_de_outra_analise: 'Esta banca não vale para a análise nesta chamada.',
    banca_nao_pronta: `A composição da banca ${COMPOSICAO_QUE_IMPEDE}`,
    dado_ausente_na_inscricao: 'Falta um dado na inscrição.',
    ja_tem_banca: 'Já tem banca nesta análise.',
    envio_nao_concluido: 'Não concluiu o envio.',
    nao_passa_pela_analise: 'Não passa por esta análise.',
    convocacao_de_outra_chamada: 'Não foi convocada nesta chamada.',
  },
};

export const TEXTO_DA_RESPOSTA_INCERTA_DA_INDICACAO =
  'Não sabemos se a indicação foi gravada. Pode repetir o envio: o sistema não grava duas vezes o mesmo pedido.';

export function quantasPessoas(quantidade: number): string {
  return quantidade === 1 ? '1 pessoa' : `${quantidade} pessoas`;
}
