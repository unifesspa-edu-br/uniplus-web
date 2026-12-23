// Tipos escritos à mão enquanto a API não publica a rota no contrato OpenAPI.

import type { RespostaDaConferencia } from './cadastro-aberto.contrato';

export interface MarcacaoDaConferenciaDto {
  readonly chave: string;
  /** Nula tira a marcação. */
  readonly resposta: RespostaDaConferencia | null;
}

export interface PedidoDeGravacaoDasMarcacoesDto {
  /** Ausente enquanto não há marcação parcial gravada. */
  readonly versaoDasMarcacoes?: string;
  /** Só as marcações alteradas; o item omitido fica como está. */
  readonly marcacoes: readonly MarcacaoDaConferenciaDto[];
}

export interface MarcacoesGravadasDto {
  readonly versaoDasMarcacoes: string;
  readonly gravadoEm: string;
  readonly itensSemMarcacao: readonly string[];
}
