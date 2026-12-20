import { describe, expect, it } from 'vitest';
import type { RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import { pendenciasDoCatalogo } from './conferencia-das-vagas';

describe('conferência do catálogo do preenchimento', () => {
  const regra = { codigo: 'AC', versao: '1' } as RegraCatalogoDto;
  const opcoes = { conjunto: [], ocupacao: [regra], quadro: [regra], momento: [] };

  it('aguarda o carregamento', () => {
    expect(pendenciasDoCatalogo(opcoes, 'carregando')).toEqual([
      'Aguarde o carregamento das regras do preenchimento das vagas.',
    ]);
  });

  it('pede nova tentativa quando a leitura falha', () => {
    expect(pendenciasDoCatalogo(opcoes, 'falhou')).toEqual([
      'Não foi possível carregar as regras do preenchimento das vagas. Tente de novo.',
    ]);
  });

  it.each(['ocupacao', 'quadro'] as const)('impede avançar sem regra de %s', (campo) => {
    expect(pendenciasDoCatalogo({ ...opcoes, [campo]: [] }, 'pronta')).toEqual([
      'Nenhuma regra do catálogo serve às modalidades das ofertas; ajuste a distribuição.',
    ]);
  });

  it('aceita regras compatíveis', () => {
    expect(pendenciasDoCatalogo(opcoes, 'pronta')).toEqual([]);
  });
});
