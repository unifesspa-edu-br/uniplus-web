import { describe, expect, it } from 'vitest';
import { ID_AVALIACAO, ID_INSCRICAO, ID_RESULTADO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Associação dos motivos de movimento', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  it.each(['fase', 'etapa'] as const)('associa os motivos dos movimentos de %s', (entidade) => {
    tela.comFases(ID_INSCRICAO, ID_AVALIACAO, ID_RESULTADO);
    tela.comEtapasEmFases(['AVALIACAO', 'AVALIACAO', 'AVALIACAO']);
    tela.expansao.alternarFase(1);
    tela.detectar();
    const cabecalhos = tela.nativo.querySelectorAll(`sel-cabecalho-da-${entidade}`);
    expect(cabecalhos.length).toBe(3);
    for (const [posicao, acao, sentido] of [
      [0, 'Subir', 'subir'],
      [2, 'Descer', 'descer'],
    ] as const) {
      const botao = cabecalhos[posicao].querySelector(`button[aria-label^="${acao} "]`);
      const id = `cr-${entidade}-${sentido}-motivo-${posicao}`;
      expect(botao?.getAttribute('aria-describedby')).toBe(id);
      expect(tela.nativo.querySelector(`[id="${id}"]`)?.id).toBe(id);
    }
    for (const acao of ['Subir', 'Descer']) {
      expect(
        cabecalhos[1]
          .querySelector(`button[aria-label^="${acao} "]`)
          ?.getAttribute('aria-describedby'),
      ).toBeNull();
    }
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-acao-em-andamento';
    tela.nativo.appendChild(aviso);
    tela.motivoAtual.set(aviso.id);
    tela.store.salvando.set(true);
    tela.detectar();
    for (const cabecalho of cabecalhos) {
      for (const acao of ['Subir', 'Descer']) {
        const id = cabecalho
          .querySelector(`button[aria-label^="${acao} "]`)
          ?.getAttribute('aria-describedby');
        expect(id).toBe(aviso.id);
        expect(tela.nativo.querySelector(`[id="${id}"]`)).toBe(aviso);
      }
    }
  });
});
