export const DESTAQUES = {
  informacao: 'Informação',
  erro: 'Erro',
  atencao: 'Atenção',
  sucesso: 'Sucesso',
} as const;

export type TipoDeDestaque = keyof typeof DESTAQUES;
export const MARCADORES_DE_DESTAQUE = Object.keys(DESTAQUES) as TipoDeDestaque[];
