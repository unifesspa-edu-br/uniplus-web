/** Uma análise de um tipo de banca, numa etapa ou na própria fase (`etapaId` nulo). */
export interface AnaliseSemBanca {
  readonly etapaId: string | null;
  readonly rotulo: string;
}

/** As análises que a chamada terá sem banca. É só aviso: não impede publicar. */
export interface AvisosSobreAsBancas {
  readonly analisesSemBancaPrevista: readonly AnaliseSemBanca[];
  readonly analisesSemBancaPronta: readonly AnaliseSemBanca[];
}

/** O campo falta quando a conta não pode vê-lo ou quando não foi possível apurar. */
export interface ComAvisosSobreAsBancas {
  readonly avisosSobreAsBancas?: AvisosSobreAsBancas;
}
