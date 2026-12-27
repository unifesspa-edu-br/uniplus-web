import { describe, expect, it, vi } from 'vitest';
import type { RecursoDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { prazoNaLista } from './prazo-na-lista';
import { CLASSIFICACAO } from './recurso.testing';

const prazo = {
  prazoDeRecursoId: 'prazo',
  resultado: {
    tipoCodigo: 'CLASSIFICACAO',
    tipoNome: 'Classificação',
    ciclo: null,
    publicadoEm: '2027-01-26T21:00:00Z',
  },
  prazo: {
    inicioDaAdmissao: '2027-01-26T21:00:00Z',
    inicioDaContagem: '2027-01-26T21:00:00Z',
    encerraEm: '2027-01-29T03:00:00Z',
  },
  decisoesContestaveis: [{ ...CLASSIFICACAO, descricao: 'Nota', lugar: 'Resultado' }],
  recurso: null,
  impedimento: null,
  podeApresentar: true,
  podeAlterar: false,
} satisfies RecursoDaInscricaoDto;

describe('prazoNaLista', () => {
  it('apresenta resultado, datas, decisões e caminho para apresentar', () => {
    expect(prazoNaLista('processo', prazo)).toMatchObject({
      resultado: 'Classificação',
      publicadoEm: '26/01/2027, 18:00, horário de Belém',
      fimDoPrazo: 'antes de 00h00 de 29/01/2027 (horário de Belém)',
      decisoes: ['Nota (Resultado)'],
      enviado: 'Você ainda não enviou recurso',
      acoes: [
        { texto: 'Apresentar recurso', caminho: ['/inscricao', 'processo', 'recursos', 'prazo'] },
      ],
    });
  });

  it('oferece apresentação no instante de início informado pela API', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(prazo.prazo.inicioDaAdmissao));
      expect(prazoNaLista('processo', prazo).acoes.map((acao) => acao.texto)).toEqual([
        'Apresentar recurso',
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('mostra a versão enviada e oferece alteração sem comprovante', () => {
    const enviado = {
      ...prazo,
      podeApresentar: false,
      podeAlterar: true,
      recurso: {
        versaoAtual: 2,
        apresentadoEm: '2027-01-27T14:05:00Z',
        ultimaVersaoEm: '2027-01-27T14:05:00Z',
      },
    } as RecursoDaInscricaoDto;
    const exibido = prazoNaLista('processo', enviado);
    expect(exibido.enviado).toBe('Versão 2, enviada em 27/01/2027, 11:05, horário de Belém');
    expect(exibido.acoes.map((acao) => acao.texto)).toEqual(['Alterar recurso']);
  });

  it('informa o impedimento e não oferece ação quando não houve envio', () => {
    const bloqueado = {
      ...prazo,
      podeApresentar: false,
      impedimento: { codigo: 'prazo', mensagem: 'Prazo encerrado.' },
    } as RecursoDaInscricaoDto;
    expect(prazoNaLista('processo', bloqueado)).toMatchObject({
      impedimento: 'Prazo encerrado.',
      acoes: [],
    });
  });

  it.each([
    ['antes da divulgação', 'uniplus.selecao.recurso.resultado_ainda_nao_disponivel'],
    ['sem direito ao recurso', 'uniplus.selecao.recurso.resultado_nao_desfavoravel'],
  ])('não oferece ação %s quando a API informa o impedimento', (_situacao, codigo) => {
    const bloqueado = {
      ...prazo,
      podeApresentar: false,
      impedimento: { codigo, mensagem: 'Recurso indisponível.' },
    } satisfies RecursoDaInscricaoDto;
    expect(prazoNaLista('processo', bloqueado).acoes).toEqual([]);
  });

  it('permite consultar recurso enviado quando não pode alterar', () => {
    const enviado = {
      ...prazo,
      podeApresentar: false,
      recurso: {
        versaoAtual: 1,
        apresentadoEm: '2027-01-27T14:05:00Z',
        ultimaVersaoEm: '2027-01-27T14:05:00Z',
      },
    } as RecursoDaInscricaoDto;
    expect(prazoNaLista('processo', enviado).acoes.map((acao) => acao.texto)).toEqual([
      'Ver recurso',
    ]);
  });
});
