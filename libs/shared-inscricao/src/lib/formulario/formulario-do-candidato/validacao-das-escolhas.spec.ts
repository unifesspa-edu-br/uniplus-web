import { campoApresentado } from './formularios-de-exemplo.testing';
import { pendenciasDo } from './pendencias-do-passo';
import type { PassoDoFormulario } from './passos-do-formulario';
import { problemasDasEscolhas } from './validacao-das-escolhas';
import type { CampoAvaliado } from './interpretador/regras-do-formulario';

const avaliado: CampoAvaliado = {
  dadoCodigo: 'IDIOMAS',
  paginaCodigo: 'DADOS',
  estado: 'RESOLVIDO',
  regras: {
    visivel: 'VERDADEIRO',
    obrigatorio: 'FALSO',
    impedido: 'FALSO',
    restricoesVioladas: [],
  },
  opcoes: null,
};

const campo = campoApresentado('EDICOES_DO_ENEM', 'Edições', 'ESCOLHA_MULTIPLA', {
  valoresSelecionaveis: [
    { codigo: '2024', descricao: 'Edição 2024', ordem: 0 },
    { codigo: '2025', descricao: 'Edição 2025', ordem: 1 },
  ],
  quantidadeMinimaDeEscolhas: 1,
  quantidadeMaximaDeEscolhas: 1,
});

describe('validação das escolhas', () => {
  it('aceita rascunho vazio e exige o mínimo ao concluir', () => {
    expect(problemasDasEscolhas(campo, avaliado, [], false)).toEqual([]);
    expect(problemasDasEscolhas(campo, avaliado, [], true)).toHaveLength(1);
  });

  it('não bloqueia campo opcional vazio, mas cobra mínimo quando preenchido', () => {
    const passo = {
      campos: [{ campo: { ...campo, quantidadeMinimaDeEscolhas: 2 }, avaliado }],
      grupos: [],
      termos: [],
    } as unknown as PassoDoFormulario;
    const preenchimento = {
      aceitos: new Set<string>(),
      confirmacoes: new Map(),
      semCobranca: new Set<string>(),
      documentosQueFaltam: [],
      respostas: {},
      grupos: {},
    };
    expect(pendenciasDo(passo, preenchimento)).toEqual([]);
    expect(
      pendenciasDo(passo, { ...preenchimento, respostas: { EDICOES_DO_ENEM: ['2024'] } }),
    ).toHaveLength(1);
  });

  it('confere limite, repetição e opção fora da configuração', () => {
    expect(problemasDasEscolhas(campo, avaliado, ['2024'], true)).toEqual([]);
    expect(problemasDasEscolhas(campo, avaliado, ['2024', '2025'], false)).toHaveLength(1);
    expect(problemasDasEscolhas(campo, avaliado, ['2024', '2024'], false)).toHaveLength(2);
    expect(problemasDasEscolhas(campo, avaliado, ['2023'], false)).toHaveLength(1);
    expect(problemasDasEscolhas(campo, avaliado, '2024', true)).toHaveLength(1);
  });

  it('aplica os limites a outros campos de múltiplas escolhas', () => {
    const outro = { ...campo, dadoCodigo: 'IDIOMAS', quantidadeMinimaDeEscolhas: 2 };
    expect(problemasDasEscolhas(outro, avaliado, ['2024'], true)).toHaveLength(1);
    expect(problemasDasEscolhas(outro, avaliado, ['2024'], false)).toEqual([]);
  });

  it('aceita código livre sem catálogo e mantém as demais validações', () => {
    const livre = campoApresentado('IDIOMAS', 'Idiomas', 'ESCOLHA_MULTIPLA');
    expect(problemasDasEscolhas(livre, avaliado, ['LIVRE'], true)).toEqual([]);
    expect(problemasDasEscolhas(livre, avaliado, ['LIVRE', 'LIVRE'], true)).toHaveLength(1);
    expect(
      problemasDasEscolhas({ ...livre, quantidadeMaximaDeEscolhas: 1 }, avaliado, ['A', 'B'], true),
    ).toHaveLength(1);
    expect(
      problemasDasEscolhas({ ...livre, dadoCodigo: 'EDICOES_DO_ENEM' }, avaliado, ['2024'], true),
    ).toHaveLength(1);
  });

  it('valida opções das regras e respeita o filtro da configuração', () => {
    const livre = campoApresentado('IDIOMAS', 'Idiomas', 'ESCOLHA_MULTIPLA');
    const restrito = { ...avaliado, opcoes: { codigos: ['PERMITIDO'], definitivas: true } };
    expect(problemasDasEscolhas(livre, restrito, ['PERMITIDO'], true)).toEqual([]);
    expect(problemasDasEscolhas(livre, restrito, ['OUTRO'], true)).toHaveLength(1);
    expect(
      problemasDasEscolhas(
        { ...livre, quantidadeMaximaDeEscolhas: 2 },
        restrito,
        ['PERMITIDO'],
        true,
      ),
    ).toHaveLength(1);
  });

  it('não deixa o passo pendente por um código digitado sem catálogo', () => {
    const livre = campoApresentado('IDIOMAS', 'Idiomas', 'ESCOLHA_MULTIPLA');
    const passo = {
      campos: [{ campo: livre, avaliado }],
      grupos: [],
      termos: [],
    } as unknown as PassoDoFormulario;
    expect(
      pendenciasDo(passo, {
        aceitos: new Set<string>(),
        confirmacoes: new Map(),
        semCobranca: new Set<string>(),
        documentosQueFaltam: [],
        respostas: { IDIOMAS: ['LIVRE'] },
        grupos: {},
      }),
    ).toEqual([]);
  });

  it('valida as opções da regra nas pendências do passo sem catálogo', () => {
    const livre = campoApresentado('IDIOMAS', 'Idiomas', 'ESCOLHA_MULTIPLA');
    const restrito = { ...avaliado, opcoes: { codigos: ['PERMITIDO'], definitivas: true } };
    const passo = {
      campos: [{ campo: livre, avaliado: restrito }],
      grupos: [],
      termos: [],
    } as unknown as PassoDoFormulario;
    const preenchimento = {
      aceitos: new Set<string>(),
      confirmacoes: new Map(),
      semCobranca: new Set<string>(),
      documentosQueFaltam: [],
      respostas: { IDIOMAS: ['PERMITIDO'] },
      grupos: {},
    };
    expect(pendenciasDo(passo, preenchimento)).toEqual([]);
    expect(
      pendenciasDo(passo, { ...preenchimento, respostas: { IDIOMAS: ['OUTRO'] } }),
    ).toHaveLength(1);
  });
});
