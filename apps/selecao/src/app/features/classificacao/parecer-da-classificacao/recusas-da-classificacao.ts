import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { TabelaDeRecusas } from '@uniplus/shared-ui/components';
import type { RecusasDoAto } from '../../parecer-da-banca/ato-do-parecer';
import {
  CAMPOS_COMUNS_DAS_RECUSAS_DO_PARECER,
  PREFIXOS_DAS_RECUSAS_DO_PARECER,
  TEXTOS_COMUNS_DAS_RECUSAS_DO_PARECER,
} from '../../parecer-da-banca/recusas-do-ato';

export const CODIGO_DO_CALCULO_SUBSTITUIDO = 'uniplus.selecao.classificacao.calculo_substituido';

export const TABELA_DE_RECUSAS_DA_CLASSIFICACAO: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.classificacao.', ...PREFIXOS_DAS_RECUSAS_DO_PARECER],
  textos: {
    ...TEXTOS_COMUNS_DAS_RECUSAS_DO_PARECER,
    calculo_informado_invalido:
      'Este cálculo não é desta fase. Feche, confira a lista atualizada e tente de novo.',
    calculo_nao_encontrado:
      'Este cálculo não foi encontrado. Feche, confira a lista atualizada e tente de novo.',
    calculo_substituido:
      'A classificação foi calculada de novo. Feche e confira a situação de cada parecer na lista atualizada.',
    calculo_nao_chegou_ao_fim:
      'O cálculo não chegou ao fim e não aceita parecer. Feche e confira a situação do cálculo na lista atualizada.',
    item_do_edital_repetido: 'O mesmo item do edital aparece mais de uma vez.',
    itens_do_edital_nao_admitidos: 'O parecer favorável não aceita itens do edital.',
    causas_diferentes:
      'No parecer desfavorável em conjunto, as inscrições precisam ter as mesmas causas. Filtre por uma causa.',
    texto_nao_admitido_no_deferimento: 'O parecer favorável não aceita texto complementar.',
    sem_inscricoes: 'Nenhuma inscrição foi informada.',
    lote_acima_do_limite: 'O pedido tem mais inscrições do que o limite permitido.',
    motivo_nao_aceito: 'O edital não aceita o motivo escolhido neste resultado. Escolha outro.',
    motivo_com_sentido_incompativel: 'O motivo escolhido não combina com o parecer do cálculo.',
    inscricao_nao_disponivel:
      'Não foi possível usar esta inscrição neste pedido. Confira a lista atualizada.',
    configuracao_mudou:
      'A configuração do processo mudou enquanto você decidia. Confira a lista atualizada e repita.',
    designacao_mudou:
      'Sua designação na banca mudou antes de o parecer ser registrado. Se ainda for titular, repita a operação.',
    conflito: 'A inscrição mudou antes de o parecer ser registrado. Repita a operação.',
  },
};

/** Neste pedido, a API só usa os códigos gerais de validação para os itens; o texto é o dela. */
const CAMPO_DAS_VALIDACOES_DOS_ITENS: Readonly<Record<string, string>> = {
  'uniplus.validacao.obrigatorio': 'itensDescumpridos',
  'uniplus.validacao.tamanho': 'itensDescumpridos',
  'uniplus.validacao.formato': 'itensDescumpridos',
};

export const RECUSAS_DA_CLASSIFICACAO: RecusasDoAto = {
  tabela: TABELA_DE_RECUSAS_DA_CLASSIFICACAO,
  campoDoCodigo: {
    ...CAMPOS_COMUNS_DAS_RECUSAS_DO_PARECER,
    texto_nao_admitido_no_deferimento: 'textoComplementar',
    item_do_edital_repetido: 'itensDescumpridos',
    itens_do_edital_nao_admitidos: 'itensDescumpridos',
    ...CAMPO_DAS_VALIDACOES_DOS_ITENS,
  },
};

/** Recusas que mostram que a lista em tela ficou para trás. */
const CODIGOS_QUE_PEDEM_NOVA_LEITURA: ReadonlySet<string> = new Set([
  'uniplus.selecao.classificacao.calculo_informado_invalido',
  'uniplus.selecao.classificacao.calculo_nao_encontrado',
  CODIGO_DO_CALCULO_SUBSTITUIDO,
  'uniplus.selecao.classificacao.calculo_nao_chegou_ao_fim',
  'uniplus.selecao.parecer_da_inscricao.resultado_ja_publicado',
  'uniplus.selecao.parecer_da_inscricao.parecer_repetido',
  'uniplus.selecao.parecer_da_inscricao.inscricao_nao_disponivel',
]);

export function pedeNovaLeitura(problema: ProblemDetails): boolean {
  return (
    CODIGOS_QUE_PEDEM_NOVA_LEITURA.has(problema.code) ||
    !!problema.errors?.some((erro) => CODIGOS_QUE_PEDEM_NOVA_LEITURA.has(erro.code))
  );
}
