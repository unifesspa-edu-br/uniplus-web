import { describe, expect, it } from 'vitest';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Motivo do papel sem motivo da página', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function abrir(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    tela.edicao.acrescentarProdutoNaEtapa(tela.cronograma.etapas.at(0));
    tela.expansao.alternarFase(0);
    tela.expansao.alternarEtapa(0);
    tela.expansao.alternarBloco(0, 'publica');
    tela.store.salvando.set(true);
    tela.detectar();
  }

  function papel(): HTMLSelectElement {
    const controle = tela.nativo.querySelector<HTMLSelectElement>('#cr-etapa-papel-0-0');
    if (!controle) throw new Error('Select de papel ausente');
    return controle;
  }

  it('explica a falta de ato mesmo com edição parada e motivo da página nulo', () => {
    abrir();
    expect(tela.motivoAtual()).toBeNull();
    expect(papel().disabled).toBe(true);
    expect(papel().getAttribute('aria-describedby')).toContain('cr-etapa-papel-sem-ato-0-0');
    expect(tela.nativo.querySelector('#cr-etapa-papel-sem-ato-0-0')?.textContent?.trim()).toBe(
      'Escolha o ato antes de escolher o papel.',
    );
  });

  it('explica a falta de resultado mesmo com edição parada e motivo da página nulo', () => {
    abrir();
    tela.cronograma.etapas.at(0).controls.produtos.setValue([{ atoCodigo: 'EDITAL', papel: null }]);
    tela.detectar();
    expect(tela.motivoAtual()).toBeNull();
    expect(papel().disabled).toBe(true);
    expect(papel().getAttribute('aria-describedby')).toContain('cr-etapa-papel-sem-resultado-0-0');
    expect(tela.nativo.querySelector('#cr-etapa-papel-sem-resultado-0-0')).not.toBeNull();
  });

  it('prioriza o motivo da página quando ele existe', () => {
    abrir();
    const aviso = document.createElement('span');
    aviso.id = 'motivo-da-pagina';
    tela.nativo.appendChild(aviso);
    tela.motivoAtual.set(aviso.id);
    tela.detectar();
    expect(papel().disabled).toBe(true);
    expect(papel().getAttribute('aria-describedby')?.split(' ')[0]).toBe(aviso.id);
    expect(tela.nativo.querySelector('#motivo-da-pagina')).toBe(aviso);
  });
});
