import { describe, expect, it } from 'vitest';

import type { FormularioDoCandidato } from './formulario-do-candidato.model';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_COM_CONFIRMACAO_DO_EMAIL,
  FORMULARIO_COM_GRUPO_DA_FAMILIA,
  FORMULARIO_DE_DUAS_SECOES,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  campoApresentado,
  grupoDasRegras,
  itemDasRegras,
} from './formularios-de-exemplo.testing';
import type { SimulacaoDoFormulario } from './interpretador/regras-do-formulario';
import { type PreenchimentoParaCorrigir, RespostasPedidas } from './resposta-pedida';

const respostasPedidas = (
  formulario: FormularioDoCandidato,
  simulacao: SimulacaoDoFormulario,
  outros: Partial<PreenchimentoParaCorrigir> = {},
): RespostasPedidas =>
  new RespostasPedidas({
    formulario,
    simulacao,
    respostasFixas: {},
    municipiosGravados: {},
    confirmacoes: {},
    ...outros,
  });

const doMembro = (dado: string, id: string) => ({ dado, ocorrencia: { grupo: 'FAMILIA', id } });

const cidadeDa = (cidade: string, uf: string) =>
  itemDasRegras(cidade, { restricoes: [{ tipo: 'MUNICIPIOS_DA_UF', dados: [uf] }] });
const FAMILIA_COM_MUNICIPIOS: FormularioDoCandidato = {
  ...FORMULARIO_COM_GRUPO_DA_FAMILIA,
  coleta: {
    itens: [campoApresentado('UF', 'UF', 'TEXTO')],
    grupos: [
      {
        ...FORMULARIO_COM_GRUPO_DA_FAMILIA.coleta.grupos[0],
        subitens: [
          campoApresentado('UF_DE_ORIGEM', 'UF de origem', 'TEXTO'),
          campoApresentado('CIDADE_DE_ORIGEM', 'Cidade de origem', 'MUNICIPIO'),
          campoApresentado('CIDADE_ATUAL', 'Cidade atual', 'MUNICIPIO'),
        ],
      },
    ],
  },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        itens: [itemDasRegras('UF')],
        grupos: [
          grupoDasRegras('FAMILIA', [
            itemDasRegras('UF_DE_ORIGEM'),
            cidadeDa('CIDADE_DE_ORIGEM', 'UF_DE_ORIGEM'),
            cidadeDa('CIDADE_ATUAL', 'UF'),
          ]),
        ],
      },
    ],
  },
};

describe('RespostasPedidas', () => {
  it('dá o campo com a apresentação, as opções das regras e a resposta', () => {
    const pedidas = respostasPedidas(FORMULARIO_DE_ENDERECO_COM_ALDEIA, {
      respostas: { TIPO_ENDERECO: 'URBANO' },
    });

    const campo = pedidas.campo({ dado: 'TIPO_ENDERECO' });

    expect(campo?.noPasso.campo.apresentacao.rotulo).toBe('Tipo de endereço');
    expect(campo?.noPasso.regra?.oferta).toEqual(['ALDEIA', 'URBANO']);
    expect(campo?.resposta).toBe('URBANO');
    expect(campo?.comPendencia).toBe(false);
  });

  it('não dá o campo que as respostas escondem nem o que o formulário não tem', () => {
    const urbano = respostasPedidas(FORMULARIO_DE_ENDERECO_COM_ALDEIA, {
      respostas: { TIPO_ENDERECO: 'URBANO', NOME_ALDEIA: 'Antiga' },
    });
    const aldeia = respostasPedidas(FORMULARIO_DE_ENDERECO_COM_ALDEIA, {
      respostas: { TIPO_ENDERECO: 'ALDEIA', NOME_ALDEIA: 'Antiga' },
    });

    expect(urbano.campo({ dado: 'NOME_ALDEIA' })).toBeNull();
    expect(aldeia.campo({ dado: 'NOME_ALDEIA' })?.resposta).toBe('Antiga');
    expect(aldeia.campo({ dado: 'OUTRO' })).toBeNull();
  });

  it('dá o campo de qualquer seção, sem exigir que a pessoa passe por elas', () => {
    const pedidas = respostasPedidas(FORMULARIO_DE_DUAS_SECOES, {
      respostas: { EMAIL: 'fulana@exemplo.br', NOME_SOCIAL: 'Fulana' },
      paginasConcluidas: [],
    });

    expect(pedidas.campo({ dado: 'NOME_SOCIAL' })?.resposta).toBe('Fulana');
  });

  it('separa o mesmo dado de duas pessoas da família e não dá o de quem saiu dela', () => {
    const pedidas = respostasPedidas(FORMULARIO_COM_GRUPO_DA_FAMILIA, {
      grupos: {
        FAMILIA: [
          { id: 'membro-1', respostas: { RENDA: 100 } },
          { id: 'membro-2', respostas: {} },
        ],
      },
    });

    const [primeiro, segundo] = ['membro-1', 'membro-2'].map((id) =>
      pedidas.campo(doMembro('RENDA', id)),
    );

    expect([primeiro?.resposta, primeiro?.comPendencia]).toEqual([100, false]);
    expect([segundo?.resposta, segundo?.comPendencia]).toEqual([undefined, true]);
    expect(pedidas.campo(doMembro('RENDA', 'membro-9'))).toBeNull();
  });

  it('a confirmação que não confere é uma pendência; a que confere, não', () => {
    const simulacao = { respostas: { EMAIL: 'fulana@exemplo.br' } };
    const comConfirmacao = (texto: string) =>
      respostasPedidas(FORMULARIO_COM_CONFIRMACAO_DO_EMAIL, simulacao, {
        confirmacoes: { EMAIL: texto },
      }).campo({ dado: 'EMAIL' });

    expect(comConfirmacao('outra@exemplo.br')).toMatchObject({
      confirmacao: 'outra@exemplo.br',
      problemaDaConfirmacao: 'diverge',
      comPendencia: true,
    });
    expect(comConfirmacao('fulana@exemplo.br')).toMatchObject({
      problemaDaConfirmacao: null,
      comPendencia: false,
    });
  });

  it('a resposta fixa vale no lugar da gravada', () => {
    const fixa = { valor: 'Nome da conta', exibicao: 'Nome da conta' };
    const pedidas = respostasPedidas(
      FORMULARIO_DE_DUAS_SECOES,
      { respostas: { EMAIL: 'fulana@exemplo.br', NOME_SOCIAL: 'Antigo' } },
      { respostasFixas: { NOME_SOCIAL: fixa } },
    );

    expect(pedidas.campo({ dado: 'NOME_SOCIAL' })).toMatchObject({
      fixa,
      resposta: 'Nome da conta',
    });
  });

  it('o município usa a UF da mesma pessoa ou, se a regra cita a dele, a de quem se inscreve', () => {
    const pedidas = respostasPedidas(FAMILIA_COM_MUNICIPIOS, {
      respostas: { UF: 'PA' },
      grupos: {
        FAMILIA: [
          {
            id: 'membro-1',
            respostas: {
              UF_DE_ORIGEM: 'MA',
              CIDADE_DE_ORIGEM: '2111300',
              CIDADE_ATUAL: '1504208',
            },
          },
        ],
      },
    });

    const ufs = ['CIDADE_DE_ORIGEM', 'CIDADE_ATUAL'].map(
      (cidade) => pedidas.campo(doMembro(cidade, 'membro-1'))?.respostaDaUf,
    );

    expect(ufs).toEqual(['MA', 'PA']);
  });
});
