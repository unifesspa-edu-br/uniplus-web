import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

function conteudo(nome: string): string {
  return readFileSync(new URL(nome, import.meta.url), 'utf8');
}

it('compartilha a preparação das recusas entre os três destinos', () => {
  const arquivos = [
    'recusas-das-bancas-no-documento.ts',
    'recusas-dos-itens-de-conferencia.ts',
    'recusas-da-autoridade.ts',
  ];
  for (const arquivo of arquivos) {
    expect(conteudo(arquivo)).toContain('prepararRecusaDaPublicacao');
  }
});
