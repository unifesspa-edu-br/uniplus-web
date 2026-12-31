import { derivadosDoFormulario } from './derivados-da-inscricao';
import { comFormulario, FORMULARIO_DE_INSCRICAO_MOCK } from './inscricao-do-candidato.testing';

describe('derivadosDoFormulario', () => {
  const base = FORMULARIO_DE_INSCRICAO_MOCK.formulario.pressupostos;
  const formularioComIdade = comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
    pressupostos: {
      ...base,
      dados: [
        ...base.dados,
        { ...base.dados[0], dadoCodigo: 'IDADE_NA_DATA_DO_ENVIO', rotulo: 'Idade no envio' },
      ],
    },
  });

  it('recalcula a idade ao mudar o nascimento e o dia, sem mudar a referência fixa', () => {
    const idade = (nascimento: string, dia: string) =>
      derivadosDoFormulario(formularioComIdade, { DATA_NASCIMENTO: nascimento }, dia).map(
        (d) => d.valor,
      );
    expect(idade('1966-12-11', '2026-12-10')).toEqual([59, 59]);
    expect(idade('1966-12-10', '2026-12-10')).toEqual([60, 60]);
    expect(idade('1966-12-11', '2026-12-11')).toEqual([59, 60]);
  });

  it('usa o dia do envio na correção, e sem o dia gravado fica sem idade', () => {
    // o dia gravado é 2026-12-10, antes do aniversário de 11/12: a idade é a do dia gravado,
    // e não se move com o dia de hoje — o que a tela confere no teste da correção
    const comDia = derivadosDoFormulario(
      formularioComIdade,
      { DATA_NASCIMENTO: '1966-12-11' },
      '2026-12-10',
    );
    expect(comDia.find((d) => d.dadoCodigo === 'IDADE_NA_DATA_DO_ENVIO')?.valor).toBe(59);
    // enviada sem o dia gravado fica sem idade, como a API; a faixa etária continua
    const semDia = derivadosDoFormulario(
      formularioComIdade,
      { DATA_NASCIMENTO: '1966-12-11' },
      null,
    );
    expect(semDia.find((d) => d.dadoCodigo === 'IDADE_NA_DATA_DO_ENVIO')).toBeUndefined();
    expect(semDia.find((d) => d.dadoCodigo === 'FAIXA_ETARIA')?.valor).toBe(59);
  });

  it('só calcula a idade no envio quando ela é citada', () => {
    expect(
      derivadosDoFormulario(formularioComIdade, { DATA_NASCIMENTO: '1966-12-11' }, '2026-12-11'),
    ).toHaveLength(2);
    expect(
      derivadosDoFormulario(
        FORMULARIO_DE_INSCRICAO_MOCK,
        { DATA_NASCIMENTO: '1966-12-11' },
        '2026-12-11',
      ),
    ).toHaveLength(1);
  });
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
        dadoCodigo: 'FAIXA_ETARIA',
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
