import { describe, expect, it } from 'vitest';

import { nomeDoArquivoDeEnvio } from './nome-do-arquivo-de-envio';

const PARTE = { edicao: '2025', numero: 2, totalDePartes: 3 };

describe('nomeDoArquivoDeEnvio', () => {
  it('leva o identificador do processo, a edição, o número da parte e o total de partes', () => {
    expect(nomeDoArquivoDeEnvio('medicina-2027', PARTE)).toBe(
      'medicina-2027-envio-2025-parte-2-de-3.txt',
    );
  });

  it('sem identificador do processo, usa o nome genérico', () => {
    expect(nomeDoArquivoDeEnvio(null, PARTE)).toBe('notas-do-enem-envio-2025-parte-2-de-3.txt');
  });
});
