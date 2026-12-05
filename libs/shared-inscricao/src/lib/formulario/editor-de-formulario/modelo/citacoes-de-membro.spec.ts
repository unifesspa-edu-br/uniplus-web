import { describe, expect, it } from 'vitest';
import {
  dadosCitaveisPeloItem,
  dadosCitaveisPelaSecao,
  dadosCitaveisPelosTermos,
  dadosOferecidos,
} from './citacoes';
import { conteudo, grupoDeExemplo, item, membro, secao } from './conteudos-de-exemplo.testing';
import { dadosCitaveisPeloCampoDoGrupo, dadosCitaveisPeloGrupo } from './grupos';

const calculado = membro('CALCULADO', {
  binding: 'REGRA_DE_CALCULO:CALCULADO',
  pontoResolucao: 'INSCRICAO',
});
const grupo = grupoDeExemplo({
  subitens: [
    item('DATA_NASCIMENTO_MEMBRO_FAMILIA', 0, 'S1', {
      paginaCodigo: null,
      apresentacao: { tipoDeCampo: 'DATA' },
    }),
    item('OUTRO', 1, 'S1', { paginaCodigo: null }),
  ],
});
const formulario = conteudo({
  paginas: [secao('S1', 0), secao('S2', 1)],
  grupos: [grupo],
  itens: [item('DEPOIS', 2, 'S2')],
});
const valores = { comMunicipios: false, lugar: { pontosConhecidos: new Set(['INSCRICAO']) } };

describe('citação de dado calculado de membro', () => {
  it('não oferece o dado nas condições de item, seção, grupo ou termo', () => {
    const conjuntos = [
      dadosCitaveisPeloItem(formulario, 'DEPOIS'),
      dadosCitaveisPelaSecao(formulario, 'S2'),
      dadosCitaveisPeloGrupo(formulario, grupo),
      dadosCitaveisPelosTermos(formulario),
    ];
    for (const citaveis of conjuntos) {
      expect(dadosOferecidos([calculado], citaveis, [], valores)).toEqual([]);
    }
  });

  it('não oferece o dado no campo seguinte do grupo', () => {
    const citaveis = dadosCitaveisPeloCampoDoGrupo(formulario, grupo, 'OUTRO');
    expect(citaveis.has('DATA_NASCIMENTO_MEMBRO_FAMILIA')).toBe(true);
    expect(dadosOferecidos([calculado], citaveis, [], valores)).toEqual([]);
  });

  it('preserva uma condição já gravada fora do alcance', () => {
    const predicados = [[[{ dado: calculado.codigo, operador: 'IGUAL', valor: true }]]];
    const dados = dadosOferecidos([calculado], new Set(), predicados, valores);
    expect(dados[0].soSeMantemOndeJaCitado).toBe('FORA_DO_ALCANCE');
  });
});
