import { describe, expect, it } from 'vitest';
import { documentoDaVersao } from '../retificacao.testing';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoRegraDeComprovacao,
} from '@uniplus/shared-data/selecao';
import { chavesDoPonteiro, recusasPorExigencia } from './recusas-por-exigencia';

const documento: DocumentoDaConfiguracao = {
  ...documentoDaVersao('Processo fictício', 1),
  documentosExigidos: {
    exigencias: [
      { chave: 'primeiro', obrigatorio: true },
      { chave: 'segundo', obrigatorio: true },
    ],
    regrasDeComprovacao: [
      {
        forma: 'QUANTIDADE_MINIMA_DE_ITENS',
        itens: [
          { forma: 'DOCUMENTO', exigenciaChave: 'primeiro' },
          { forma: 'DOCUMENTO', exigenciaChave: 'segundo' },
        ],
      } as DocumentoDaConfiguracaoRegraDeComprovacao,
    ],
  },
};

describe('recusas por exigência', () => {
  it('resolve campo, regra aninhada e lista sobre o documento recebido', () => {
    expect(chavesDoPonteiro('/documentosExigidos/exigencias/1/obrigatorio', documento)).toEqual([
      'segundo',
    ]);
    expect(
      chavesDoPonteiro('/documentosExigidos/regrasDeComprovacao/0/itens/1', documento),
    ).toEqual(['segundo']);
    expect(chavesDoPonteiro('/documentosExigidos/regrasDeComprovacao/0', documento)).toEqual([
      'primeiro',
      'segundo',
    ]);
    expect(chavesDoPonteiro('/documentosExigidos/exigencias', documento)).toEqual([]);
  });
  it('mostra a mensagem da API', () => {
    const [item] = recusasPorExigencia(
      [
        {
          campo: '/documentosExigidos/exigencias/0',
          codigo: 'outro',
          mensagem: 'texto livre',
          pagina: null,
          ordem: 0,
          identificadores: [],
        },
      ],
      documento,
      'Confira',
    );
    expect(item.recusa.mensagem).toBe('texto livre');
  });
  it('aceita somente página https', () => {
    const recusa = {
      campo: '/documentosExigidos/exigencias/0',
      codigo: 'outro',
      mensagem: 'texto livre',
      pagina: 'http://exemplo.test/erro',
      ordem: 0,
      identificadores: [],
    };
    expect(recusasPorExigencia([recusa], documento, 'Confira')[0].recusa.pagina).toBeNull();
    expect(
      recusasPorExigencia(
        [{ ...recusa, pagina: 'https://exemplo.test/erro' }],
        documento,
        'Confira',
      )[0].recusa.pagina,
    ).toBe('https://exemplo.test/erro');
  });
});
