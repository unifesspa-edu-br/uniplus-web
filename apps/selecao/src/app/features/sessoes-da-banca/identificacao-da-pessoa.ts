/**
 * O único lugar que diz como uma pessoa convocada aparece na agenda: tabelas, rótulos de botões,
 * diálogos e avisos passam por aqui.
 */
export interface PessoaConvocada {
  readonly numeroInscricao: string;
  /** Ausente quando a pessoa não tem nome lido. */
  readonly nome?: string | null;
}

export const TITULO_DA_IDENTIFICACAO = 'Inscrição';

export function identificacaoDaPessoa({ numeroInscricao, nome }: PessoaConvocada): string {
  return nome ? `${numeroInscricao}, ${nome}` : numeroInscricao;
}

/** A identificação dentro de uma frase ou do nome de um controle. */
export function descricaoDaPessoa(pessoa: PessoaConvocada): string {
  return `inscrição ${identificacaoDaPessoa(pessoa)}`;
}
