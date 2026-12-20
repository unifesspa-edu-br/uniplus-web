import { describe, expect, it } from 'vitest';

import { umaRecusa } from './prazo-do-recurso.testing';
import {
  montarParametrosDoRecurso,
  PARAMETROS_SEM_INSTANCIA_SUPERIOR,
  PREFIXO_DOS_PARAMETROS as P,
} from './parametros-do-recurso.testing';

const SEM_RESPOSTA = { ...PARAMETROS_SEM_INSTANCIA_SUPERIOR, admiteInstanciaSuperior: null };

const descricaoDe = (raiz: HTMLElement, seletor: string): string | null => {
  const campo = raiz.querySelector(seletor);
  expect(campo).not.toBeNull();
  return campo?.getAttribute('aria-describedby') ?? null;
};

describe('ParametrosDoRecursoComponent: ids que descrevem os campos', () => {
  describe('a pergunta sobre a instância superior', () => {
    const grupo = 'fieldset[role="radiogroup"]';

    it('cita só a ajuda quando está respondida e não há aviso nem recusa', () => {
      const { raiz } = montarParametrosDoRecurso();
      expect(descricaoDe(raiz, grupo)).toBe(`${P}-superior-ajuda`);
    });

    it('cita a ajuda e depois o erro quando ainda não foi respondida', () => {
      const { raiz } = montarParametrosDoRecurso({ parametros: SEM_RESPOSTA });
      expect(descricaoDe(raiz, grupo)).toBe(`${P}-superior-ajuda ${P}-superior-erro`);
    });

    it('cita a ajuda e depois as recusas do servidor', () => {
      const { raiz } = montarParametrosDoRecurso({
        recusas: [umaRecusa('admiteInstanciaSuperior')],
      });
      expect(descricaoDe(raiz, grupo)).toBe(`${P}-superior-ajuda ${P}-superior-recusas`);
    });

    it('cita a ajuda, o aviso de encerramento, o erro e as recusas, nessa ordem', () => {
      const { raiz } = montarParametrosDoRecurso({
        parametros: SEM_RESPOSTA,
        encerraNaPrimeiraInstancia: true,
        recusas: [umaRecusa('admiteInstanciaSuperior')],
      });
      expect(descricaoDe(raiz, grupo)).toBe(
        `${P}-superior-ajuda ${P}-superior-encerra ${P}-superior-erro ${P}-superior-recusas`,
      );
    });
  });

  describe('o formulário do recurso', () => {
    it('cita só a ajuda quando o servidor não o recusa', () => {
      const { raiz } = montarParametrosDoRecurso();
      expect(descricaoDe(raiz, `#${P}-formulario`)).toBe(`${P}-formulario-ajuda`);
    });
  });
});
