import { describe, expect, it } from 'vitest';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import { recusasDasBancasNoDocumento } from './recusas-das-bancas-no-documento';
import { recusasDoTipoDaBanca } from './recusas-do-tipo-da-banca';

function recusasNaOrdemDaResposta() {
  return recusasDoProblema({
    code: 'falha',
    title: 'Falha',
    status: 422,
    type: 'about:blank',
    traceId: '',
    errors: ['Primeira', 'Segunda', 'Terceira'].map((message) => ({
      field: '/etapas/0/bancas/0/tipoBancaCodigo',
      code: 'banca.papel_incompativel_com_etapa_de_conferencia',
      message,
    })),
  }).deCampo;
}

describe('recusas do tipo da banca', () => {
  it('mostra três recusas na ordem da resposta', () => {
    const documento = { etapas: [{ chave: 'etapa', bancas: [{ chave: 'banca' }] }] };
    const recusas = recusasNaOrdemDaResposta();
    const porBanca = recusasDasBancasNoDocumento(recusas, documento, 'Falha');
    expect(
      recusasDoTipoDaBanca(porBanca.get('banca') ?? []).map((recusa) => recusa.mensagem),
    ).toEqual(['Primeira', 'Segunda', 'Terceira']);
  });
});
