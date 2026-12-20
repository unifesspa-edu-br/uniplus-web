import { describe, expect, it } from 'vitest';
import { idsRepetidos } from '../../../../processo-seletivo.page.testing';
import { acrescentarBancaNaEtapa } from '../bancas-da-etapa.testing';
import { type ContextoDoCronograma, usarCronograma } from '../cronograma-passo.testing';
import { ID_AVALIACAO, ID_BANCA_HETERO } from '../cronograma.testing';

function verificarDeliberacao(raiz: HTMLElement, idDoAviso: string): void {
  const regras = raiz.querySelectorAll('sel-regra-de-deliberacao');
  expect(regras).toHaveLength(1);
  for (const regra of regras) {
    const grupo = regra.querySelector('[role="group"]') as HTMLElement;
    expect(grupo.getAttribute('aria-describedby')).toBe(idDoAviso);
    expect(regra.closest('fieldset')?.querySelector('legend')?.textContent?.trim()).not.toBe(
      'Deliberação da banca',
    );
    for (const controle of regra.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      'input, select',
    )) {
      expect(controle.disabled).toBe(true);
    }
  }
}

describe('Motivo da indisponibilidade das bancas da etapa', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  it('repassa o motivo à lista durante o salvamento', () => {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    tela.expansao.alternarFase(0);
    tela.expansao.alternarEtapa(0);
    const etapa = tela.cronograma.etapas.at(0);
    acrescentarBancaNaEtapa(tela.edicao, etapa, ID_BANCA_HETERO);
    const aviso = document.createElement('p');
    aviso.id = 'motivo-etapa';
    aviso.textContent = 'Ação em andamento.';
    tela.nativo.appendChild(aviso);
    tela.motivoAtual.set(aviso.id);
    tela.store.salvando.set(true);
    tela.detectar();
    const campo = tela.nativo.querySelector('sel-lista-de-bancas select[id$="-tipo"]');
    const grupo = campo?.closest('[role=group]');
    const botao = grupo?.querySelector('button');
    expect(grupo?.getAttribute('aria-describedby')).toBe(aviso.id);
    expect(botao?.textContent?.trim()).toBe('Acrescentar banca');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    verificarDeliberacao(tela.nativo, aviso.id);
    expect(tela.nativo.querySelectorAll('#motivo-etapa')).toHaveLength(1);
    expect(idsRepetidos(tela.nativo)).toEqual([]);
  });
});
