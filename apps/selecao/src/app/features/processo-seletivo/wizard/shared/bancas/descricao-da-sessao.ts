/** A sessão como o documento da retificação e a banca declarada a trazem. */
interface FormaDaSessaoDeclarada {
  readonly forma?: string | null;
  readonly local?: string | null;
  readonly enderecoInstitucional?: string | null;
}

/** A sessão da banca em uma frase, com o local ou o endereço; `undefined` quando não declarada. */
export function descricaoDaSessao(
  sessao: FormaDaSessaoDeclarada | null | undefined,
): string | undefined {
  if (!sessao) return undefined;
  if (sessao.forma === 'PRESENCIAL')
    return `sessão presencial, local: ${sessao.local || 'não informado'}`;
  return `videoconferência, endereço institucional: ${sessao.enderecoInstitucional || 'não informado'}`;
}
