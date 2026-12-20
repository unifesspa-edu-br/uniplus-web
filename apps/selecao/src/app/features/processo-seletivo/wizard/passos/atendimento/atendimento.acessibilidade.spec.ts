import axe from 'axe-core';
import { beforeEach, describe, expect, it } from 'vitest';
import { configurarPagina } from '../../../processo-seletivo.page.testing';
import { preparar } from './atendimento.component.testing';

describe('Acessibilidade do atendimento na página', () => {
  beforeEach(configurarPagina);
  it.each(['salvando', 'carregando', 'erro'])(
    'mantém remoções no Tab e passa no axe ao estar %s',
    async (estado) => {
      const { pagina, passo } = preparar(estado);
      document.body.append(pagina);
      const resultado = await axe.run(passo, { rules: { region: { enabled: false } } });
      const botoes = [
        ...passo.querySelectorAll<HTMLButtonElement>(
          'button[aria-label^="Remover definitivamente"]',
        ),
      ];
      pagina.remove();
      expect(resultado.violations).toEqual([]);
      expect(botoes).toHaveLength(3);
      expect(botoes.every((botao) => !botao.disabled && botao.tabIndex >= 0)).toBe(true);
    },
  );
});
