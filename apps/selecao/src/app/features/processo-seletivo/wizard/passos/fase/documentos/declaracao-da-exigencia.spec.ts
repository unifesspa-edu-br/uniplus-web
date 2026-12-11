import { describe, expect, it } from 'vitest';
import type { ExigenciaLocalizada } from '../../../shared/exigencias/consulta-das-exigencias';
import { exigenciaNova } from '../../../shared/exigencias/exigencias-documentais';
import { declaracaoDaExigencia, identificadorDaExigencia } from './declaracoes-da-fase';

const TIPO = '01960000-0000-7000-0000-0000000000f1';
const GRUPO = {
  forma: 'QUANTIDADE_MINIMA_DE_ITENS',
  quantidadeMinima: 1,
  alternativas: 2,
} as const;

function declaracao(
  identificador: string,
  grupo: ExigenciaLocalizada['grupo'],
): ExigenciaLocalizada {
  return {
    identificadorNoRascunho: identificador,
    documento: exigenciaNova(TIPO, 'AVALIACAO'),
    grupo,
    repeticao: null,
  };
}

describe('declaracaoDaExigencia', () => {
  const emGrupo = declaracao('regra-em-grupo', GRUPO);
  const solta = declaracao('regra-solta', null);
  const outraSolta = declaracao('outra-solta', null);

  it('prefere o identificador igual ao pedido', () => {
    expect(declaracaoDaExigencia([solta, outraSolta, emGrupo], 'outra-solta')).toBe(outraSolta);
    expect(declaracaoDaExigencia([solta, emGrupo], 'regra-em-grupo')).toBe(emGrupo);
  });

  it('chamada pelo tipo, escolhe a solta antes da que compõe um grupo', () => {
    expect(declaracaoDaExigencia([emGrupo, solta], TIPO)).toBe(solta);
    expect(identificadorDaExigencia([emGrupo, solta], TIPO)).toBe('regra-solta');
  });

  it('chamada pelo tipo, sem exigência solta, usa a do grupo', () => {
    expect(declaracaoDaExigencia([emGrupo], TIPO)).toBe(emGrupo);
  });

  it('sem declaração correspondente, mantém o que a tela chamou', () => {
    expect(declaracaoDaExigencia([], TIPO)).toBeUndefined();
    expect(identificadorDaExigencia([], TIPO)).toBe(TIPO);
  });
});
