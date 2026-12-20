import { primeiroMotivoAtivo } from '../../shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';
import { afterEach, describe, expect, it } from 'vitest';
import { ID_AVALIACAO, ID_INSCRICAO, ID_RESULTADO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Motivos dos botões das fases', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  afterEach(() => tela.nativo.remove());

  function abrir(): void {
    tela.comFases(ID_INSCRICAO, ID_AVALIACAO, ID_RESULTADO);
    tela.expansao.alternarFase(1);
    tela.detectar();
  }

  function botao(seletor: string): HTMLButtonElement {
    const elemento = tela.nativo.querySelector<HTMLButtonElement>(seletor);
    if (!elemento) throw new Error(`Botão ausente: ${seletor}`);
    return elemento;
  }

  function bloquear(): void {
    tela.motivoAtual.set('motivo-da-acao-em-andamento');
    tela.store.salvando.set(true);
    tela.detectar();
  }

  it('explica a indisponibilidade com o motivo da página', () => {
    abrir();
    bloquear();
    for (const seletor of [
      '#cr-fase-subir-1',
      '#cr-fase-descer-1',
      'button[aria-label="Remover Avaliação"]',
      '.acao-de-etapa',
    ]) {
      const elemento = botao(seletor);
      expect(elemento.getAttribute('aria-disabled')).toBe('true');
      expect(elemento.hasAttribute('disabled')).toBe(false);
      expect(elemento.getAttribute('aria-describedby')).toContain('motivo-da-acao-em-andamento');
    }
  });

  it('acompanha a razão de edição parada do cronograma', () => {
    abrir();
    tela.store.salvando.set(true);
    for (const motivo of ['primeiro-motivo', 'outro-motivo']) {
      tela.motivoAtual.set(motivo);
      tela.detectar();
      expect(botao('#cr-fase-subir-1').getAttribute('aria-describedby')).toBe(
        primeiroMotivoAtivo([tela.cronograma.razaoDeEdicaoParada]),
      );
    }
  });

  it('mantém os movimentos indisponíveis sem motivo da página', () => {
    abrir();
    tela.motivoAtual.set(null);
    tela.store.salvando.set(true);
    tela.detectar();
    for (const seletor of ['#cr-fase-subir-0', '#cr-fase-descer-2']) {
      expect(botao(seletor).getAttribute('aria-disabled')).toBe('true');
      expect(botao(seletor).getAttribute('aria-describedby')).toBeNull();
    }
  });

  it('recusa as ações quando a edição está parada', () => {
    abrir();
    tela.comEtapasEmFases(['AVALIACAO']);
    tela.detectar();
    bloquear();
    const fases = tela.cronograma.linhaDoTempo().map((item) => item.grupo);
    const etapas = tela.cronograma.etapas.length;
    for (const seletor of [
      '#cr-fase-subir-1',
      '#cr-fase-descer-1',
      'button[aria-label="Remover Avaliação"]',
      '.acao-de-etapa',
    ]) {
      botao(seletor).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
    expect(tela.expansao.remocaoAConfirmar()).toBeNull();
    expect(tela.cronograma.linhaDoTempo().map((item) => item.grupo)).toEqual(fases);
    expect(tela.cronograma.etapas.length).toBe(etapas);
  });

  it('não muda a ordem das fases ao subir a primeira nem ao descer a última', () => {
    abrir();
    const codigos = tela.cronograma.linhaDoTempo().map((item) => item.grupo.controls.codigo.value);
    botao('#cr-fase-subir-0').click();
    botao('#cr-fase-descer-2').click();
    expect(tela.cronograma.linhaDoTempo().map((item) => item.grupo.controls.codigo.value)).toEqual(
      codigos,
    );
  });

  it.each(['#cr-fase-subir-0', '#cr-fase-descer-2'])(
    'mantém o aviso ao acionar %s na ponta',
    (seletor) => {
      abrir();
      tela.cronograma.fases.at(1).controls.noMesmoMomentoDaAnterior.setValue(true);
      tela.cronograma.sequencia.mover(1, -1);
      tela.detectar();
      const ordem = tela.cronograma.linhaDoTempo().map((item) => item.grupo);
      const aviso = tela.cronograma.sequencia.primeiraFaseDesmarcada();
      expect(aviso).not.toBeNull();
      botao(seletor).click();
      tela.detectar();
      expect(tela.cronograma.sequencia.primeiraFaseDesmarcada()).toBe(aviso);
      expect(tela.cronograma.linhaDoTempo().map((item) => item.grupo)).toEqual(ordem);
    },
  );

  it('mantém o foco ao tentar subir a primeira fase', async () => {
    abrir();
    document.body.appendChild(tela.nativo);
    const elemento = botao('#cr-fase-subir-0');
    elemento.focus();
    elemento.click();
    tela.detectar();
    await tela.proximoPasso();
    expect(document.activeElement).toBe(elemento);
  });

  it('explica os limites da linha do tempo', () => {
    abrir();
    for (const [seletor, texto] of [
      ['#cr-fase-subir-0', 'Esta já é a primeira fase da linha do tempo.'],
      ['#cr-fase-descer-2', 'Esta já é a última fase da linha do tempo.'],
    ]) {
      const elemento = botao(seletor);
      expect(elemento.getAttribute('aria-disabled')).toBe('true');
      const id = elemento.getAttribute('aria-describedby');
      expect(id).toBeTruthy();
      expect(tela.nativo.querySelector(`#${id}`)?.textContent?.trim()).toBe(texto);
    }
    expect(botao('#cr-fase-subir-1').getAttribute('aria-disabled')).not.toBe('true');
    expect(botao('#cr-fase-descer-1').getAttribute('aria-disabled')).not.toBe('true');
  });
});
