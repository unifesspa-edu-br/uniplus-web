import { describe, expect, it } from 'vitest';
import { problemaDaAnalise } from './analise-da-retificacao.service';
import type { ProblemDetails } from '@uniplus/shared-core/http';

const falhas = [
  [412, 'precondicao_falhou', 'versão'],
  [428, 'precondicao_requerida', 'Não foi possível conferir'],
  [400, 'precondicao_malformada', 'Não foi possível conferir'],
  [403, 'impedido_por_inscricao_no_processo', 'acesso'],
  [403, 'outra_recusa', 'acesso'],
  [404, 'nao_encontrado', 'não encontrado'],
  [422, 'transicao_invalida', 'A situação do processo não permite enviar retificação.'],
  [
    503,
    'geo_indisponivel',
    'Não foi possível conferir o endereço agora. Tente de novo em instantes.',
  ],
  [413, 'corpo_muito_grande', 'Não foi possível conferir'],
  [406, 'formato_nao_aceito', 'Não foi possível conferir'],
  [401, 'identidade_incompleta', 'Não foi possível conferir'],
] as const;

describe('falhas da análise', () => {
  it.each(falhas)('traduz %s %s pelo código', (status, codigo, mensagem) => {
    const problema: ProblemDetails = {
      type: 'about:blank',
      traceId: '',
      status,
      code: `uniplus.selecao.${codigo}`,
      title: codigo === 'geo_indisponivel' ? mensagem : 'Título fictício',
      detail: codigo === 'geo_indisponivel' ? mensagem : 'Detalhe fictício',
    };
    expect(problemaDaAnalise(problema).detail).toContain(mensagem);
  });
});
