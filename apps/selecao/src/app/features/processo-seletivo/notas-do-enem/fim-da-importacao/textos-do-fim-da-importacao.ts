import { SituacaoDaClassificacaoDoItemCodigo } from '@uniplus/shared-data/selecao';

/**
 * Os textos da seção que a API não entrega. Ficam juntos porque os requisitos que os definem ainda
 * podem mudar.
 */
export const TEXTOS = {
  titulo: 'Fim da importação',
  conferindo: 'Conferindo a importação. Isso pode levar alguns segundos.',
  atualizando: 'Atualizando…',
  atualizar: 'Atualizar situação',
  falhaDaReleitura: 'Atualize a situação antes de confirmar.',
  parouDeAtualizar: 'A situação deixou de ser atualizada sozinha. Use «Atualizar situação».',
  semImpedimentos: 'Nada impede a confirmação.',
  avisosAindaNaoConferidos: 'Os avisos ainda não puderam ser conferidos.',
  semAvisos: 'Nenhum aviso.',
  alcanceDosAvisos:
    'Os avisos não impedem a confirmação, mas podem impedir o cálculo. A correção cabe à unidade responsável pela fase.',
  semContagem: 'Só é possível contar quando a consulta ao INEP estiver completa.',
  semConfirmacao: 'O fim da importação ainda não foi confirmado.',
  confirmarDeNovo: 'É preciso confirmar de novo.',
  semResultado:
    'Quem não tem resultado em nenhuma edição que indicou é eliminado no resultado preliminar e pode recorrer.',
  calculoDepoisDaConfirmacao: 'O cálculo começa depois da confirmação.',
  confirmar: 'Confirmar o fim da importação',
  resolvaOsImpedimentos: 'Para confirmar, resolva os impedimentos listados acima.',
  aguardeAAtualizacao: 'A confirmação fica disponível quando a situação terminar de atualizar.',
  releituraFalhou:
    'A situação não pôde ser atualizada. Feche e atualize a situação antes de confirmar.',
  situacaoMudou: 'A situação da importação mudou. Feche e confira a seção antes de confirmar.',
  aoConfirmar: 'Depois da confirmação, o cálculo da classificação começa.',
  confiraDeNovo: 'Feche e confira a situação antes de confirmar de novo.',
  confirmado: 'Fim da importação confirmado',
  jaEstavaConfirmado: 'O fim da importação já estava confirmado',
  calculoIniciado: 'O cálculo da classificação começa em seguida.',
  aguardeAConfirmacao: 'Aguarde a confirmação terminar.',
} as const;

/** O que fazer diante de cada impedimento, além da mensagem da API. */
export const ORIENTACAO_DO_IMPEDIMENTO: Readonly<Record<string, string>> = {
  'uniplus.selecao.notas_do_enem.inscricoes_em_andamento': 'Espere o fim do período de inscrição.',
  'uniplus.selecao.notas_do_enem.conflito_do_inep_pendente':
    'Decida os conflitos na importação das notas, nesta mesma tela.',
};

export const CONSULTA_DO_INEP_INCOMPLETA =
  'uniplus.selecao.notas_do_enem.consulta_do_inep_incompleta';

export function orientacaoDasPartesQueFaltam(edicoes: readonly string[]): string {
  return `Importe as partes que faltam. Edições com consulta incompleta: ${edicoes.join(', ')}.`;
}

export const ORIENTACAO_DA_SITUACAO: Partial<Record<SituacaoDaClassificacaoDoItemCodigo, string>> =
  {
    [SituacaoDaClassificacaoDoItemCodigo.NAO_CONCLUIDA]:
      'A unidade responsável pela fase pode pedir de novo.',
  };
