/** Tudo o que a pessoa lê e ouve no aviso do vínculo de graduação. */
export const TEXTOS_DO_AVISO_DE_VINCULO = {
  nomeDoAviso: 'Vínculo de graduação',
  verificarDeNovo: 'Verificar de novo',
  verificando: 'Verificando se você tem vínculo ativo de graduação na Unifesspa…',
  pendente:
    'Ainda não conseguimos verificar se você tem vínculo ativo de graduação na Unifesspa. ' +
    'Você pode continuar preenchendo. Se algum documento obrigatório depender dessa resposta, o envio ' +
    'só será aceito depois da verificação: use «Verificar de novo».',
  antesDoPrazo:
    'Abra esta página de novo durante o prazo de envio: é então que verificamos se você tem vínculo ' +
    'ativo de graduação na Unifesspa.',
  depoisDoPrazo: (fim: string | null): string =>
    `O prazo de envio terminou${fim === null ? '' : ` em ${fim}`}, e não conseguimos verificar se ` +
    'você tem vínculo ativo de graduação na Unifesspa. Não é mais possível verificar nem enviar por aqui.',
  comVinculo: (data: string | null): string =>
    'Você tem vínculo ativo de graduação na Unifesspa' +
    `${data === null ? '' : `, conforme verificação de ${data}`}. ` +
    'Veja na lista de documentos o que o edital pede nesse caso.',
  semVinculo: 'Verificação concluída. Não encontramos vínculo ativo de graduação na Unifesspa.',
  /** Pelo código da recusa: o título e o detalhe da API não dizem o que fazer na convocação. */
  recusas: {
    'uniplus.selecao.inscricao.inscricao_cancelada':
      'Esta inscrição foi cancelada. Não é mais possível enviar os documentos da habilitação.',
    'uniplus.selecao.inscricao.cpf_ausente_no_token':
      'Não conseguimos identificar o seu CPF na conta em uso. Saia e entre de novo. ' +
      'Se continuar, procure o atendimento do processo seletivo.',
    'uniplus.selecao.inscricao.dono_divergente':
      'Esta inscrição não é da conta em uso. Entre com a conta usada na inscrição.',
    'uniplus.selecao.inscricao.nao_encontrada':
      'Não encontramos a sua inscrição neste processo seletivo. Volte à lista das suas inscrições.',
    'uniplus.selecao.preenchimento_da_convocacao.convocacao_nao_encontrada':
      'Não encontramos esta convocação na sua inscrição. Volte à lista das suas convocações.',
  },
} as const;

/** A recusa da verificação que repetir o pedido não muda. */
export type RecusaDaVerificacao = keyof typeof TEXTOS_DO_AVISO_DE_VINCULO.recusas;

export function ehRecusaDaVerificacao(codigo: string): codigo is RecusaDaVerificacao {
  return Object.hasOwn(TEXTOS_DO_AVISO_DE_VINCULO.recusas, codigo);
}
