// O que ainda espera decisão. O resto da tela só usa estas constantes: quando a decisão sair, a
// mudança é aqui.

/** Com todos os documentos aceitos, pede um motivo favorável e um texto para o parecer inteiro. */
export const PEDIDO_COM_TUDO_ACEITO = { motivoFavoravel: true, textoDoAceite: true } as const;

/**
 * Regra provisória: o parecer com item da lista de conferência sem marcação é recusado, com a
 * lista do que falta.
 */
export const TODO_ITEM_DE_CONFERENCIA_EXIGE_MARCACAO = true;

/** O documento entregue a que quem avalia não tem acesso não se decide e impede o parecer. */
export const DOCUMENTO_SEM_ACESSO_IMPEDE_O_PARECER = true;

/** Caracteres de cada texto do parecer: o de um documento não aceito e o do aceite. */
export const TAMANHO_MAXIMO_DO_TEXTO = 2000;

/** Itens do edital que se pode indicar em um documento não aceito. */
export const MAXIMO_DE_ITENS_DO_EDITAL = 20;

// Falta decidir se a banca revela o CPF completo dos dados declarados, e com que permissão. Até lá a
// tela mostra o CPF como a consulta o envia.
