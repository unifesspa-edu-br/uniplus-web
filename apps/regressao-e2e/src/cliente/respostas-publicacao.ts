import type { APIResponse } from '@playwright/test';

interface Diagnostico {
  code?: string;
  field?: string | null;
  message?: string;
}
interface CorpoResposta {
  code?: string;
  message?: string;
  detail?: string;
  diagnosticos?: Diagnostico[];
  errors?: Diagnostico[];
}

function descreverFalha(
  status: number,
  operacao: string,
  corpo: CorpoResposta,
  diagnosticos: Diagnostico[],
): string {
  const detalhes = diagnosticos.map((item) =>
    [item.code, item.field, item.message].filter(Boolean).join(' | '),
  );
  return `${operacao}: HTTP ${status}. ${[corpo.code, corpo.message, corpo.detail, ...detalhes].filter(Boolean).join('; ')}`;
}

export async function conferirResposta(
  resposta: APIResponse,
  operacao: string,
): Promise<CorpoResposta & Record<string, unknown>> {
  const corpo = (await resposta.json().catch(() => ({}))) as CorpoResposta &
    Record<string, unknown>;
  const diagnosticos = [...(corpo.diagnosticos ?? []), ...(corpo.errors ?? [])];
  if (!resposta.ok() || diagnosticos.length) {
    throw new Error(descreverFalha(resposta.status(), operacao, corpo, diagnosticos));
  }
  return corpo;
}
