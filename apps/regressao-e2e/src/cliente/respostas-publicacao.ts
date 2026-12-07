import { higienizarTextoRelatorio } from '../relatorio/mascarar-pii';
import type { APIResponse } from '@playwright/test';

interface Diagnostico {
  code?: unknown;
  field?: unknown;
}
interface CorpoResposta {
  code?: unknown;
  diagnosticos?: Diagnostico[];
  errors?: Diagnostico[];
}

export function identificadorSeguro(valor: unknown): string {
  return typeof valor === 'string' && /^[a-zA-Z0-9._:[\]-]+$/.test(valor)
    ? higienizarTextoRelatorio(valor)
    : '(omitido)';
}

function descreverFalha(
  status: number,
  operacao: string,
  corpo: CorpoResposta,
  diagnosticos: Diagnostico[],
): string {
  const detalhes = diagnosticos.map(
    (item) => `código ${identificadorSeguro(item.code)}, campo ${identificadorSeguro(item.field)}`,
  );
  if (corpo.code !== undefined) detalhes.unshift(`código ${identificadorSeguro(corpo.code)}`);
  return `${operacao}: HTTP ${status}. ${detalhes.join('; ')}`;
}

export async function conferirResposta(
  resposta: APIResponse,
  operacao: string,
): Promise<CorpoResposta & Record<string, unknown>> {
  const corpo = (await resposta.json().catch(() => ({}))) as CorpoResposta &
    Record<string, unknown>;
  const diagnosticos = [...(corpo.diagnosticos ?? []), ...(corpo.errors ?? [])];
  if (!resposta.ok() || diagnosticos.length) {
    throw new Error(
      higienizarTextoRelatorio(descreverFalha(resposta.status(), operacao, corpo, diagnosticos)),
    );
  }
  return corpo;
}
