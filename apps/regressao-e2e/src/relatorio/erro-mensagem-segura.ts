import type { TestInfo } from '@playwright/test';
import { higienizarTextoRelatorio } from './mascarar-pii';

export const ANOTACAO_MOTIVO_SEGURO = 'regressao-motivo-seguro';

export class ErroMensagemSegura extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroMensagemSegura';
  }
}

export async function executarComMotivoSeguro(
  testInfo: TestInfo,
  executar: () => Promise<void>,
): Promise<void> {
  try {
    await executar();
  } catch (erro) {
    if (erro instanceof ErroMensagemSegura) {
      const description = higienizarTextoRelatorio(erro.message);
      testInfo.annotations.push({ type: ANOTACAO_MOTIVO_SEGURO, description });
    }
    throw erro;
  }
}
