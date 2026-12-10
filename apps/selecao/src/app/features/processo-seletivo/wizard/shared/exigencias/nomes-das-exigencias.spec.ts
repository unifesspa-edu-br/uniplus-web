import { describe, expect, it } from 'vitest';
import { exigenciasLocalizadasDaFase } from './consulta-das-exigencias';
import { exigencia, rascunho } from './exigencias.testing';
import { nomesDasExigencias, sufixoDaPosicao } from './nomes-das-exigencias';

describe('nomes das exigências', () => {
  it('numera por tipo e identificador apenas quando há repetição', () => {
    const regras = rascunho(exigencia(), exigencia(), exigencia({ tipoDocumentoId: 'outro' }));
    const declaracoes = exigenciasLocalizadasDaFase(regras, 'HABILITACAO');
    const nomes = nomesDasExigencias(declaracoes, (id) =>
      id === declaracoes[2].identificadorNoRascunho ? 'Outro' : 'Documento',
    );
    expect(declaracoes.map((item) => nomes.get(item.identificadorNoRascunho))).toEqual([
      'Documento (1º de 2)',
      'Documento (2º de 2)',
      'Outro',
    ]);
  });

  it('não numera posição ausente nem item único', () => {
    expect(sufixoDaPosicao(-1, 2)).toBe('');
    expect(sufixoDaPosicao(0, 1)).toBe('');
  });
});
