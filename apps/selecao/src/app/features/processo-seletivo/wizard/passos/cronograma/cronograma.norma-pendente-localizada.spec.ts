import { describe, expect, it } from 'vitest';
import type { ExigenciaDeDocumento } from '../../processo-seletivo.models';
import { regraDoRascunho } from '../../shared/exigencias/exigencias.testing';
import { ID_AVALIACAO, ID_INSCRICAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

const SEM_NORMA = {
  chave: null,
  tipoDocumentoId: '01960000-0000-7000-0000-0000000000d1',
  etapaChave: null,
  formularioCodigo: null,
  aplicabilidade: 'GERAL',
  obrigatorio: true,
  consequenciaIndeferimento: '',
  prazoDeEmissao: null,
  validade: null,
  formatosPermitidos: { tipo: 'qualquer' } as const,
  tamanhoMaximoBytes: null,
  condicoes: [],
  basesLegais: [],
};

const exigenciaNa = (faseCodigo: string): ExigenciaDeDocumento => ({ ...SEM_NORMA, faseCodigo });

describe('CronogramaPassoComponent: norma pendente localizada', () => {
  let conferencia: ContextoDoCronograma['conferencia'];
  let store: ContextoDoCronograma['store'];
  let detectar: ContextoDoCronograma['detectar'];
  let comFases: ContextoDoCronograma['comFases'];

  usarCronograma((tela) => {
    ({ conferencia, store, detectar, comFases } = tela);
  });

  function declarar(...fasesDasExigencias: readonly string[]): string {
    comFases(ID_INSCRICAO, ID_AVALIACAO);
    store.patchSection('documentos', {
      emTodasAsFases: [],
      regrasDeComprovacao: fasesDasExigencias.map((faseCodigo) =>
        regraDoRascunho({ forma: 'DOCUMENTO', documento: exigenciaNa(faseCodigo) }),
      ),
    });
    detectar();
    return (conferencia.validar().messages ?? []).filter((m) => m.includes('norma')).join(' | ');
  }

  it('distingue o mesmo documento em fases diferentes pelo nome da fase', () => {
    const mensagem = declarar('COLETA_INSCRICAO', 'AVALIACAO');

    expect(mensagem).toContain('da fase "Inscrição"');
    expect(mensagem).toContain('da fase "Avaliação"');
    expect(mensagem).not.toContain('º de');
  });

  it('distingue o mesmo documento na mesma fase pela posição que a lista da fase mostra', () => {
    const mensagem = declarar('AVALIACAO', 'AVALIACAO');

    expect(mensagem).toContain('(1º de 2)" da fase "Avaliação"');
    expect(mensagem).toContain('(2º de 2)" da fase "Avaliação"');
  });

  it('não traz dois itens com o mesmo texto', () => {
    const mensagem = declarar('COLETA_INSCRICAO', 'AVALIACAO', 'AVALIACAO');
    const itens = mensagem.split(': ')[1].replace(/\.$/, '').split('; ');

    expect(new Set(itens).size).toBe(itens.length);
  });
});
