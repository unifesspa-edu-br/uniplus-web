interface ComPessoa {
  readonly pessoa: { readonly id: string; readonly rotulo: string } | null;
}

const SEM_PESSOA = 'Documentos do cadastro';

/** Os documentos sem pessoa primeiro, depois os de cada pessoa na ordem em que ela aparece. */
export function porPessoa<T extends ComPessoa>(documentos: readonly T[]) {
  const pessoas = new Map<string, { id: string; rotulo: string; documentos: T[] }>([
    ['', { id: '', rotulo: SEM_PESSOA, documentos: [] }],
  ]);
  for (const documento of documentos) {
    const { id, rotulo } = documento.pessoa ?? { id: '', rotulo: SEM_PESSOA };
    const grupo = pessoas.get(id) ?? { id, rotulo, documentos: [] };
    grupo.documentos.push(documento);
    pessoas.set(id, grupo);
  }
  return [...pessoas.values()].filter((grupo) => grupo.documentos.length > 0);
}
