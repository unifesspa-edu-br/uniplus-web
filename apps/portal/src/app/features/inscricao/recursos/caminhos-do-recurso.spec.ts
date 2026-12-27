import { describe, expect, it } from 'vitest';
import { caminhoDaVersao, caminhoDoRecurso, caminhoDosRecursos } from './caminhos-do-recurso';

describe('caminhos do recurso', () => {
  it('usa somente os identificadores e a versão nos caminhos', () => {
    const identificacao = { processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' };
    expect(caminhoDosRecursos('processo')).toEqual(['/inscricao', 'processo', 'recursos']);
    expect(caminhoDoRecurso(identificacao)).toEqual([
      '/inscricao',
      'processo',
      'recursos',
      'prazo',
    ]);
    expect(caminhoDaVersao(identificacao, 2)).toEqual([
      '/inscricao',
      'processo',
      'recursos',
      'prazo',
      'versoes',
      2,
    ]);
  });
});
