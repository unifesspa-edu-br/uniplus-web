import { describe, expect, it } from 'vitest';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import { recusasDasBancasNoDocumento } from './recusas-das-bancas-no-documento';
import { destinoDaRecusa, recusasDoDestino } from './destino-do-campo-da-banca';

describe('destino do campo da banca', () => {
  it.each([
    ['tipoBancaCodigo', 'tipo'],
    ['tipoBancaId', 'tipo'],
    ['formaDaSessao', 'forma'],
    ['declaracaoDeParticipacao/liberacao', 'liberacao'],
    ['consequenciaDaAusencia', 'consequencia'],
    ['limiteDeCadastrosPorAvaliador', 'limite'],
    ['formaDeAtribuicaoAosAvaliadores', 'atribuicao'],
    ['modalidadesDaConvocacao', 'modalidades'],
    ['modalidadesDaConvocacao/0', 'modalidades'],
    ['regraDeDeliberacao/faixaDeIntegrantes', 'composicao'],
    ['regraDeDeliberacao/integrantes', 'composicao'],
    ['regraDeDeliberacao/suplentes', 'deliberacao-suplentes'],
    ['regraDeDeliberacao/modo', 'deliberacao-modo'],
    ['regraDeDeliberacao/quorum', 'deliberacao-quorum'],
    ['regraDeDeliberacao/criterio', 'deliberacao-criterio'],
    ['regraDeDeliberacao/encerramento', 'deliberacao-encerramento'],
    ['regraDeDeliberacao/desempate', 'deliberacao-desempate'],
    ['regraDeDeliberacao/semUnanimidade', 'deliberacao-semUnanimidade'],
    ['categoriasDocumentoCodigos', 'banca'],
    ['chave', 'banca'],
    ['id', 'banca'],
    ['', 'banca'],
  ])('encaminha %s em fase e etapa', (campo, destino) => {
    for (const banca of ['/etapas/0/bancas/0', '/cronograma/fases/0/bancasRequeridas/0']) {
      expect(destinoDaRecusa(`${banca}${campo ? `/${campo}` : ''}`)).toBe(destino);
    }
  });
});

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
      recusasDoDestino(porBanca.get('banca') ?? [], 'tipo').map((recusa) => recusa.mensagem),
    ).toEqual(['Primeira', 'Segunda', 'Terceira']);
  });
});
