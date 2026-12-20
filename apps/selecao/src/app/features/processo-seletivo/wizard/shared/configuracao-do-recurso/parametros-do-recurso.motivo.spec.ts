import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { idsRepetidos } from '../../../processo-seletivo.page.testing';
import {
  montarParametrosDoRecurso,
  PARAMETROS_COM_INSTANCIA_SUPERIOR,
  umaLeituraDoRecurso,
} from './parametros-do-recurso.testing';
import { umaRecusa } from './prazo-do-recurso.testing';

describe('Parâmetros do recurso: motivo da indisponibilidade', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('apresenta o motivo antes da ajuda, avisos e recusas da instância e do formulário', () => {
    const parametros = { ...PARAMETROS_COM_INSTANCIA_SUPERIOR, admiteInstanciaSuperior: null };
    const { raiz } = montarParametrosDoRecurso({
      parametros,
      desabilitado: true,
      idDoAvisoDaIndisponibilidade: 'motivo',
      encerraNaPrimeiraInstancia: true,
      recusas: [umaRecusa('admiteInstanciaSuperior'), umaRecusa('formularioCodigo')],
    });
    expect(raiz.querySelector('[role="radiogroup"]')?.getAttribute('aria-describedby')).toBe(
      'motivo rec-superior-ajuda rec-superior-encerra rec-superior-erro rec-superior-recusas',
    );
    expect(raiz.querySelector('#rec-formulario')?.getAttribute('aria-describedby')).toBe(
      'motivo rec-formulario-ajuda rec-formulario-recusas',
    );
  });

  it.each(['efeito', 'quem-pode-recorrer', 'guarda'])(
    'apresenta o motivo primeiro na escolha %s',
    (nome) => {
      const { raiz } = montarParametrosDoRecurso({
        desabilitado: true,
        idDoAvisoDaIndisponibilidade: 'motivo',
      });
      expect(
        raiz.querySelector(`#rec-${nome}-grupo`)?.getAttribute('aria-describedby')?.split(' ')[0],
      ).toBe('motivo');
    },
  );

  it('descreve os dois prazos e não repete identificadores', () => {
    const { raiz } = montarParametrosDoRecurso({
      parametros: PARAMETROS_COM_INSTANCIA_SUPERIOR,
      desabilitado: true,
      idDoAvisoDaIndisponibilidade: 'motivo',
    });
    const grupos = raiz.querySelectorAll('sel-prazo-do-recurso fieldset');
    expect([...grupos].map((grupo) => grupo.getAttribute('aria-describedby'))).toEqual([
      'motivo',
      'motivo',
    ]);
    expect(idsRepetidos(raiz)).toEqual([]);
  });

  it('não usa o motivo nos controles quando a edição está liberada', () => {
    const { raiz } = montarParametrosDoRecurso({
      parametros: PARAMETROS_COM_INSTANCIA_SUPERIOR,
      idDoAvisoDaIndisponibilidade: 'motivo',
    });
    expect(raiz.querySelectorAll('[aria-describedby~="motivo"]').length).toBe(0);
    expect(raiz.querySelectorAll('sel-prazo-do-recurso').length).toBe(2);
  });

  it('não emite a retirada quando a edição está parada', () => {
    const parametros = { ...PARAMETROS_COM_INSTANCIA_SUPERIOR, admiteInstanciaSuperior: false };
    const leitura = umaLeituraDoRecurso({ prazoDaSegundaInstanciaSemInstanciaSuperior: true });
    const { raiz, retiradas } = montarParametrosDoRecurso({
      parametros,
      leitura,
      desabilitado: true,
      idDoAvisoDaIndisponibilidade: 'motivo',
    });
    const botao = raiz.querySelector<HTMLButtonElement>('#rec-prazo-segunda-retirar');
    botao?.click();
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(retiradas.vezes).toBe(0);
  });
});
