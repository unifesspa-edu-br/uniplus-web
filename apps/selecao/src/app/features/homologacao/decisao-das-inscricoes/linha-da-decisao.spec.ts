import type { ItemDaApuracaoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { linhaDaDecisao } from './linha-da-decisao';

const item: ItemDaApuracaoDto = {
  inscricaoId: 'id-ficticio',
  numeroInscricao: '2027000123',
  sugestao: { codigo: 'DEFERIR', rotulo: 'Sugere deferir' },
};
describe('linha da decisão', () => {
  it('usa a sugestão da API e não expõe dados adicionais', () => {
    const linha = linhaDaDecisao({
      ...item,
      nome: 'Nome fictício',
      cpf: 'CPF fictício',
    } as ItemDaApuracaoDto);
    expect(linha.inscricao).toEqual({
      id: 'id-ficticio',
      referencia: 'CTICIO',
      numero: '2027000123',
      nome: null,
    });
    expect(JSON.stringify(linha)).not.toContain('Nome fictício');
    expect(JSON.stringify(linha)).not.toContain('CPF fictício');
    expect(linha).toMatchObject({
      podeDeferir: true,
      situacaoDaSugestao: 'deferir',
      rotuloDaSugestao: 'Sugere deferir',
      explicacaoDoBloqueio: null,
      nomeAcessivel: 'inscrição 2027000123',
    });
  });
  it('bloqueia quando não sugere deferir', () => {
    expect(
      linhaDaDecisao({
        ...item,
        sugestao: { codigo: 'NAO_DEFERIR', rotulo: 'Não sugere deferir' },
      }),
    ).toMatchObject({
      situacaoDaSugestao: 'nao-deferir',
      podeDeferir: false,
      explicacaoDoBloqueio: 'A apuração não sugere deferir esta inscrição.',
    });
  });
  it('trata recusa e número ausente', () => {
    const linha = linhaDaDecisao({
      inscricaoId: 'i',
      apuracaoRecusada: { codigo: 'X', rotulo: 'Falha fictícia' },
    });
    expect(linha).toMatchObject({
      inscricao: { numero: null, nome: null },
      nomeAcessivel: 'inscrição sem número, código I',
      situacaoDaSugestao: 'sem-sugestao',
      rotuloDaSugestao: 'Apuração não concluída',
      podeDeferir: false,
      explicacaoDoBloqueio:
        'A apuração desta inscrição não pôde ser concluída: Falha fictícia. Só é possível indeferir.',
    });
  });
  it('prioriza recusa sobre sugestão de deferimento', () => {
    expect(
      linhaDaDecisao({
        ...item,
        apuracaoRecusada: { codigo: 'X', rotulo: 'Falha fictícia' },
      }),
    ).toMatchObject({
      podeDeferir: false,
      explicacaoDoBloqueio:
        'A apuração desta inscrição não pôde ser concluída: Falha fictícia. Só é possível indeferir.',
    });
  });
  it('mantém ordem, edição, partes e alternativas', () => {
    const condicao = {
      posicao: 1,
      tipo: 'X',
      edicaoDoExame: 2025,
      situacao: { codigo: 'C', rotulo: 'Cumprida' },
      evidencia: {
        forma: { codigo: 'X', rotulo: 'Há resultado no retorno do INEP' },
        partesRecebidas: 1,
        totalDePartes: 2,
      },
    };
    const linha = linhaDaDecisao({
      ...item,
      alternativas: [
        { posicao: 1, condicoes: [condicao] },
        { posicao: 2, condicoes: [{ ...condicao, edicaoDoExame: null }] },
      ],
    });
    expect(linha.evidencia).toEqual([
      'Alternativa 1 — Edição 2025: Há resultado no retorno do INEP (Cumprida) (partes recebidas 1 de 2)',
      'Alternativa 2 — Há resultado no retorno do INEP (Cumprida) (partes recebidas 1 de 2)',
    ]);
  });
  it('projeta o parecer vigente', () => {
    expect(
      linhaDaDecisao({
        ...item,
        parecerVigente: { resultado: 'INDEFERIDA', motivoId: 'm', decididoEm: 'data' },
      }).parecerVigente,
    ).toEqual({ rotulo: 'Indeferida', decididoEm: 'data' });
  });
  it('mantém parecer vigente em apuração recusada', () => {
    expect(
      linhaDaDecisao({
        ...item,
        apuracaoRecusada: { codigo: 'X', rotulo: 'Falha' },
        parecerVigente: { resultado: 'INDEFERIDA', motivoId: 'm', decididoEm: 'data' },
      }).parecerVigente,
    ).toEqual({ rotulo: 'Indeferida', decididoEm: 'data' });
  });
});
