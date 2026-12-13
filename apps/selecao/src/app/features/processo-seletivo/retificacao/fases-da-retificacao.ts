import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

export function fasesDaRetificacao(
  base: DocumentoDaConfiguracao | null | undefined,
  editado: DocumentoDaConfiguracao | null | undefined,
) {
  const atuais = editado?.cronograma?.fases ?? [];
  const chaves = new Set(atuais.map((fase) => fase.chave));
  return [...atuais, ...(base?.cronograma?.fases ?? []).filter((fase) => !chaves.has(fase.chave))];
}

export function faseNovaNaRetificacao(base: DocumentoDaConfiguracao, chave: string): boolean {
  return !!chave && !fasesDaRetificacao(base, null).some((fase) => fase.chave === chave);
}
