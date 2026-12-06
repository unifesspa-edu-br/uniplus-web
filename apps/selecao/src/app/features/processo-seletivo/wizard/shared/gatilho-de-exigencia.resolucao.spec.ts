import { describe, expect, it } from 'vitest';

import { dadosDoGatilhoNaFase } from './gatilho-de-exigencia';
import { exigencia } from './gatilho-de-exigencia.testing';
import { ALGUM_SEM_RENDA, na, PERFIL, producao } from './producao-dos-dados.testing';

describe('a resolução dos dados citados na exigência do cronograma', () => {
  it('sinaliza como não citável o dado calculado cuja regra o processo não declara', () => {
    const documento = exigencia({
      condicoes: [{ clausula: 1, dado: 'PERFIL', operador: 'IGUAL', valor: 'true' }],
    });
    const dados = dadosDoGatilhoNaFase([PERFIL], na('INSCRICAO'), {
      producao: producao(),
      dominiosDinamicos: new Map(),
      citados: documento.condicoes.map((condicao) => condicao.dado),
    });

    expect(dados.map((dado) => dado.nome)).toEqual(['PERFIL (não citável nesta exigência)']);
  });

  it('sinaliza como não citável o resumo cujo dado de membro nenhum formulário coleta', () => {
    const documento = exigencia({
      condicoes: [{ clausula: 1, dado: 'ALGUM_SEM_RENDA', operador: 'IGUAL', valor: 'true' }],
    });
    const dados = dadosDoGatilhoNaFase([ALGUM_SEM_RENDA], na('INSCRICAO'), {
      producao: producao(),
      dominiosDinamicos: new Map(),
      citados: documento.condicoes.map((condicao) => condicao.dado),
    });

    expect(dados.map((dado) => dado.nome)).toEqual([
      'ALGUM_SEM_RENDA (não citável nesta exigência)',
    ]);
  });
});
