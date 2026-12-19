import type { ItemDaApuracaoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { linhaDaDecisao } from './linha-da-decisao';

const item: ItemDaApuracaoDto = {
  inscricaoId: 'id-ficticio',
  numeroInscricao: '2027000123',
  sugestao: {
    codigo: 'DEFERIR' as NonNullable<ItemDaApuracaoDto['sugestao']>['codigo'],
    rotulo: 'Sugere deferir',
  },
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
        sugestao: {
          codigo: 'NAO_DEFERIR' as NonNullable<ItemDaApuracaoDto['sugestao']>['codigo'],
          rotulo: 'Não sugere deferir',
        },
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
      apuracaoRecusada: {
        codigo: 'ENQUADRAMENTO_INDISPONIVEL' as NonNullable<
          ItemDaApuracaoDto['apuracaoRecusada']
        >['codigo'],
        rotulo: 'Falha fictícia',
      },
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
        apuracaoRecusada: {
          codigo: 'ENQUADRAMENTO_INDISPONIVEL' as NonNullable<
            ItemDaApuracaoDto['apuracaoRecusada']
          >['codigo'],
          rotulo: 'Falha fictícia',
        },
      }),
    ).toMatchObject({
      podeDeferir: false,
      explicacaoDoBloqueio:
        'A apuração desta inscrição não pôde ser concluída: Falha fictícia. Só é possível indeferir.',
    });
  });
  it('mantém ordem, edição, partes e alternativas', () => {
    const condicao: NonNullable<
      NonNullable<ItemDaApuracaoDto['alternativas']>[number]['condicoes']
    >[number] = {
      posicao: 1,
      tipo: 'X',
      edicaoDoExame: 2025,
      situacao: {
        codigo: 'CUMPRIDA' as NonNullable<
          NonNullable<ItemDaApuracaoDto['alternativas']>[number]['condicoes']
        >[number]['situacao']['codigo'],
        rotulo: 'Cumprida',
      },
      evidencia: {
        forma: {
          codigo: 'COM_RESULTADO' as NonNullable<
            NonNullable<ItemDaApuracaoDto['alternativas']>[number]['condicoes']
          >[number]['evidencia']['forma']['codigo'],
          rotulo: 'Há resultado no retorno do INEP',
        },
        partesRecebidas: 1,
        totalDePartes: 2,
      },
    };
    const linha = linhaDaDecisao({
      ...item,
      alternativas: [
        { posicao: 1, condicoes: [condicao] },
        { posicao: 2, condicoes: [{ ...condicao, edicaoDoExame: 2024 }] },
      ],
    });
    expect(linha.evidencia).toEqual([
      'Alternativa 1 — Edição 2025: Há resultado no retorno do INEP (Cumprida) (partes recebidas 1 de 2)',
      'Alternativa 2 — Edição 2024: Há resultado no retorno do INEP (Cumprida) (partes recebidas 1 de 2)',
    ]);
  });
  it('projeta o parecer vigente', () => {
    expect(
      linhaDaDecisao({
        ...item,
        parecerVigente: {
          resultado: {
            codigo: 'INDEFERIDA' as NonNullable<
              NonNullable<ItemDaApuracaoDto['parecerVigente']>['resultado']
            >['codigo'],
            rotulo: 'Rótulo recebido',
          },
          motivoId: 'm',
          decididoEm: 'data',
        },
      }).parecerVigente,
    ).toEqual({ rotulo: 'Rótulo recebido', decididoEm: 'data' });
  });
  it('mantém parecer vigente em apuração recusada', () => {
    expect(
      linhaDaDecisao({
        ...item,
        apuracaoRecusada: {
          codigo: 'ENQUADRAMENTO_INDISPONIVEL' as NonNullable<
            ItemDaApuracaoDto['apuracaoRecusada']
          >['codigo'],
          rotulo: 'Falha',
        },
        parecerVigente: {
          resultado: {
            codigo: 'INDEFERIDA' as NonNullable<
              NonNullable<ItemDaApuracaoDto['parecerVigente']>['resultado']
            >['codigo'],
            rotulo: 'Rótulo recebido',
          },
          motivoId: 'm',
          decididoEm: 'data',
        },
      }).parecerVigente,
    ).toEqual({ rotulo: 'Rótulo recebido', decididoEm: 'data' });
  });
});
