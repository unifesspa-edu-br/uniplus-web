import type { TabelaDeRecusas } from '@uniplus/shared-ui/components';
import { ModoDeDistribuicaoCodigo } from '@uniplus/shared-data/selecao';

export const TEXTOS_DA_ESCOLHA: Readonly<Record<ModoDeDistribuicaoCodigo, string>> = {
  [ModoDeDistribuicaoCodigo.AUTOMATICA]: 'escolha automática',
  [ModoDeDistribuicaoCodigo.MANUAL]: 'escolha manual',
};

export const OPCOES_DO_MODO = [
  {
    codigo: ModoDeDistribuicaoCodigo.AUTOMATICA,
    rotulo: 'Automática',
    descricao:
      'O sistema escolhe a banca de cada pessoa, entre as prontas, quando ela conclui o envio. Na entrevista por videoconferência, escolhe a banca com o primeiro horário livre. Não define quem avalia.',
  },
  {
    codigo: ModoDeDistribuicaoCodigo.MANUAL,
    rotulo: 'Manual',
    descricao: 'A unidade indica a banca de cada pessoa. Não define quem avalia.',
  },
] as const;

export const TEXTO_A_QUEM_SE_APLICA =
  'A mudança vale para as pessoas que ainda não têm banca. Quem já foi encaminhado continua na mesma banca.';

export const TEXTO_DA_MUDANCA_PARA_AUTOMATICA =
  'As pessoas que esperam a indicação são distribuídas em até 1 hora.';

export const TEXTO_DA_RESPOSTA_INCERTA_DO_MODO =
  'Não recebemos a resposta do servidor. Confira o modo em vigor antes de confirmar de novo.';

export const TEXTOS_DAS_RECUSAS_DO_MODO: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.forma_de_encaminhamento.', 'uniplus.selecao.banca.'],
  textos: {
    invalida: 'Escolha o modo automático ou o manual.',
    revisao_nao_informada:
      'Não foi possível conferir se o modo está atualizado. Recarregue a página e tente de novo.',
    nao_encontrada: 'Esta análise não está mais disponível. Atualize a página.',
  },
};
