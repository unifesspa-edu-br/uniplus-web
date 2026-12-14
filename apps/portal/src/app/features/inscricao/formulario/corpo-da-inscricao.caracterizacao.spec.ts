import { describe, expect, it } from 'vitest';
import { SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';

import {
  confirmacaoDaGravacao,
  corpoDaAvaliacao,
  corpoDaGravacao,
  mesmoConteudoGravado,
  type OfertasEscolhidas,
} from './corpo-da-inscricao';
import { FORMULARIO_DE_INSCRICAO_MOCK } from './inscricao-do-candidato.testing';
import { inscricao } from './inscricao-do-candidato.page.testing';

const SEM_OFERTAS: OfertasEscolhidas = { ofertaCursoId: null, ofertaCursoSegundaOpcaoId: null };

describe('indicação da lista de espera na gravação', () => {
  it.each(['oferta-1', null])('grava a indicação %s sem incluí-la na avaliação', (indicacao) => {
    const avaliacao = corpoDaAvaliacao(inscricao(), {}, SEM_OFERTAS);
    expect(avaliacao).not.toHaveProperty('ofertaCursoListaDeEsperaId');
    expect(corpoDaGravacao(avaliacao, new Map(), [], indicacao).ofertaCursoListaDeEsperaId).toBe(
      indicacao,
    );
  });

  it('considera a indicação na comparação do conteúdo gravado', () => {
    const anterior = inscricao();
    const posterior = {
      ...anterior,
      escolhasDeCurso: { ...anterior.escolhasDeCurso, ofertaCursoListaDeEsperaId: 'oferta-1' },
    };
    expect(mesmoConteudoGravado(anterior, posterior)).toBe(false);
  });
});

describe('corpoDaAvaliacao: as respostas como o servidor as mescla ao gravado', () => {
  it('leva as respostas da tela e as ofertas escolhidas', () => {
    const ofertas = { ofertaCursoId: 'oferta-1', ofertaCursoSegundaOpcaoId: 'oferta-2' };

    const corpo = corpoDaAvaliacao(inscricao(), { respostas: { NOME: 'Fernanda' } }, ofertas);

    expect(corpo).toEqual({ respostas: { NOME: 'Fernanda' }, grupos: {}, ...ofertas });
  });

  it('a resposta gravada que o candidato apagou vai como nula', () => {
    const gravada = inscricao({ respostas: { NOME: 'Fernanda', TELEFONE: '(94) 99999-0000' } });

    const corpo = corpoDaAvaliacao(gravada, { respostas: { NOME: 'Fernanda' } }, SEM_OFERTAS);

    expect(corpo.respostas).toEqual({ NOME: 'Fernanda', TELEFONE: null });
  });

  it('a simulação sem respostas apaga todas as gravadas', () => {
    const gravada = inscricao({ respostas: { NOME: 'Fernanda' } });

    expect(corpoDaAvaliacao(gravada, {}, SEM_OFERTAS).respostas).toEqual({ NOME: null });
  });

  it('o nome social só vai quando o candidato escolhe usá-lo', () => {
    const respostas = { NOME_SOCIAL: 'Fernanda', DESEJA_NOME_SOCIAL: true };

    const corpo = corpoDaAvaliacao(inscricao(), { respostas }, SEM_OFERTAS);

    expect(corpo.respostas).toEqual(respostas);
  });

  it('com a recusa do nome social, a resposta vai nula', () => {
    const respostas = { NOME_SOCIAL: 'Fernanda', DESEJA_NOME_SOCIAL: false };

    const corpo = corpoDaAvaliacao(inscricao(), { respostas }, SEM_OFERTAS);

    expect(corpo.respostas).toEqual({ NOME_SOCIAL: null, DESEJA_NOME_SOCIAL: false });
  });

  it('sem a escolha de usar o nome social, a resposta vai nula', () => {
    const corpo = corpoDaAvaliacao(
      inscricao(),
      { respostas: { NOME_SOCIAL: 'Fernanda' } },
      SEM_OFERTAS,
    );

    expect(corpo.respostas).toEqual({ NOME_SOCIAL: null });
  });

  it('sem o dado do nome social na tela, nenhuma resposta dele é criada', () => {
    const corpo = corpoDaAvaliacao(inscricao(), { respostas: { NOME: 'Fernanda' } }, SEM_OFERTAS);

    expect(corpo.respostas).not.toHaveProperty('NOME_SOCIAL');
  });
});

describe('corpoDaAvaliacao: as ocorrências dos grupos', () => {
  const ocorrencia = { id: 'ocorrencia-1', respostas: { CURSO: 'Direito' } };

  it('leva as ocorrências do grupo da tela com o id e as respostas de cada uma', () => {
    const grupos = { FORMACAO: [ocorrencia, { id: 'ocorrencia-2' }] };

    const corpo = corpoDaAvaliacao(inscricao(), { grupos }, SEM_OFERTAS);

    expect(corpo.grupos).toEqual({
      FORMACAO: [ocorrencia, { id: 'ocorrencia-2', respostas: {} }],
    });
  });

  it('envia apenas as respostas, sem os valores calculados na avaliação', () => {
    const respostas = { DATA_NASCIMENTO_MEMBRO_FAMILIA: '2009-03-10' };
    const simulacao = {
      grupos: { FAMILIA: [{ id: 'f1', respostas }] },
      datasDeReferenciaDosDados: [{ dado: 'IDADE_MEMBRO_FAMILIA', data: '2027-03-10' }],
    };
    const corpo = corpoDaAvaliacao(inscricao(), simulacao, SEM_OFERTAS);
    const envio = corpoDaGravacao(corpo, new Map(), []);
    expect(envio.grupos).toEqual({ FAMILIA: [{ id: 'f1', respostas }] });
    expect(JSON.stringify(envio)).not.toMatch(/IDADE_MEMBRO_FAMILIA|MAIOR_IDADE_MEMBRO_FAMILIA/);
  });

  it('o grupo da tela sem ocorrências vai como lista vazia', () => {
    const corpo = corpoDaAvaliacao(inscricao(), { grupos: { FORMACAO: null } }, SEM_OFERTAS);

    expect(corpo.grupos).toEqual({ FORMACAO: [] });
  });

  it('o grupo gravado que o candidato removeu vai como lista vazia', () => {
    const gravada = inscricao({ grupos: { FORMACAO: [ocorrencia] } });

    const corpo = corpoDaAvaliacao(gravada, { grupos: { OUTRO: [ocorrencia] } }, SEM_OFERTAS);

    expect(corpo.grupos).toEqual({ OUTRO: [ocorrencia], FORMACAO: [] });
  });

  it('o grupo gravado que a tela mantém não é esvaziado', () => {
    const gravada = inscricao({ grupos: { FORMACAO: [ocorrencia] } });

    const corpo = corpoDaAvaliacao(gravada, { grupos: { FORMACAO: [ocorrencia] } }, SEM_OFERTAS);

    expect(corpo.grupos).toEqual({ FORMACAO: [ocorrencia] });
  });
});

describe('corpoDaGravacao: o corpo do salvar e do envio', () => {
  const termos = FORMULARIO_DE_INSCRICAO_MOCK.formulario.termos;
  const formularios = [FORMULARIO_DE_INSCRICAO_MOCK];
  const aceitos = (...codigos: string[]) => new Map([['INSCRICAO', codigos]]);
  const corpo = corpoDaAvaliacao(inscricao(), {}, SEM_OFERTAS);

  it.each([{ edicoes: ['2024'] }, { edicoes: ['2024', '2025'] }])(
    'mantém as edições como lista',
    ({ edicoes }) => {
      const avaliacao = corpoDaAvaliacao(
        inscricao(),
        { respostas: { EDICOES_DO_ENEM: edicoes } },
        SEM_OFERTAS,
      );

      expect(corpoDaGravacao(avaliacao, aceitos(), formularios).respostas).toEqual({
        EDICOES_DO_ENEM: edicoes,
      });
    },
  );

  it('leva o aceite com o código do formulário, a versão e o hash que ele publica', () => {
    const request = corpoDaGravacao(corpo, aceitos('VERACIDADE'), formularios);

    expect(request.aceites).toEqual([
      {
        formularioCodigo: 'INSCRICAO',
        codigo: 'VERACIDADE',
        versaoId: termos[0].versaoId,
        hashVersao: termos[0].conteudo.hashVersao,
      },
    ]);
  });

  it('o termo que o formulário não publica não vira aceite', () => {
    expect(corpoDaGravacao(corpo, aceitos('DESCONHECIDO'), formularios).aceites).toEqual([]);
  });

  it('sem curso escolhido, a oferta vai nula e não ausente', () => {
    const semOferta = { ...corpo, ofertaCursoId: undefined };

    expect(corpoDaGravacao(semOferta, aceitos(), formularios).ofertaCursoId).toBeNull();
  });

  it('mantém as respostas e os grupos do corpo da avaliação', () => {
    const comRespostas = corpoDaAvaliacao(
      inscricao(),
      { respostas: { NOME: 'Fernanda' } },
      {
        ofertaCursoId: 'oferta-1',
        ofertaCursoSegundaOpcaoId: null,
      },
    );

    expect(corpoDaGravacao(comRespostas, aceitos(), formularios)).toMatchObject(comRespostas);
  });
});

describe('mesmoConteudoGravado: o que só o candidato grava', () => {
  it('ignora a ordem das chaves nas respostas, nos grupos e nos aceites', () => {
    const enviada = inscricao({
      respostas: { NOME: 'Fernanda', ENDERECO: { rua: 'Um', bairro: 'Centro' } },
      grupos: { FAMILIA: [{ id: 'um', respostas: { NOME: 'Ana', IDADE: 20 } }], OUTRO: [] },
      aceites: [
        { versaoId: 'v1', hashVersao: 'h1', formularioCodigo: 'INSCRICAO', codigo: 'TERMO' },
      ],
    });
    const lida = inscricao({
      respostas: { ENDERECO: { bairro: 'Centro', rua: 'Um' }, NOME: 'Fernanda' },
      grupos: { OUTRO: [], FAMILIA: [{ respostas: { IDADE: 20, NOME: 'Ana' }, id: 'um' }] },
      aceites: [
        { codigo: 'TERMO', formularioCodigo: 'INSCRICAO', hashVersao: 'h1', versaoId: 'v1' },
      ],
    });
    expect(mesmoConteudoGravado(enviada, lida)).toBe(true);
  });

  it('considera a ordem das ocorrências de um grupo', () => {
    const primeira = { id: 'um', respostas: { NOME: 'Ana' } };
    const segunda = { id: 'dois', respostas: { NOME: 'Bia' } };
    const enviada = inscricao({ grupos: { FAMILIA: [primeira, segunda] } });
    const lida = inscricao({ grupos: { FAMILIA: [segunda, primeira] } });
    expect(mesmoConteudoGravado(enviada, lida)).toBe(false);
  });

  it('identifica um valor diferente dentro de um grupo', () => {
    const enviada = inscricao({ grupos: { FAMILIA: [{ id: 'um', respostas: { IDADE: 20 } }] } });
    const lida = inscricao({ grupos: { FAMILIA: [{ id: 'um', respostas: { IDADE: 21 } }] } });
    expect(mesmoConteudoGravado(enviada, lida)).toBe(false);
  });

  it('é o mesmo quando só muda o que o envio de documento muda', () => {
    const a = inscricao({ respostas: { NOME: 'Fernanda' }, eTag: '"1"' });
    const b = inscricao({ respostas: { NOME: 'Fernanda' }, eTag: '"2"' });

    expect(mesmoConteudoGravado(a, b)).toBe(true);
  });

  it.each([
    ['as respostas', { respostas: { NOME: 'Outra' } }],
    [
      'a situação',
      { situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Situação de teste' } },
    ],
    ['a oferta de curso', { ofertaCursoId: 'oferta-1' }],
    [
      'os aceites',
      {
        aceites: [
          { formularioCodigo: 'INSCRICAO', codigo: 'VERACIDADE', versaoId: 'v1', hashVersao: 'h1' },
        ],
      },
    ],
  ])('muda quando muda %s', (_, mudanca) => {
    const a = inscricao({ respostas: { NOME: 'Fernanda' } });

    expect(mesmoConteudoGravado(a, inscricao({ ...a, ...mudanca }))).toBe(false);
  });
});

describe('confirmacaoDaGravacao: o que o leitor de tela ouve', () => {
  it('o rascunho gravado é confirmado como salvo', () => {
    expect(confirmacaoDaGravacao(inscricao())).toBe('Rascunho salvo.');
  });

  it('a inscrição enviada é confirmada com o número', () => {
    const enviada = inscricao({
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Situação de teste' },
      numeroInscricao: '2027-000001',
    });

    expect(confirmacaoDaGravacao(enviada)).toBe('Inscrição enviada. Número 2027-000001.');
  });

  it('a inscrição enviada sem número ainda é confirmada', () => {
    expect(
      confirmacaoDaGravacao(
        inscricao({
          situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Situação de teste' },
        }),
      ),
    ).toBe('Inscrição enviada.');
  });
});
