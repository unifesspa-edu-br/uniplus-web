export interface VersaoDoTermoPendente {
  readonly id: string;
  readonly numero: number;
  readonly texto: string;
  readonly resumo: string;
  readonly ato: string;
  readonly publicadaEm: string;
  readonly vigente: boolean;
}

export interface AceitePendente {
  readonly tipo: { readonly codigo: 'TERMO_DE_CONFIDENCIALIDADE'; readonly rotulo: string };
  readonly versao: VersaoDoTermoPendente;
  readonly perfis: readonly {
    readonly concessaoId: string;
    readonly perfilId: string;
    readonly nome: string;
  }[];
}

export interface AceiteRegistrado {
  readonly id: string;
  readonly aceitoEm: string;
  readonly versaoId: string;
  readonly numero: number;
  readonly resumo: string;
  readonly concessoesCobertas: readonly string[];
}
