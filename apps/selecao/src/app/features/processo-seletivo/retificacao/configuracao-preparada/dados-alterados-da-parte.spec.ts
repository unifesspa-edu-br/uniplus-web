import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { partesComOutrosDados, type EtapaDoArquivo } from './dados-alterados-da-parte';

const MODALIDADES = ['A', 'B', 'C'];
const nomes = new Map([
  ['A', 'Ampla'],
  ['B', 'Escola pública'],
]);
const UNIDADES = new Map([
  ['UA', 'Unidade A'],
  ['UB', 'Unidade B'],
]);
const com = (etapa: object) =>
  ({
    distribuicaoVagas: [{ modalidades: MODALIDADES.map((codigo) => ({ codigo })) }],
    etapas: [{ chave: 'e', nome: 'Nota', ...etapa }],
  }) as unknown as DocumentoDaConfiguracao;
const detalhes = (antes: object, depois: object) =>
  partesComOutrosDados<EtapaDoArquivo>(com(antes), com(depois), {
    lista: 'etapas',
    partes: (documento) => documento.etapas ?? [],
    nome: ({ nome }) => nome ?? '',
    modalidades: nomes,
    unidade: (codigo) => UNIDADES.get(codigo) ?? codigo,
  }).flatMap((parte) => parte.detalhes);
const publico = (valor: unknown, codigoDoDado = 'MODALIDADE', operador = 'ALGUM_DE') => ({
  condicaoDoPublico: [[{ codigoDoDado, operador, valor }]],
});

describe('partesComOutrosDados', () => {
  it.each([
    ['troca', 'UA', 'UB', 'antes, Unidade A; agora, Unidade B'],
    ['passa a declarar', undefined, 'UB', 'antes, a unidade da fase; agora, Unidade B'],
    ['deixa de declarar', 'UA', undefined, 'antes, Unidade A; agora, a unidade da fase'],
  ])('diz a unidade das bancas pelo nome quando a etapa %s', (_caso, antes, depois, frase) => {
    expect(detalhes({ unidadeDasBancasCodigo: antes }, { unidadeDasBancasCodigo: depois })).toEqual(
      [{ texto: `Unidade que cuida das bancas: ${frase}` }],
    );
  });

  it('não conta como mudança o nome e a sigla da unidade que o arquivo traz', () => {
    const lida = { unidadeDasBancasCodigo: 'UA', unidadeDasBancasNome: 'Unidade A' };

    expect(detalhes(lida, { ...lida, unidadeDasBancasNome: 'Outro nome' })).toEqual([]);
  });

  it('mostra peso e nota mínima com antes e agora, e os outros dados pelo nome', () => {
    const antes = { peso: 1, notaMinima: 400, carater: 'ELIMINATORIO' };
    const depois = { peso: 2.5, carater: 'CLASSIFICATORIO', notaMaxima: 1000, campoNovo: 'x' };

    expect(detalhes(antes, depois)).toEqual([
      { texto: 'Peso: antes, 1; agora, 2,5' },
      { texto: 'Nota mínima: antes, 400; agora, sem valor' },
      { texto: 'Outros dados que mudam: caráter, nota máxima, outros dados' },
    ]);
  });

  it('diz que a etapa passa a atender todas as modalidades, uma a uma', () => {
    expect(detalhes({}, publico(MODALIDADES))).toEqual([
      {
        texto:
          'Público: antes, todas as pessoas candidatas; agora, as 3 modalidades do processo, uma a uma',
      },
    ]);
  });

  it('lista as modalidades quando o público é só uma parte delas', () => {
    expect(detalhes(publico(['A']), publico(['A', 'B']))).toEqual([
      { texto: 'Público: antes, somente A — Ampla; agora, somente 2 modalidades' },
      { texto: 'Modalidades do público agora: 2', itens: ['A — Ampla', 'B — Escola pública'] },
    ]);
  });

  it.each([
    ['outro dado', publico(['X'], 'COR_RACA'), publico(['Y'], 'COR_RACA')],
    [
      'outro operador',
      publico(['A'], 'MODALIDADE', 'NENHUM_DE'),
      publico(['B'], 'MODALIDADE', 'NENHUM_DE'),
    ],
  ])('diz que as condições mudam quando elas citam %s', (_, antes, depois) => {
    expect(detalhes(antes, depois)).toEqual([{ texto: 'Público: as condições mudam' }]);
  });

  it('não repete fase, datas e bancas nem conta o que só a API devolve ou deixa vazio', () => {
    const depois = {
      faseChave: 'outra',
      inicio: '2027-01-10T12:00:00Z',
      fim: '2027-01-11T12:00:00Z',
      bancas: [{ chave: 'b' }],
      tipoEtapaNome: 'Nome devolvido pela API',
      itensDeAvaliacao: [],
    };

    expect(detalhes({}, depois)).toEqual([]);
  });

  it('separa o recurso novo dos dados do recurso que a lista das bancas já mostra', () => {
    const recurso = { regraCodigo: 'R', prazoValor: 2 };

    expect(
      detalhes({ recursos: [recurso] }, { recursos: [{ ...recurso, prazoValor: 5 }] }),
    ).toEqual([]);
    expect(detalhes({}, { recursos: [recurso] })).toEqual([{ texto: 'Dados que mudam: recursos' }]);
  });
});
