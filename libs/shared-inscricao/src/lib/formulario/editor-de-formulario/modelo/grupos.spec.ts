import { describe, expect, it } from 'vitest';

import {
  conteudo,
  exibidoQuando,
  dado,
  grupoDeExemplo as grupo,
  item,
  membro,
  nascimento,
  idade,
  maioridade,
  secao,
} from './conteudos-de-exemplo.testing';
import {
  acrescentarCampoAoGrupo,
  acrescentarGrupo,
  dadosCitaveisPeloCampoDoGrupo,
  moverCampoNoGrupo,
  quantidadeNoTeto,
  removerCampoDoGrupo,
} from './grupos';

describe('acrescentarGrupo', () => {
  const criar = (rotulo: string, catalogo = [membro('RENDA')]) =>
    acrescentarGrupo(
      conteudo({}),
      { rotulo, paginaCodigo: 'S1', primeiroCampo: membro('RENDA') },
      catalogo,
    );

  it('escreve por extenso o número inicial', () => {
    const resultado = criar('1ª etapa');
    expect(resultado.ok && resultado.conteudo.grupos?.[0].codigo).toBe('PRIMEIRA_ETAPA');
  });

  it('aceita código com 60 caracteres sem cortar', () => {
    const resultado = criar('a'.repeat(60));
    expect(resultado.ok && resultado.conteudo.grupos?.[0].codigo).toBe('A'.repeat(60));
  });

  it('recusa código com 61 caracteres sem repetir o rótulo', () => {
    expect(criar('a'.repeat(61))).toEqual({
      ok: false,
      recusa:
        'O código formado a partir deste rótulo passa de 60 caracteres. Use um rótulo mais curto.',
    });
  });

  it('recusa quando o sufixo ultrapassa o limite', () => {
    expect(criar('a'.repeat(60), [dado('A'.repeat(60))]).ok).toBe(false);
  });

  it('o grupo nasce com o primeiro campo, sem seção própria, e com código do rótulo que não colide com dado', () => {
    const atual = conteudo({ paginas: [secao('S1', 0)], itens: [item('A', 0, 'S1')] });

    const resultado = acrescentarGrupo(
      atual,
      { rotulo: 'Renda', paginaCodigo: 'S1', primeiroCampo: membro('RENDA') },
      [dado('RENDA'), membro('RENDA')],
    );

    const novo = resultado.ok ? resultado.conteudo.grupos?.[0] : undefined;
    expect(novo?.codigo, 'RENDA é código de dado').toBe('RENDA_2');
    expect(novo?.subitens.map((c) => [c.dadoCodigo, c.paginaCodigo])).toEqual([['RENDA', null]]);
    expect(novo?.ordem).toBe(1);
  });

  it('o grupo sem rótulo é recusado antes de existir', () => {
    expect(
      acrescentarGrupo(
        conteudo({ paginas: [secao('S1', 0)] }),
        { rotulo: '  ', paginaCodigo: 'S1', primeiroCampo: membro('RENDA') },
        [],
      ).ok,
    ).toBe(false);
  });
});

describe('campos do grupo', () => {
  it('recusa remover o último campo e o parentesco do grupo que inclui o candidato', () => {
    expect(removerCampoDoGrupo(grupo({ subitens: [item('RENDA', 0, 'S1')] }), 'RENDA', []).ok).toBe(
      false,
    );
    const comCandidato = grupo({
      ocorrencias: { minimo: 0, maximo: null, incluiCandidato: true },
      subitens: [item('PARENTESCO_MEMBRO_FAMILIA', 0, 'S1'), item('RENDA', 1, 'S1')],
    });
    expect(removerCampoDoGrupo(comCandidato, 'PARENTESCO_MEMBRO_FAMILIA', []).ok).toBe(false);
    expect(removerCampoDoGrupo(comCandidato, 'RENDA', []).ok).toBe(true);
  });

  it('recusa mover dentro do grupo o campo que passaria a citar outro que vem depois', () => {
    const citante = grupo({
      subitens: [
        item('RENDA', 0, 'S1'),
        item('IDADE', 1, 'S1', { regras: { exibicao: exibidoQuando('RENDA') } }),
      ],
    });

    expect(moverCampoNoGrupo(citante, 'IDADE', -1, []).ok).toBe(false);
    expect(moverCampoNoGrupo(grupo(), 'IDADE', -1, []).ok).toBe(true);
  });

  it('o campo do grupo cita o conhecido antes do grupo e os campos anteriores da ocorrência', () => {
    const atual = conteudo({
      paginas: [secao('S1', 0)],
      itens: [item('A', 0, 'S1'), item('DEPOIS', 2, 'S1')],
      grupos: [grupo()],
    });

    expect([...dadosCitaveisPeloCampoDoGrupo(atual, grupo(), 'IDADE')].sort()).toEqual([
      'A',
      'RENDA',
    ]);
  });

  it('o campo novo vai ao fim do grupo mesmo quando a ordem gravada começa acima de zero', () => {
    const gravado = grupo({ subitens: [item('RENDA', 1, 'S1'), item('IDADE', 2, 'S1')] });

    const resultado = acrescentarCampoAoGrupo(
      conteudo({ grupos: [gravado] }),
      gravado,
      membro('NOVO'),
    );

    expect(resultado.ok && resultado.grupo.subitens.map((c) => [c.dadoCodigo, c.ordem])).toEqual([
      ['RENDA', 0],
      ['IDADE', 1],
      ['NOVO', 2],
    ]);
  });
});

describe('dependências calculadas em campos do grupo', () => {
  const catalogo = [
    { ...nascimento, nome: 'Data de nascimento' },
    idade,
    maioridade,
    membro('CONDICIONADO'),
    membro('OUTRO'),
  ];
  const comCondicao = (codigo: string) =>
    grupo({
      subitens: [
        item(nascimento.codigo, 0, 'S1'),
        item('CONDICIONADO', 1, 'S1', {
          apresentacao: { rotulo: 'Campo condicionado' },
          regras: { exibicao: exibidoQuando(codigo) },
        }),
        item('OUTRO', 2, 'S1'),
      ],
    });

  it.each([idade.codigo, maioridade.codigo])('recusa remover dependência de %s', (codigo) => {
    expect(removerCampoDoGrupo(comCondicao(codigo), nascimento.codigo, catalogo)).toEqual({
      ok: false,
      recusa: `Não é possível remover “Data de nascimento”: o campo “Campo condicionado” cita “${codigo}”, calculado a partir desse campo. Antes de remover, altere a regra que cita esse dado (condição ou restrição).`,
    });
  });

  it('recusa mover o campo condicionado antes da dependência', () => {
    expect(moverCampoNoGrupo(comCondicao(idade.codigo), 'CONDICIONADO', -1, catalogo)).toEqual({
      ok: false,
      recusa: `“Campo condicionado” cita “${idade.codigo}”, calculado a partir de “Data de nascimento”, que ficaria depois. Mantenha “Data de nascimento” antes de “Campo condicionado” ou altere a regra que cita o dado (condição ou restrição).`,
    });
  });

  it('não trava edições por citação de calculado que depende do próprio campo nem por citação direta de si', () => {
    const proprio = grupo({
      subitens: [
        item(nascimento.codigo, 0, 'S1', { regras: { exibicao: exibidoQuando(idade.codigo) } }),
        item('OUTRO', 1, 'S1'),
        item('TERCEIRO', 2, 'S1'),
      ],
    });
    expect(moverCampoNoGrupo(proprio, 'OUTRO', -1, catalogo).ok).toBe(true);
    expect(moverCampoNoGrupo(proprio, 'TERCEIRO', -1, catalogo).ok).toBe(true);
    const direto = grupo({
      subitens: [
        item(nascimento.codigo, 0, 'S1', {
          regras: { exibicao: exibidoQuando(nascimento.codigo) },
        }),
        item('OUTRO', 1, 'S1'),
      ],
    });
    expect(moverCampoNoGrupo(direto, 'OUTRO', -1, catalogo).ok).toBe(true);
  });

  it('permite mover outros campos com citação direta posterior, mas recusa sua remoção', () => {
    const invalido = grupo({
      subitens: [
        item('CONDICIONADO', 0, 'S1', {
          apresentacao: { rotulo: 'Campo condicionado' },
          regras: { exibicao: exibidoQuando(nascimento.codigo) },
        }),
        item(nascimento.codigo, 1, 'S1'),
        item('OUTRO', 2, 'S1'),
      ],
    });
    expect(moverCampoNoGrupo(invalido, 'OUTRO', -1, catalogo).ok).toBe(true);
    expect(removerCampoDoGrupo(invalido, nascimento.codigo, catalogo)).toEqual({
      ok: false,
      recusa:
        'Não é possível remover “Data de nascimento”: o campo “Campo condicionado” cita esse campo. Antes de remover, altere a regra que cita esse dado (condição ou restrição).',
    });
  });

  it('permite editar campos sem relação e remover o campo condicionado', () => {
    const atual = comCondicao(maioridade.codigo);
    expect(moverCampoNoGrupo(atual, 'OUTRO', -1, catalogo).ok).toBe(true);
    expect(removerCampoDoGrupo(atual, 'OUTRO', catalogo).ok).toBe(true);
    expect(removerCampoDoGrupo(atual, 'CONDICIONADO', catalogo).ok).toBe(true);
  });

  it('permite editar quando a dependência não está no grupo ou já vem depois', () => {
    const semDependencia = grupo({ subitens: comCondicao(idade.codigo).subitens.slice(1) });
    expect(moverCampoNoGrupo(semDependencia, 'OUTRO', -1, catalogo).ok).toBe(true);
    expect(removerCampoDoGrupo(semDependencia, 'OUTRO', catalogo).ok).toBe(true);
    const invalido = grupo({
      subitens: [
        { ...comCondicao(idade.codigo).subitens[1], ordem: 0 },
        { ...comCondicao(idade.codigo).subitens[0], ordem: 1 },
        item('OUTRO', 2, 'S1'),
      ],
    });
    expect(removerCampoDoGrupo(invalido, nascimento.codigo, catalogo).ok).toBe(true);
    expect(moverCampoNoGrupo(invalido, 'OUTRO', -1, catalogo).ok).toBe(true);
  });
});

describe('teto de campos', () => {
  it('o teto conta itens, grupos e campos de grupo, como a API', () => {
    const atual = conteudoComGrupoNoTeto();
    expect(quantidadeNoTeto(atual)).toBe(4);
  });

  it('o grupo chega ao teto de trinta campos', () => {
    const cheio = grupo({ subitens: Array.from({ length: 30 }, (_, i) => item(`C${i}`, i, 'S1')) });
    expect(acrescentarCampoAoGrupo(conteudo({ grupos: [cheio] }), cheio, membro('NOVO')).ok).toBe(
      false,
    );
  });

  it('o campo do grupo respeita também o teto do formulário inteiro', () => {
    const itens = Array.from({ length: 197 }, (_, i) => item(`I${i}`, i, 'S1'));
    const noTeto = conteudo({ itens, grupos: [grupo()] });

    expect(
      acrescentarCampoAoGrupo(noTeto, grupo(), membro('NOVO')).ok,
      '197 itens + grupo + 2 campos = 200',
    ).toBe(false);
  });
});

function conteudoComGrupoNoTeto() {
  return conteudo({
    itens: [item('A', 0, 'S1')],
    grupos: [
      grupo({
        codigo: 'G',
        ordem: 1,
        rotulo: 'G',
        paginaCodigo: 'S1',
        ocorrencias: { minimo: 0, maximo: null, incluiCandidato: false },
        regras: { exibicao: null, obrigatoriedade: { tipo: 'SEMPRE', predicado: null } },
        subitens: [item('M1', 0, 'S1'), item('M2', 1, 'S1')],
      }),
    ],
  });
}
