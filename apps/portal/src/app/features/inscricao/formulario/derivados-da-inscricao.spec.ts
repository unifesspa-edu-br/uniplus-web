import { derivadosDoFormulario } from './derivados-da-inscricao';
import { comFormulario, FORMULARIO_DE_INSCRICAO_MOCK } from './inscricao-do-candidato.testing';

describe('derivadosDoFormulario', () => {
  it('usa a data da faixa etária entre as referências dos dados', () => {
    const pressupostos = FORMULARIO_DE_INSCRICAO_MOCK.formulario.pressupostos;
    const formulario = comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
      pressupostos: {
        ...pressupostos,
        datasDeReferenciaDosDados: [
          { dado: 'OUTRO', data: '2020-01-01' },
          { dado: 'FAIXA_ETARIA', data: '2026-12-10' },
        ],
      },
    });

    expect(derivadosDoFormulario(formulario, { DATA_NASCIMENTO: '2008-12-11' })).toEqual([
      {
        fatoCodigo: 'FAIXA_ETARIA',
        valor: 17,
        exibicao: '17 anos',
        rotulo: 'Idade na data de referência',
      },
    ]);
  });

  it('não calcula a faixa etária sem a referência correspondente', () => {
    const pressupostos = FORMULARIO_DE_INSCRICAO_MOCK.formulario.pressupostos;
    const formulario = comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
      pressupostos: {
        ...pressupostos,
        datasDeReferenciaDosDados: [{ dado: 'OUTRO', data: '2026-12-10' }],
      },
    });

    expect(derivadosDoFormulario(formulario, { DATA_NASCIMENTO: '2008-12-11' })).toEqual([]);
  });
});
