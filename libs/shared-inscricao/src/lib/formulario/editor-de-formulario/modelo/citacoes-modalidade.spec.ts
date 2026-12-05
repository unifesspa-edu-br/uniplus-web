import { describe, expect, it } from 'vitest';
import { dadosOferecidos } from './citacoes';
import type { DadoDoFormulario } from './tipos';

const modalidade: DadoDoFormulario = {
  codigo: 'CONCORRENCIA',
  nome: 'Modalidade',
  binding: 'REGRA_DE_CALCULO:MODALIDADE',
  origem: { codigo: 'CALCULADO', rotulo: 'Calculado' },
  dominio: { codigo: 'OPCAO', rotulo: 'Opção' },
  cardinalidade: { codigo: 'VALOR_UNICO', rotulo: 'Único' },
  fonteValores: { codigo: 'MODALIDADE', rotulo: 'Modalidade' },
  operadoresAdmitidos: [{ codigo: 'IGUAL', rotulo: 'é' }],
  escopo: 'CANDIDATO',
  ativo: true,
};
const modalidades = { codigos: ['AC'], rotulos: new Map([['AC', 'AC — Ampla concorrência']]) };

describe('modalidades oferecidas nas condições', () => {
  it('oferece a modalidade calculada fora dos citáveis com os rótulos', () => {
    const dados = dadosOferecidos([modalidade], new Set(), [], {
      comMunicipios: false,
      modalidades,
    });
    expect(dados.map((dado) => dado.codigo)).toEqual(['CONCORRENCIA']);
    expect(dados[0].valores).toEqual(['AC']);
    expect(dados[0].rotulos?.get('AC')).toBe('AC — Ampla concorrência');
  });

  it('não oferece modalidade sem valores e preserva a saída sem modalidades', () => {
    expect(dadosOferecidos([modalidade], new Set(), [])).toEqual([]);
    expect(
      dadosOferecidos([modalidade], new Set(), [], {
        comMunicipios: false,
        modalidades: { ...modalidades, codigos: [] },
      }),
    ).toEqual([]);
  });

  it('preserva dado já citado mesmo quando não é citável', () => {
    const dado = { ...modalidade, binding: 'CLASSIFICACAO:MODALIDADE_CONVOCACAO' };
    const predicados = [[[{ dado: dado.codigo, operador: 'IGUAL', valor: 'AC' }]]];
    expect(
      dadosOferecidos([dado], new Set(), predicados, { comMunicipios: false, modalidades }),
    ).toHaveLength(1);
    expect(dadosOferecidos([dado], new Set(), [], { comMunicipios: false, modalidades })).toEqual(
      [],
    );
  });

  it.each(['MODALIDADE_SEGUNDA_OPCAO', 'MODALIDADE_CONVOCACAO'])(
    'exclui %s dos pressupostos, mas preserva a condição gravada',
    (codigo) => {
      const dado = { ...modalidade, codigo, binding: 'OUTRO:MODALIDADE' };
      const citaveis = new Set([codigo]);
      const predicado = [[[{ dado: codigo, operador: 'IGUAL', valor: 'AC' }]]];
      expect(dadosOferecidos([dado], citaveis, [], { comMunicipios: false, modalidades })).toEqual(
        [],
      );
      expect(
        dadosOferecidos([dado], citaveis, predicado, { comMunicipios: false, modalidades }),
      ).toHaveLength(1);
    },
  );

  it('usa somente as modalidades carregadas mesmo com valores declarados', () => {
    const dado = { ...modalidade, valoresDominio: ['ANTIGO'] };
    const citaveis = new Set([dado.codigo]);
    expect(dadosOferecidos([dado], citaveis, [])).toEqual([]);
    const dados = dadosOferecidos([dado], citaveis, [], { comMunicipios: false, modalidades });
    expect(dados[0].valores).toEqual(['AC']);
  });

  it('conserva a oferta de município conforme a busca disponível', () => {
    const municipio = {
      ...modalidade,
      codigo: 'MUNICIPIO',
      fonteValores: { codigo: 'MUNICIPIOS', rotulo: 'Municípios' },
    };
    const citaveis = new Set(['MUNICIPIO']);
    expect(dadosOferecidos([municipio], citaveis, [], { comMunicipios: false })).toEqual([]);
    expect(dadosOferecidos([municipio], citaveis, [], { comMunicipios: true })[0].municipio).toBe(
      true,
    );
  });
});
