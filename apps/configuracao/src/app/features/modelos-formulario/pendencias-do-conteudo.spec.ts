import {
  type ConteudoDoFormulario,
  type ItemDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import { describe, expect, it } from 'vitest';
import { montarConteudoParaOModelo } from './conteudo-do-modelo';

const QUANDO = [[{ dado: 'ESCOLA_PUBLICA', operador: 'IGUAL', valor: true }]];

const item: ItemDoFormulario<number> = {
  dadoCodigo: 'ESCOLA_PUBLICA',
  ordem: 1,
  paginaCodigo: null,
  apresentacao: {
    rotulo: 'Estudou em escola pública?',
    tipoDeCampo: 'SIM_OU_NAO',
    pedirConfirmacao: false,
  },
  regras: {
    exibicao: QUANDO,
    obrigatoriedade: { tipo: 'QUANDO', predicado: QUANDO },
    restricoes: [],
    impedimento: { quando: QUANDO, mensagem: 'Só para egressos.' },
  },
};

const conteudo: ConteudoDoFormulario<number> = {
  titulo: 'Inscrição',
  paginas: [
    {
      codigo: 'SECAO_1',
      ordem: 1,
      tipo: 'SECAO',
      bloco: null,
      apresentacao: { titulo: 'Dados', descricao: null, aviso: null },
      exibicao: QUANDO,
    },
  ],
  itens: [item],
  grupos: [
    {
      codigo: 'FAMILIA',
      ordem: 2,
      rotulo: 'Composição familiar',
      paginaCodigo: null,
      ocorrencias: { minimo: 1, maximo: null, incluiCandidato: true },
      regras: { exibicao: QUANDO, obrigatoriedade: { tipo: 'QUANDO', predicado: QUANDO } },
      subitens: [item],
    },
  ],
  termos: [],
  pressupostos: [],
};

describe('pendências do conteúdo do modelo', () => {
  it('diz qual item e qual página têm o tipo do campo vazio, sem montar o pedido', () => {
    const vazio: ConteudoDoFormulario<number> = {
      ...conteudo,
      itens: [
        { ...item, paginaCodigo: 'SECAO_1' },
        {
          ...item,
          dadoCodigo: 'COR_RACA',
          paginaCodigo: 'SECAO_1',
          apresentacao: { ...item.apresentacao, tipoDeCampo: '' },
        },
      ],
    };

    expect(montarConteudoParaOModelo(vazio)).toMatchObject({
      completo: false,
      pendencias: [
        { dadoCodigo: 'COR_RACA', mensagem: 'Item 2 da página Dados: escolha o tipo do campo.' },
      ],
    });
  });

  it('diz qual campo do grupo tem o tipo vazio', () => {
    const [grupo] = conteudo.grupos ?? [];
    const vazio: ConteudoDoFormulario<number> = {
      ...conteudo,
      grupos: [
        {
          ...grupo,
          subitens: [{ ...item, apresentacao: { ...item.apresentacao, tipoDeCampo: '' } }],
        },
      ],
    };

    expect(montarConteudoParaOModelo(vazio)).toMatchObject({
      completo: false,
      pendencias: [
        {
          dadoCodigo: 'ESCOLA_PUBLICA',
          mensagem: 'Item 1 do grupo Composição familiar: escolha o tipo do campo.',
        },
      ],
    });
  });

  it('não inventa condição nem mensagem do impedimento: diz o que falta no item', () => {
    const semCondicao: ConteudoDoFormulario<number> = {
      ...conteudo,
      itens: [
        { ...item, regras: { ...item.regras, impedimento: { quando: null, mensagem: 'x' } } },
      ],
    };
    const semMensagem: ConteudoDoFormulario<number> = {
      ...conteudo,
      itens: [
        { ...item, regras: { ...item.regras, impedimento: { quando: QUANDO, mensagem: '  ' } } },
      ],
    };

    expect(montarConteudoParaOModelo(semCondicao)).toMatchObject({
      completo: false,
      pendencias: [{ mensagem: 'Item 1: diga em que condição o impedimento vale.' }],
    });
    expect(montarConteudoParaOModelo(semMensagem)).toMatchObject({
      completo: false,
      pendencias: [{ mensagem: 'Item 1: escreva a mensagem do impedimento.' }],
    });
  });
});
