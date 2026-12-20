import { primeiroMotivoAtivo } from '../../shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';
import { describe, expect, it } from 'vitest';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Motivos dos botões das etapas', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function abrir(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO', 'AVALIACAO', 'AVALIACAO']);
    tela.expansao.alternarFase(0);
    tela.detectar();
  }

  function botao(posicao: number, acao: string): HTMLButtonElement {
    const elemento = tela.nativo
      .querySelectorAll('sel-cabecalho-da-etapa')
      [posicao]?.querySelector<HTMLButtonElement>(`button[aria-label^="${acao} "]`);
    if (!elemento) throw new Error(`Botão ausente: ${acao} ${posicao}`);
    return elemento;
  }

  it('explica e recusa as ações quando a edição está parada', () => {
    abrir();
    tela.motivoAtual.set('motivo-da-acao-em-andamento');
    tela.store.salvando.set(true);
    tela.detectar();
    const etapas = [...tela.cronograma.etapas.controls];
    for (const acao of ['Subir', 'Descer', 'Remover']) {
      const elemento = botao(1, acao);
      expect(elemento.getAttribute('aria-disabled')).toBe('true');
      expect(elemento.hasAttribute('disabled')).toBe(false);
      expect(elemento.getAttribute('aria-describedby')).toContain('motivo-da-acao-em-andamento');
      elemento.click();
    }
    expect(tela.cronograma.etapas.controls).toEqual(etapas);
  });

  it('acompanha a razão de edição parada do cronograma', () => {
    abrir();
    tela.store.salvando.set(true);
    for (const motivo of ['primeiro-motivo', 'outro-motivo']) {
      tela.motivoAtual.set(motivo);
      tela.detectar();
      expect(botao(1, 'Subir').getAttribute('aria-describedby')).toBe(
        primeiroMotivoAtivo([tela.cronograma.razaoDeEdicaoParada]),
      );
    }
  });

  it('mantém os movimentos indisponíveis sem motivo da página', () => {
    abrir();
    tela.motivoAtual.set(null);
    tela.store.salvando.set(true);
    tela.detectar();
    for (const [posicao, acao] of [
      [0, 'Subir'],
      [2, 'Descer'],
    ] as const) {
      expect(botao(posicao, acao).getAttribute('aria-disabled')).toBe('true');
      expect(botao(posicao, acao).getAttribute('aria-describedby')).toBeNull();
    }
  });

  it('explica os limites do processo e mantém disponíveis as ações do meio', () => {
    abrir();
    for (const [posicao, acao, texto] of [
      [0, 'Subir', 'Esta já é a primeira etapa do processo.'],
      [2, 'Descer', 'Esta já é a última etapa do processo.'],
    ] as const) {
      const elemento = botao(posicao, acao);
      expect(elemento.getAttribute('aria-disabled')).toBe('true');
      const id = elemento.getAttribute('aria-describedby');
      expect(id).toBeTruthy();
      expect(tela.nativo.querySelector(`#${id}`)?.textContent?.trim()).toBe(texto);
    }
    for (const acao of ['Subir', 'Descer', 'Remover']) {
      expect(botao(1, acao).hasAttribute('aria-disabled')).toBe(false);
    }
  });

  it('move uma etapa disponível e recusa subir a primeira', () => {
    abrir();
    const etapas = [...tela.cronograma.etapas.controls];
    botao(0, 'Subir').click();
    botao(2, 'Descer').click();
    expect(tela.cronograma.etapas.controls).toEqual(etapas);
    botao(1, 'Subir').click();
    expect(tela.cronograma.etapas.controls).toEqual([etapas[1], etapas[0], etapas[2]]);
  });

  it('usa ids únicos nos cabeçalhos das etapas', () => {
    abrir();
    const ids = Array.from(
      tela.nativo.querySelectorAll('sel-cabecalho-da-etapa [id]'),
      (item) => item.id,
    );
    expect(new Set(ids).size).toBe(ids.length);
  });
});
