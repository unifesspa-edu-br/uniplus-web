/**
 * O único lugar que diz como uma pessoa convocada aparece na agenda: tabelas, rótulos de botões,
 * diálogos e avisos passam por aqui.
 */
export interface PessoaConvocada {
  readonly numeroInscricao: string;
}

export const TITULO_DA_IDENTIFICACAO = 'Número da inscrição';

export function identificacaoDaPessoa({ numeroInscricao }: PessoaConvocada): string {
  return numeroInscricao;
}

/** A identificação dentro de uma frase ou do nome de um controle. */
export function descricaoDaPessoa(pessoa: PessoaConvocada): string {
  return `inscrição ${identificacaoDaPessoa(pessoa)}`;
}
