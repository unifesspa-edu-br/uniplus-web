import { agregar } from './avaliacao-de-derivados';
import { interpretarFormulario } from './interpretador';
import { avaliar as avaliarInternamente } from './avaliador';
import { lerRegras } from './leitura';
import type { SimulacaoDoFormulario } from './regras-do-formulario';

const SEMPRE = { obrigatoriedade: { tipo: 'SEMPRE' } };
const regras = {
  paginas: [
    {
      codigo: 'DADOS',
      grupos: [
        {
          codigo: 'FAMILIA',
          ocorrencias: { minimo: 0, incluiCandidato: false },
          regras: SEMPRE,
          subitens: [
            { dadoCodigo: 'PARENTESCO_MEMBRO_FAMILIA', regras: SEMPRE },
            { dadoCodigo: 'DATA_NASCIMENTO_MEMBRO_FAMILIA', regras: SEMPRE },
            {
              dadoCodigo: 'RENDA',
              regras: {
                ...SEMPRE,
                exibicao: [
                  [{ dado: 'MAIOR_IDADE_MEMBRO_FAMILIA', operador: 'IGUAL', valor: true }],
                ],
              },
            },
          ],
        },
      ],
    },
  ],
};
const data = [
  { dado: 'IDADE_MEMBRO_FAMILIA', data: '2027-03-10' },
  { dado: 'MAIOR_IDADE_MEMBRO_FAMILIA', data: '2027-03-10' },
];

function avaliar(respostas: Record<string, string>, extra: SimulacaoDoFormulario = {}) {
  const simulacao = {
    datasDeReferenciaDosDados: data,
    ...extra,
    grupos: { FAMILIA: [{ id: 'f1', respostas }] },
  };
  const resultado = interpretarFormulario(regras, simulacao);
  if (!resultado.valida) throw new Error(resultado.erro.mensagem);
  return resultado.avaliacao.grupos[0].ocorrencias.lista[0].campos[2].regras.visivel;
}

describe('idade da família na avaliação da ocorrência', () => {
  it.each([
    ['2009-03-10', 'VERDADEIRO'],
    ['2009-03-11', 'FALSO'],
    ['2009-03-09', 'VERDADEIRO'],
  ])('avalia nascimento em %s', (nascimento, visivel) => {
    expect(avaliar({ DATA_NASCIMENTO_MEMBRO_FAMILIA: nascimento })).toBe(visivel);
  });

  /** A referência é 10/03/2027; o envio, depois dela, é 01/04/2027. */
  it.each([
    ['no dia da referência', '2027-03-10'],
    ['no dia seguinte à referência', '2027-03-11'],
    ['no dia do envio', '2027-04-01'],
    ['depois do dia do envio', '2027-04-02'],
    ['em 29 de fevereiro posterior à referência', '2028-02-29'],
  ])('trata como menor quem nasceu %s', (_quando, nascimento) => {
    expect(avaliar({ DATA_NASCIMENTO_MEMBRO_FAMILIA: nascimento })).toBe('FALSO');
  });

  it('aguarda a data de nascimento', () => {
    expect(avaliar({})).toBe('INDETERMINADO');
  });

  it('aguarda quando o dado não tem data de referência', () => {
    expect(
      avaliar({ DATA_NASCIMENTO_MEMBRO_FAMILIA: '2009-03-10' }, { datasDeReferenciaDosDados: [] }),
    ).toBe('INDETERMINADO');
  });

  it('usa a data da pessoa candidata na própria ocorrência', () => {
    expect(
      avaliar(
        { PARENTESCO_MEMBRO_FAMILIA: 'PROPRIO_CANDIDATO' },
        { pressupostos: { DATA_NASCIMENTO: '2009-03-10' } },
      ),
    ).toBe('VERDADEIRO');
  });

  it('trata a própria pessoa nascida depois da referência como o servidor, que a conta menor', () => {
    expect(
      avaliar(
        { PARENTESCO_MEMBRO_FAMILIA: 'PROPRIO_CANDIDATO' },
        { pressupostos: { DATA_NASCIMENTO: '2027-03-11' } },
      ),
    ).toBe('FALSO');
  });

  it('recalcula e muda a visibilidade quando a resposta muda', () => {
    expect(avaliar({ DATA_NASCIMENTO_MEMBRO_FAMILIA: '2009-03-11' })).toBe('FALSO');
    expect(avaliar({ DATA_NASCIMENTO_MEMBRO_FAMILIA: '2009-03-10' })).toBe('VERDADEIRO');
  });

  it('ignora o relógio do computador', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2040-01-01T12:00:00Z'));
      expect(avaliar({ DATA_NASCIMENTO_MEMBRO_FAMILIA: '2009-03-11' })).toBe('FALSO');
    } finally {
      vi.useRealTimers();
    }
  });
});

function dadosCalculados(nascimento: string, datas = data, ultimo = false) {
  const grupo = regras.paginas[0].grupos[0];
  const subitens = ultimo ? grupo.subitens.slice(0, 2) : grupo.subitens;
  const leitura = lerRegras({ paginas: [{ codigo: 'DADOS', grupos: [{ ...grupo, subitens }] }] });
  if (!leitura.valida) throw new Error(leitura.erro.mensagem);
  const resposta = new Map([
    ['PARENTESCO_MEMBRO_FAMILIA', 'MAE'],
    ['DATA_NASCIMENTO_MEMBRO_FAMILIA', nascimento],
  ]);
  const avaliacao = avaliarInternamente(leitura.definicao, {
    respostas: new Map(),
    grupos: new Map([['FAMILIA', [{ id: 'f1', respostas: resposta }]]]),
    paginasConcluidas: new Set(),
    dadosConhecidos: new Map(),
    diaDoEnvio: null,
    dataDaIdadeDaFamilia: datas.find((d) => d.dado === 'IDADE_MEMBRO_FAMILIA')?.data,
    dataDaMaioridadeDaFamilia: datas.find((d) => d.dado === 'MAIOR_IDADE_MEMBRO_FAMILIA')?.data,
  });
  const grupoAvaliado = avaliacao.grupos[0];
  if (ultimo) {
    const agregado = {
      codigo: 'ADULTO',
      grupoCodigo: 'FAMILIA',
      dadoDeMembro: 'MAIOR_IDADE_MEMBRO_FAMILIA',
      operacao: 'EXISTE' as const,
    };
    expect(agregar(grupoAvaliado, agregado).valor).toBe(true);
  }
  return grupoAvaliado.ocorrencias[0].dados;
}

describe('valores derivados por ocorrência', () => {
  it.each([
    ['2009-03-10', 18, true],
    ['2009-03-11', 17, false],
  ])('calcula idade e maioridade de %s', (nascimento, idade, maioridade) => {
    const dados = dadosCalculados(nascimento);
    expect(dados.get('IDADE_MEMBRO_FAMILIA')?.valor).toBe(idade);
    expect(dados.get('MAIOR_IDADE_MEMBRO_FAMILIA')?.valor).toBe(maioridade);
  });
});

describe('referências e ordem dos derivados', () => {
  it.each([
    [data.slice(0, 1), true, false],
    [data.slice(1), false, true],
    [data, true, true],
  ])('produz apenas os dados citados', (datas, temIdade, temMaioridade) => {
    const dados = dadosCalculados('2009-03-10', datas);
    expect(dados.has('IDADE_MEMBRO_FAMILIA')).toBe(temIdade);
    expect(dados.has('MAIOR_IDADE_MEMBRO_FAMILIA')).toBe(temMaioridade);
  });

  it('produz maioridade quando nascimento é o último subitem', () => {
    const dados = dadosCalculados('2009-03-10', data, true);
    expect(dados.get('MAIOR_IDADE_MEMBRO_FAMILIA')?.valor).toBe(true);
  });
});
