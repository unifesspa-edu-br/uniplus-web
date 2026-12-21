import { distribuirCausas, motivoDaRecusa, type ProblemDetails } from '@uniplus/shared-core/http';

import { resumoDaGravacaoRecusada, type LugarDoCampo } from './texto-da-recusa-no-resumo';

export function recusaNosCampos(
  problema: ProblemDetails,
  campoDaRecusa: (campo: string) => string | null,
  lugarDoCampo: LugarDoCampo,
  titulo: string,
): { campos: Map<string, string[]>; erro: string | null; mensagens: string[] } {
  const causas = problema.status >= 500 ? [] : (problema.errors ?? []);
  const { porCampo, gerais } = distribuirCausas(causas, campoDaRecusa);
  const campos = new Map([...porCampo].map(([campo, itens]) => [campo, mensagensUnicas(itens)]));
  const anteriores = [...new Set(gerais.map((item) => item.message))];
  if (!causas.length) anteriores.push(titulo);
  const raiz = { doCodigo: null, motivo: () => motivoDaRecusa(problema) };
  const mensagens = resumoDaGravacaoRecusada({ ...problema, errors: causas }, raiz, lugarDoCampo);
  return { campos, erro: anteriores.join(' ') || null, mensagens };
}

function mensagensUnicas(causas: readonly { message: string }[]): string[] {
  return [...new Set(causas.map((causa) => causa.message))];
}
