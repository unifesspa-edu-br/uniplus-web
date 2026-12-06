import { describe, expect, it } from 'vitest';
import {
  dadosCitaveisPeloItem,
  dadosCitaveisPelaSecao,
  dadosCitaveisPelosTermos,
  dadosOferecidos,
} from './citacoes';
import {
  conteudo,
  grupoDeExemplo,
  idade,
  item,
  maioridade,
  membro,
  nascimento,
  secao,
} from './conteudos-de-exemplo.testing';
import { dadosCitaveisPeloCampoDoGrupo, dadosCitaveisPeloGrupo } from './grupos';

const catalogo = [nascimento, idade, maioridade];
const grupo = grupoDeExemplo({
  subitens: [
    item('ANTES', 0, 'S1', { paginaCodigo: null }),
    item('DATA_NASCIMENTO_MEMBRO_FAMILIA', 1, 'S1', {
      paginaCodigo: null,
      apresentacao: { tipoDeCampo: 'DATA' },
    }),
    item('DEPOIS', 2, 'S1', { paginaCodigo: null }),
  ],
});
const formulario = conteudo({
  paginas: [secao('S1', 0), secao('S2', 1)],
  grupos: [grupo],
  itens: [item('ITEM', 2, 'S2')],
});
const valores = { comMunicipios: false, lugar: { pontosConhecidos: new Set(['INSCRICAO']) } };
const valoresComNascimento = {
  ...valores,
  camposAnterioresDoGrupo: new Set(['DATA_NASCIMENTO_MEMBRO_FAMILIA']),
};
const codigos = (dados: ReturnType<typeof dadosOferecidos>) => dados.map((dado) => dado.codigo);

describe('citação de dado calculado de membro', () => {
  it.each([
    ['nulo', { pontosConhecidos: null }, false],
    ['ausente', {}, false],
    ['sem o ponto', { pontosConhecidos: new Set(['AVALIACAO']) }, false],
    ['com o ponto', { pontosConhecidos: new Set(['INSCRICAO']) }, true],
  ])('exige ponto conhecido %s', (_descricao, lugar, oferecido) => {
    const dados = dadosOferecidos(catalogo, new Set(), [], { ...valoresComNascimento, lugar });
    expect(codigos(dados).includes('IDADE_MEMBRO_FAMILIA')).toBe(oferecido);
  });

  it('oferece os cálculos diretos e indiretos depois da coleta no grupo', () => {
    const citaveis = dadosCitaveisPeloCampoDoGrupo(formulario, grupo, 'DEPOIS');
    const dados = dadosOferecidos(catalogo, citaveis, [], {
      ...valores,
      camposAnterioresDoGrupo: new Set(['ANTES', 'DATA_NASCIMENTO_MEMBRO_FAMILIA']),
    });
    expect(codigos(dados)).toEqual(
      expect.arrayContaining(['IDADE_MEMBRO_FAMILIA', 'MAIOR_IDADE_MEMBRO_FAMILIA']),
    );
  });

  it('não usa dados citáveis de outro grupo ou de fora do grupo', () => {
    const citaveis = new Set(['DATA_NASCIMENTO_MEMBRO_FAMILIA']);
    const dados = dadosOferecidos(catalogo, citaveis, [], {
      ...valores,
      camposAnterioresDoGrupo: new Set<string>(),
    });
    expect(codigos(dados)).not.toContain('IDADE_MEMBRO_FAMILIA');
    expect(codigos(dados)).not.toContain('MAIOR_IDADE_MEMBRO_FAMILIA');
  });

  it('exige que todas as dependências sejam coletadas', () => {
    const calculado = { ...idade, dependencias: ['DATA_NASCIMENTO_MEMBRO_FAMILIA', 'OUTRA'] };
    const dados = [nascimento, membro('OUTRA'), calculado];

    expect(codigos(dadosOferecidos(dados, new Set(), [], valoresComNascimento))).not.toContain(
      'IDADE_MEMBRO_FAMILIA',
    );
  });

  it('não oferece em item, seção, grupo ou termo', () => {
    const conjuntos = [
      dadosCitaveisPeloItem(formulario, 'ITEM'),
      dadosCitaveisPelaSecao(formulario, 'S2'),
      dadosCitaveisPeloGrupo(formulario, grupo),
      dadosCitaveisPelosTermos(formulario),
    ];
    for (const citaveis of conjuntos)
      expect(codigos(dadosOferecidos(catalogo, citaveis, [], valores))).not.toContain(
        'IDADE_MEMBRO_FAMILIA',
      );
  });

  it('preserva com aviso uma condição gravada fora do alcance', () => {
    const dados = dadosOferecidos(
      catalogo,
      new Set(),
      [[[{ dado: idade.codigo, operador: 'IGUAL', valor: true }]]],
      valores,
    );
    expect(dados[0].soSeMantemOndeJaCitado).toBe('FORA_DO_ALCANCE');
  });

  it('não oferece ciclos nem dependências ausentes', () => {
    const ciclo = [{ ...idade, dependencias: ['MAIOR_IDADE_MEMBRO_FAMILIA'] }, maioridade];

    expect(dadosOferecidos(ciclo, new Set(), [], valoresComNascimento)).toEqual([]);
    expect(dadosOferecidos([idade], new Set(), [], valoresComNascimento)).toEqual([]);
  });
});
