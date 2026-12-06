import { codigoComRotulo } from './dados-candidato.fixtures';
import { EscopoDadoCodigo } from '@uniplus/shared-data/configuracao';
import { TipoDoDadoCodigo } from '@uniplus/shared-data/configuracao';
import { aceitoNoDerivado, tiposDoDadoDoDerivado } from './dado-candidato.regras';
import { describe, expect, it } from 'vitest';
import {
  dadoDeMembroDoBinding,
  acaoDeAtivacao,
  classificacoesDoDominio,
  corpoDaDefinicao,
  podeEditarDefinicao,
  dadosDeMembroAgregaveis,
  dadosCitaveisPelaRegra,
  indiceDaRegra,
  podeTerRegras,
  podeTerValores,
  resumoDoAgregado,
  tipoDoDado,
} from './dado-candidato.regras';
import { citacoesDaRecusa } from './citacoes-do-dado';
import {
  fonteCatalogo,
  fonteDoProcesso,
  origemCalculada,
  origemDeclarada,
  tipoNumerico,
  tipoOpcao,
  tipoSimOuNao,
} from './dados-candidato.fixtures';

const vinculo = (binding: string) => ({ definicao: { resolucao: { binding } } });

describe('classificação pelo vínculo do dado', () => {
  it('reconhece o dado calculado por regra', () => {
    expect(tipoDoDado(vinculo('REGRA_DE_CALCULO:MODALIDADE'))).toBe('DERIVADO_POR_REGRA');
  });

  it('reconhece o resumo de grupo e identifica o dado de membro', () => {
    const dado = vinculo('RESUMO_DE_GRUPO:RENDA');
    expect(tipoDoDado(dado)).toBe('AGREGADO');
    expect(dadoDeMembroDoBinding(dado)).toBe('RENDA');
  });

  it('classifica o antigo vínculo de campo de inscrição como outro', () => {
    expect(tipoDoDado(vinculo(['CAMPO', 'INSCRICAO:X'].join('_')))).toBe('OUTRO');
  });

  it('classifica o antigo vínculo de regra de derivação como outro', () => {
    expect(tipoDoDado(vinculo(['REGRA', 'DERIVACAO:X'].join('_')))).toBe('OUTRO');
  });

  it('classifica o antigo vínculo de agregação de grupo como outro', () => {
    expect(tipoDoDado(vinculo(['AGREGACAO', 'GRUPO:X'].join('_')))).toBe('OUTRO');
  });
});

const dado = (
  binding: string,
  extra: Partial<{
    semeadoPeloSistema: boolean;
    dominio: typeof tipoOpcao | typeof tipoNumerico;
    fonteValores: typeof fonteCatalogo | typeof fonteDoProcesso | null;
  }> = {},
) => {
  const { semeadoPeloSistema = false, dominio = tipoOpcao, fonteValores = fonteCatalogo } = extra;
  return {
    semeadoPeloSistema,
    definicao: {
      dominio,
      valores: { fonte: fonteValores },
      resolucao: { binding },
    },
  };
};

describe('o que cada dado deixa manter', () => {
  it('valores: declarado e derivado por regra categóricos de fonte global do administrador', () => {
    expect(podeTerValores(dado('CAMPO_FORMULARIO:COR'))).toBe(true);
    expect(podeTerValores(dado('REGRA_DE_CALCULO:PERFIL'))).toBe(true);
    expect(
      podeTerValores(dado('RESUMO_DE_GRUPO:RENDA')),
      'o agregado herda os valores do membro',
    ).toBe(false);
    expect(
      podeTerValores(dado('CAMPO_FORMULARIO:COR', { semeadoPeloSistema: true })),
      'o de sistema só muda por versão',
    ).toBe(false);
    expect(podeTerValores(dado('CAMPO_FORMULARIO:OPCAO', { fonteValores: fonteDoProcesso }))).toBe(
      false,
    );
    expect(
      podeTerValores(dado('CAMPO_FORMULARIO:IDADE', { dominio: tipoNumerico, fonteValores: null })),
    ).toBe(false);
  });

  it('regras padrão: só o derivado por regra do administrador', () => {
    expect(podeTerRegras(dado('REGRA_DE_CALCULO:PERFIL'))).toBe(true);
    expect(
      podeTerRegras(dado('RESUMO_DE_GRUPO:RENDA')),
      'o agregado também é derivado, mas não tem regra',
    ).toBe(false);
    expect(podeTerRegras(dado('REGRA_DE_CALCULO:MODALIDADE', { semeadoPeloSistema: true }))).toBe(
      false,
    );
  });
});

describe('o que a API recusa e a tela não oferece', () => {
  it('texto, data e endereço são no mínimo dado pessoal; só o texto pode ser identificador', () => {
    const valores = (dominio: string) => classificacoesDoDominio(dominio).map((c) => c.valor);
    expect(valores('TEXTO')).toEqual(['PESSOAL', 'IDENTIFICADOR', 'SENSIVEL']);
    expect(valores('DATA')).toEqual(['PESSOAL', 'SENSIVEL']);
    expect(valores('SIM_OU_NAO')).toEqual(['PUBLICO', 'INTERNO', 'PESSOAL', 'SENSIVEL']);
  });

  it('a regra padrão não cita dado desativado, dado de membro nem o próprio derivado', () => {
    const catalogo = [
      {
        codigo: 'COR',
        ativo: true,
        escopo: codigoComRotulo(EscopoDadoCodigo.CANDIDATO, 'Candidato'),
      },
      {
        codigo: 'ANTIGO',
        ativo: false,
        escopo: codigoComRotulo(EscopoDadoCodigo.CANDIDATO, 'Candidato'),
      },
      {
        codigo: 'PARENTESCO_MEMBRO_FAMILIA',
        ativo: true,
        escopo: codigoComRotulo(EscopoDadoCodigo.MEMBRO_GRUPO, 'Membro do grupo'),
      },
      {
        codigo: 'PERFIL',
        ativo: true,
        escopo: codigoComRotulo(EscopoDadoCodigo.CANDIDATO, 'Candidato'),
      },
    ];
    expect(dadosCitaveisPelaRegra(catalogo, 'PERFIL').map((f) => f.codigo)).toEqual(['COR']);
  });

  it('a recusa de uma regra aponta o índice dela', () => {
    expect(indiceDaRegra('regras[2].quando[0][1]')).toBe(2);
    expect(indiceDaRegra('regras[0]')).toBe(0);
    expect(indiceDaRegra('nome')).toBeNull();
  });
});

describe('agregado de grupo', () => {
  it('resume só dado declarado ativo de membro de grupo, sim ou não ou com opções', () => {
    const membro = {
      ativo: true,
      escopo: codigoComRotulo(EscopoDadoCodigo.MEMBRO_GRUPO, 'Membro do grupo'),
      origem: origemDeclarada,
      dominio: tipoSimOuNao,
    };
    const catalogo = [
      { ...membro, codigo: 'TRABALHA' },
      { ...membro, codigo: 'PARENTESCO_MEMBRO_FAMILIA', dominio: tipoOpcao },
      { ...membro, codigo: 'RENDA', dominio: tipoNumerico },
      { ...membro, codigo: 'ANTIGO', ativo: false },
      {
        ...membro,
        codigo: 'QUILOMBOLA',
        escopo: codigoComRotulo(EscopoDadoCodigo.CANDIDATO, 'Candidato'),
      },
      { ...membro, codigo: 'IDOSO', origem: origemCalculada },
    ];
    expect(dadosDeMembroAgregaveis(catalogo).map((f) => f.codigo)).toEqual([
      'TRABALHA',
      'PARENTESCO_MEMBRO_FAMILIA',
    ]);
  });

  it('o membro sim ou não dá "existe membro que…"; o com opções, os valores presentes', () => {
    expect(resumoDoAgregado('SIM_OU_NAO')).toContain('ao menos um membro');
    expect(resumoDoAgregado('OPCAO')).toContain('valores que aparecem');
  });
});

describe('ativação do dado', () => {
  it('o dado de sistema não se desativa nem se reativa; o do administrador alterna', () => {
    expect(acaoDeAtivacao({ semeadoPeloSistema: true, ativo: true })).toBeNull();
    expect(acaoDeAtivacao({ semeadoPeloSistema: false, ativo: true })).toBe('DESATIVAR');
    expect(acaoDeAtivacao({ semeadoPeloSistema: false, ativo: false })).toBe('REATIVAR');
  });
});

describe('a definição que o administrador altera', () => {
  const v = {
    dominio: 'TEXTO',
    cardinalidade: 'VALOR_UNICO',
    fonteValores: 'CATALOGO',
    formato: 'CPF',
    escopo: 'CANDIDATO',
    pontoResolucao: 'INSCRICAO',
    classificacaoProtecao: 'IDENTIFICADOR',
    finalidadeTratamento: ' Identificar. ',
    hipoteseLegal: 'CONSENTIMENTO',
  };

  it('declarado de texto leva o formato e a fonte nula; o de lista leva a fonte e o formato nulo', () => {
    expect(corpoDaDefinicao('DECLARADO', v)).toMatchObject({
      formato: 'CPF',
      fonteValores: null,
      cardinalidade: 'VALOR_UNICO',
      finalidadeTratamento: 'Identificar.',
    });
    expect(corpoDaDefinicao('DECLARADO', { ...v, dominio: 'OPCAO' })).toMatchObject({
      formato: null,
      fonteValores: 'CATALOGO',
    });
  });

  it('derivado e agregado não levam os eixos que o tipo não aceita', () => {
    expect(Object.keys(corpoDaDefinicao('DERIVADO_POR_REGRA', v))).not.toEqual(
      expect.arrayContaining(['cardinalidade']),
    );
    expect(corpoDaDefinicao('DERIVADO_POR_REGRA', v)).not.toHaveProperty('fonteValores');
    expect(Object.keys(corpoDaDefinicao('AGREGADO', v)).sort()).toEqual([
      'classificacaoProtecao',
      'finalidadeTratamento',
      'hipoteseLegal',
      'pontoResolucao',
    ]);
  });

  it('o dado de sistema e o de vínculo desconhecido não se editam', () => {
    expect(
      podeEditarDefinicao({ ...vinculo('CAMPO_FORMULARIO:X'), semeadoPeloSistema: true }),
    ).toBe(false);
    expect(podeEditarDefinicao({ ...vinculo('SISTEMA:X'), semeadoPeloSistema: false })).toBe(false);
    expect(
      podeEditarDefinicao({ ...vinculo('REGRA_DE_CALCULO:X'), semeadoPeloSistema: false }),
    ).toBe(true);
  });

  it('agrupa as citações por tipo e deixa de fora a recusa de campo', () => {
    const grupos = citacoesDaRecusa([
      { field: 'citacoes.modelos.A.B', message: 'm1' },
      { field: 'citacoes.regrasPadrao.P', message: 'm2' },
      { field: 'citacoes.modelos.C', message: 'm3' },
      { field: 'dominio', message: 'campo' },
    ]);
    expect(grupos.map((g) => [g.tipo, g.itens.map((i) => i.codigo)])).toEqual([
      ['regrasPadrao', ['P']],
      ['modelos', ['A.B', 'C']],
    ]);
  });
});

describe('o dado de membro do agregado', () => {
  it('sai do binding do agregado e é nulo nos outros tipos', () => {
    expect(dadoDeMembroDoBinding(vinculo('RESUMO_DE_GRUPO:RENDA'))).toBe('RENDA');
    expect(dadoDeMembroDoBinding(vinculo('REGRA_DE_CALCULO:RENDA'))).toBeNull();
  });
});

describe('tipos de dado do derivado', () => {
  it('aceita apenas sim ou não e opção', () => {
    expect(aceitoNoDerivado('SIM_OU_NAO')).toBe(true);
    expect(aceitoNoDerivado('OPCAO')).toBe(true);
    expect(aceitoNoDerivado('TEXTO')).toBe(false);
  });

  it('preserva a ordem e os rótulos recebidos', () => {
    const itens = [
      { codigo: TipoDoDadoCodigo.OPCAO, rotulo: 'Segundo a API' },
      { codigo: TipoDoDadoCodigo.TEXTO, rotulo: 'Texto da API' },
      { codigo: TipoDoDadoCodigo.SIM_OU_NAO, rotulo: 'Primeiro da API' },
    ];
    expect(tiposDoDadoDoDerivado(itens)).toEqual([itens[0], itens[2]]);
  });
});
