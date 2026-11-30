import { apresentacaoDasRegras } from './apresentacao-das-regras';
import { casoDaSimulacao, lerArquivoDoFormulario } from './arquivo-do-formulario';
import { interpretarFormulario } from './interpretador/interpretador';
import type { SimulacaoDoFormulario } from './interpretador/regras-do-formulario';

const sempre = { obrigatoriedade: { tipo: 'SEMPRE' } };
const regras = {
  paginas: [
    {
      codigo: 'DADOS',
      grupos: [
        {
          codigo: 'FAMILIA',
          ocorrencias: { minimo: 0, incluiCandidato: false },
          regras: sempre,
          subitens: [
            { dadoCodigo: 'DATA_NASCIMENTO_MEMBRO_FAMILIA', regras: sempre },
            {
              dadoCodigo: 'RENDA',
              regras: {
                ...sempre,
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
const datas = [
  { dado: 'IDADE_MEMBRO_FAMILIA', data: '2027-03-10' },
  { dado: 'MAIOR_IDADE_MEMBRO_FAMILIA', data: '2027-03-10' },
];
const formulario = { regras, pressupostos: { dados: [], datasDeReferenciaDosDados: datas } };
const simulacao: SimulacaoDoFormulario = {
  grupos: { FAMILIA: [{ id: 'f1', respostas: { DATA_NASCIMENTO_MEMBRO_FAMILIA: '2009-03-10' } }] },
  datasDeReferenciaDosDados: formulario.pressupostos.datasDeReferenciaDosDados,
};

function avaliar(entrada: SimulacaoDoFormulario) {
  const resultado = interpretarFormulario(regras, entrada);
  if (!resultado.valida) throw new Error(resultado.erro.mensagem);
  return resultado.avaliacao;
}

it('preserva as datas e a visibilidade da renda ao exportar e importar o caso', () => {
  const antes = avaliar(simulacao);
  expect(antes.grupos[0].ocorrencias.lista[0].campos[1].regras.visivel).toBe('VERDADEIRO');
  const caso = casoDaSimulacao(formulario.regras, simulacao, antes);
  expect(caso['datasDeReferenciaDosDados']).toEqual(datas);
  const importado = lerArquivoDoFormulario(JSON.stringify(caso));
  if (!importado.valido || !importado.simulacao) throw new Error('Caso não importado');
  expect(importado.formulario.pressupostos.datasDeReferenciaDosDados).toEqual(datas);
  expect(importado.simulacao.datasDeReferenciaDosDados).toEqual(datas);
  const depois = avaliar({
    ...importado.simulacao,
    datasDeReferenciaDosDados: importado.formulario.pressupostos.datasDeReferenciaDosDados,
  });
  expect(depois.grupos[0].ocorrencias.lista[0].campos[1].regras.visivel).toBe('VERDADEIRO');
});

it('importa casos sem datas de referência', () => {
  const importado = lerArquivoDoFormulario(JSON.stringify({ regras, grupos: simulacao.grupos }));
  if (!importado.valido || !importado.simulacao) throw new Error('Caso não importado');
  expect(importado.formulario.pressupostos.datasDeReferenciaDosDados).toBeUndefined();
  expect(avaliar(importado.simulacao).grupos[0].ocorrencias.lista[0].campos[1].regras.visivel).toBe(
    'INDETERMINADO',
  );
});

it('recusa datas de referência em formato inválido', () => {
  const importado = lerArquivoDoFormulario(
    JSON.stringify({ regras, datasDeReferenciaDosDados: [{ dado: 'MAIOR_IDADE_MEMBRO_FAMILIA' }] }),
  );
  expect(importado.valido).toBe(false);
  if (importado.valido) throw new Error('Caso inválido importado');
  expect(importado.caminho).toBe('datasDeReferenciaDosDados[0].data');
});

describe.each(['caso', 'formulário apresentado'])('datas de referência no %s', (tipo) => {
  function importarDatas(valor: unknown, incluir = true) {
    const campo = incluir ? { datasDeReferenciaDosDados: valor } : {};
    const arquivo =
      tipo === 'caso'
        ? { regras, ...campo }
        : { ...apresentacaoDasRegras(regras, null), pressupostos: { dados: [], ...campo } };
    return lerArquivoDoFormulario(JSON.stringify(arquivo));
  }

  const prefixo = tipo === 'caso' ? '' : 'pressupostos.';

  it.each(['não é uma data', '2027-02-30', ' 2027-02-28', 123])(
    'recusa data inválida %s com o formato esperado',
    (data) => {
      const resultado = importarDatas([{ dado: 'IDADE', data }]);
      expect(resultado).toEqual({
        valido: false,
        caminho: `${prefixo}datasDeReferenciaDosDados[0].data`,
        mensagem: 'A data deve ser uma data real no formato AAAA-MM-DD.',
      });
    },
  );

  it.each([{ data: '2027-02-28' }, { dado: 123, data: '2027-02-28' }])(
    'recusa dado ausente ou que não seja texto',
    (item) => {
      expect(importarDatas([item])).toEqual({
        valido: false,
        caminho: `${prefixo}datasDeReferenciaDosDados[0].dado`,
        mensagem: 'O dado deve ser informado como texto.',
      });
    },
  );

  it('recusa uma lista com forma incorreta', () => {
    expect(importarDatas({ dado: 'IDADE', data: '2027-02-28' })).toEqual({
      valido: false,
      caminho: `${prefixo}datasDeReferenciaDosDados`,
      mensagem: 'As datas de referência devem ser uma lista de objetos.',
    });
    expect(importarDatas(['2027-02-28'])).toEqual({
      valido: false,
      caminho: `${prefixo}datasDeReferenciaDosDados[0]`,
      mensagem: 'Cada data de referência deve ser um objeto.',
    });
  });

  it('aceita uma data real', () => {
    expect(importarDatas([{ dado: 'IDADE', data: '2027-02-28' }]).valido).toBe(true);
  });

  it('aceita a ausência do campo', () => {
    expect(importarDatas(undefined, false).valido).toBe(true);
  });
});
