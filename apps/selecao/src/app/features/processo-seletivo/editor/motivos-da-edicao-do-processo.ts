/**
 * Ids dos avisos a que os controles do assistente apontam por `aria-describedby`. O aviso de cada
 * razão já existe na tela; só o da ação em andamento é próprio, e só para leitor de tela.
 */
export const IDS_DO_MOTIVO_DA_EDICAO = {
  acaoEmAndamento: 'motivo-da-acao-em-andamento',
  gravacaoSemResposta: 'aviso-de-gravacao-sem-resposta',
  leituraPendente: 'resultado-da-gravacao',
  regrasDeDeliberacaoIndisponiveis: 'aviso-de-regras-de-deliberacao-indisponiveis',
} as const;
