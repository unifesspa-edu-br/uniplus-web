import { execFileSync } from 'node:child_process';
import * as path from 'node:path';

const ROTEIRO_DO_RECURSO = process.env['E2E_ROTEIRO_DO_RECURSO'] ?? '';
const ROTEIRO_DO_PROCESSO = process.env['E2E_ROTEIRO_DO_PROCESSO'] ?? '';

export const HA_ROTEIRO_DO_RECURSO = ROTEIRO_DO_RECURSO !== '' && ROTEIRO_DO_PROCESSO !== '';

export interface PedidoDeProcesso {
  readonly identificador: string;
  readonly nome: string;
  readonly prazo: 'aberto' | 'encerrado';
  /** Quanto falta para o prazo aberto terminar, como "2 days" ou "90 seconds". */
  readonly fimDoPrazo?: string;
  /** Publica o resultado outra vez, com um segundo prazo que termina depois deste tempo. */
  readonly segundoPrazo?: string;
  readonly pessoas: string;
}

export interface ProcessoDeRecurso {
  readonly nome: string;
  readonly processoId: string;
  readonly prazoId: string;
}

function valorDe(saida: string, chave: string): string {
  const achado = new RegExp(`${chave}=([0-9a-f-]{36})`).exec(saida);
  if (!achado) throw new Error(`O roteiro do recurso não devolveu ${chave}.`);
  return achado[1];
}

function variaveisDe(pedido: PedidoDeProcesso): NodeJS.ProcessEnv {
  return {
    ...process.env,
    API_DIR: path.dirname(path.dirname(ROTEIRO_DO_PROCESSO)),
    PRAZO: pedido.prazo,
    FIM_DO_PRAZO: pedido.fimDoPrazo ?? '2 days',
    SEGUNDO_PRAZO: pedido.segundoPrazo ?? '',
    IDENTIFICADOR_PROCESSO: pedido.identificador,
    NOME_PROCESSO: pedido.nome,
    PESSOAS: pedido.pessoas,
  };
}

/** Publica, na pilha descartável, um processo em que as pessoas pedidas podem recorrer. */
export function criarProcessoDeRecurso(pedido: PedidoDeProcesso): ProcessoDeRecurso {
  const saida = execFileSync('bash', [ROTEIRO_DO_RECURSO], {
    env: variaveisDe(pedido),
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  return {
    nome: pedido.nome,
    processoId: valorDe(saida, 'PROCESSO_ID'),
    prazoId: valorDe(saida, 'PRAZO_ID'),
  };
}
