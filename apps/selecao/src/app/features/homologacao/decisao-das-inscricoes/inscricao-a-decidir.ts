export interface InscricaoADecidir {
  readonly id: string;
  readonly referencia: string;
  readonly numero: string | null;
  readonly nome: string | null;
}

export function identificacaoDaInscricao(inscricao: InscricaoADecidir): string {
  return inscricao.numero
    ? `inscrição ${inscricao.numero}`
    : `inscrição sem número, código ${inscricao.referencia}`;
}
