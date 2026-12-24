import { describe, expect, it } from 'vitest';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { recusasPorPosicao } from '../../parecer-da-banca/recusas-do-ato';
import { TABELA_DE_RECUSAS_DA_DECISAO, recusaDaDecisao } from './recusas-da-decisao';

const problema: ProblemDetails = { type: '', title: '', status: 422, code: '', traceId: '' };
describe('recusas da decisão', () => {
  it('contém os códigos específicos do contrato', () => {
    const codigos =
      'resultado_invalido sem_inscricoes lote_acima_do_limite inscricoes_repetidas indeferimento_em_lote texto_nao_admitido_no_deferimento texto_invalido configuracao_mudou motivo_nao_informado motivo_nao_aceito motivo_com_sentido_incompativel resultado_ja_publicado fase_anterior_nao_concluida designacao_mudou inscricao_nao_disponivel deferimento_sem_sugestao parecer_repetido conflito espera_esgotada'.split(
        ' ',
      );
    for (const codigo of codigos) expect(TABELA_DE_RECUSAS_DA_DECISAO.textos[codigo]).toBeTruthy();
  });
  it('agrupa posições e preserva a mensagem de código desconhecido', () => {
    const errors = [
      {
        field: 'inscricaoIds[3]',
        code: 'uniplus.selecao.parecer_da_inscricao.parecer_repetido',
        message: 'API',
      },
      { field: 'inscricaoIds[3]', code: 'desconhecido', message: 'Mensagem da API' },
    ];
    const recusas = recusasPorPosicao({ ...problema, errors }, TABELA_DE_RECUSAS_DA_DECISAO);
    expect(recusas.get(3)).toEqual([
      TABELA_DE_RECUSAS_DA_DECISAO.textos['parecer_repetido'],
      'Mensagem da API',
    ]);
  });
  it('só agrupa a causa que aponta uma posição da lista pedida', () => {
    const errors = ['inscricaoIds[3].id', undefined, 'convocacaoIds[1]'].map((field) => ({
      code: 'c',
      field,
      message: 'Mensagem da API',
    }));
    const tabela = TABELA_DE_RECUSAS_DA_DECISAO;
    expect(recusasPorPosicao({ ...problema, errors }, tabela).size).toBe(0);
    expect([...recusasPorPosicao({ ...problema, errors }, tabela, 'convocacaoIds').keys()]).toEqual(
      [1],
    );
  });
  it('associa a recusa ao campo do motivo', () => {
    const errors = [
      { code: 'uniplus.selecao.parecer_da_inscricao.motivo_nao_informado', message: '' },
    ];
    expect(
      recusaDaDecisao({ problema: { ...problema, errors }, incerta: false }).campos['motivoId'],
    ).toBe('Escolha o motivo do parecer.');
  });
});
