// Tipos provisórios até a API publicar o contrato; então serão aliases de components['schemas'].
export type ResultadoDoParecer = 'DEFERIDA' | 'INDEFERIDA';

export interface PedidoDeParecer {
  readonly resultado: ResultadoDoParecer;
  readonly motivoId: string;
  readonly inscricaoIds: readonly string[];
  readonly textoComplementar?: string;
}

export interface ReciboDoParecer {
  readonly quantidadeDeDecisoes: number;
  readonly decididoEm: string;
}

export interface LocalDaDecisao {
  readonly processoId: string;
  readonly faseId: string;
  readonly bancaId: string;
}
