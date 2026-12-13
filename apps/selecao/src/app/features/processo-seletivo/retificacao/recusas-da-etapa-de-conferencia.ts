import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { enderecoNaTela } from '../wizard/documento/ponteiro/endereco-na-tela';
import { segmentosDoPonteiro } from '../wizard/documento/ponteiro/segmentos-do-ponteiro';

export function recusaDaEtapaDeConferencia(recusa: RecusaDoProblema): boolean {
  return [
    'etapa_processo.conferencia_com_datas',
    'etapa_processo.conferencia_com_decisao',
  ].includes(recusa.codigo);
}

export function recusasDaEtapaDeConferencia(
  recusas: readonly RecusaDoProblema[],
  documento: unknown,
  chave: string,
): readonly RecusaDoProblema[] {
  return recusas.filter(
    (recusa) =>
      recusaDaEtapaDeConferencia(recusa) && chaveDaEtapa(documento, recusa.campo) === chave,
  );
}

function chaveDaEtapa(documento: unknown, campo: string): string | null {
  const leitura = segmentosDoPonteiro(campo);
  if (!leitura.lido || leitura.segmentos[0] !== 'etapas' || !leitura.segmentos[1]) return null;
  const endereco = enderecoNaTela(documento, `/etapas/${leitura.segmentos[1]}`);
  if (!endereco.resolvido) return null;
  const etapa = endereco.endereco.caminho[1];
  return typeof etapa === 'object' ? etapa.chave : null;
}

export function recusasDaEtapaRetirada(
  recusas: readonly RecusaDoProblema[],
  enviado: unknown,
  atual: { readonly etapas?: readonly { readonly chave: string }[] } | null,
): readonly RecusaDoProblema[] {
  const chaves = new Set((atual?.etapas ?? []).map((etapa) => etapa.chave));
  return recusas.filter((recusa) => {
    const chave = chaveDaEtapa(enviado, recusa.campo);
    return recusaDaEtapaDeConferencia(recusa) && !!chave && !chaves.has(chave);
  });
}
