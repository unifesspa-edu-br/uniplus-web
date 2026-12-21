import { describe, expect, it } from 'vitest';
import { NOME_DO_CAMPO_DA_FASE } from '../fase/nome-do-campo-da-fase';
import { PRELIMINAR } from './cronograma-do-certame.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { ID_AVALIACAO, ID_INSCRICAO } from './cronograma.testing';

describe('Nomes dos campos no editor da fase', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  it.each([
    ['cr-unidade-1', 'unidadeResponsavelId'],
    ['cr-inicio-1', 'inicio'],
    ['cr-fim-1', 'fim'],
    ['cr-mesmo-momento-1', 'noMesmoMomentoDaAnterior'],
    ['fase-AVALIACAO-referencia-tipo', 'referenciaTemporalDosDados'],
    ['fase-AVALIACAO-produto-ato-0', 'atoCodigo'],
    ['fase-AVALIACAO-produto-papel-0', 'papel'],
  ] as const)('mostra no rótulo de %s o nome da tabela', (id, campo) => {
    tela.comFases(ID_INSCRICAO, ID_AVALIACAO);
    const fases = tela.store
      .draft()
      .cronograma.fases.map((fase) =>
        fase.tipoFaseId === ID_AVALIACAO ? { ...fase, produtos: [PRELIMINAR] } : fase,
      );
    tela.store.patchObjectSection('cronograma', { fases });
    tela.expansao.abrirFases([1]);
    tela.detectar();

    const rotulo = tela.nativo.querySelector(`label[for="${id}"]`);
    expect(tela.nativo.querySelector(`[id="${id}"]`)).not.toBeNull();
    if (campo === 'fim') {
      expect(rotulo?.textContent?.trim()).toMatch(/^Fim(?: \(obrigatório para publicar\))?$/);
      expect(rotulo?.textContent?.trim().startsWith(NOME_DO_CAMPO_DA_FASE[campo])).toBe(true);
    } else {
      expect(rotulo?.textContent?.trim()).toBe(NOME_DO_CAMPO_DA_FASE[campo]);
    }
  });
});
