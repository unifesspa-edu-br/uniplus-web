import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { modalidadesDoDocumento, regrasDeDistribuicaoDoDocumento } from './conjunto-do-documento';

describe('conjunto do documento', () => {
  it('reúne modalidades na ordem em que aparecem', () => {
    const documento = {
      formato: 'uniplus.selecao.configuracao',
      versaoFormato: 1,
      distribuicaoVagas: [
        { ofertaCursoCodigo: 'A', modalidades: [{ codigo: 'X' }, { codigo: 'Y' }] },
        { ofertaCursoCodigo: 'B', modalidades: [{ codigo: 'Y' }, { codigo: 'Z' }] },
      ],
    } as DocumentoDaConfiguracao;
    expect(modalidadesDoDocumento(documento)).toEqual(['X', 'Y', 'Z']);
    expect(modalidadesDoDocumento({} as DocumentoDaConfiguracao)).toEqual([]);
  });

  it('distingue versões e ignora referências incompletas', () => {
    const documento = {
      formato: 'uniplus.selecao.configuracao',
      versaoFormato: 1,
      distribuicaoVagas: [
        { ofertaCursoCodigo: 'A', regraDistribuicao: { codigo: 'R', versao: '1' } },
        { ofertaCursoCodigo: 'B', regraDistribuicao: { codigo: 'R', versao: '1' } },
        { ofertaCursoCodigo: 'C', regraDistribuicao: { codigo: 'R', versao: '2' } },
        { ofertaCursoCodigo: 'D', regraDistribuicao: { codigo: 'R' } },
      ],
    } as DocumentoDaConfiguracao;
    expect(regrasDeDistribuicaoDoDocumento(documento)).toEqual([
      { codigo: 'R', versao: '1' },
      { codigo: 'R', versao: '2' },
    ]);
  });
});
