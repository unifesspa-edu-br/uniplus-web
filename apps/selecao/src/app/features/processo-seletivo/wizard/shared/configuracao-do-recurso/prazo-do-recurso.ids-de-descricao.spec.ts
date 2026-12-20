import { describe, expect, it } from 'vitest';

import {
  campoDaUnidade,
  campoDoValor,
  elemento,
  IDS,
  IDS_COM_AJUDA,
  montarPrazo,
  umaRecusa,
} from './prazo-do-recurso.testing';

const atributo = (campo: HTMLElement): string | null => campo.getAttribute('aria-describedby');

describe('PrazoDoRecursoComponent: ids que descrevem os campos', () => {
  describe('o valor', () => {
    it('cita só a ajuda quando ela existe e não há aviso, falta nem recusa', () => {
      expect(atributo(campoDoValor(montarPrazo({ ids: IDS_COM_AJUDA })))).toBe('prazo-ajuda');
    });

    it('cita a ajuda e depois a falta apontada pela tela', () => {
      const fixture = montarPrazo({ ids: IDS_COM_AJUDA, faltaDoValor: 'Informe o valor.' });
      expect(atributo(campoDoValor(fixture))).toBe('prazo-ajuda prazo-valor-falta');
    });

    it('cita a ajuda, a falta e a recusa, nessa ordem', () => {
      const fixture = montarPrazo({
        ids: IDS_COM_AJUDA,
        faltaDoValor: 'Informe o valor.',
        recusasDoValor: [umaRecusa('prazoValor')],
      });
      expect(atributo(campoDoValor(fixture))).toBe(
        'prazo-ajuda prazo-valor-falta prazo-recusas-valor',
      );
    });

    it('cita o aviso do valor não aceito antes da ajuda', () => {
      const fixture = montarPrazo({ ids: IDS_COM_AJUDA, avisarValorNaoAceito: true });
      campoDoValor(fixture).value = 'abc';
      campoDoValor(fixture).dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(atributo(campoDoValor(fixture))).toBe('prazo-valor-nao-aceito prazo-ajuda');
    });
  });

  describe('a unidade', () => {
    it('cita a ajuda e depois a falta apontada pela tela', () => {
      const fixture = montarPrazo({ ids: IDS_COM_AJUDA, faltaDaUnidade: 'Escolha a unidade.' });
      expect(atributo(campoDaUnidade(fixture))).toBe('prazo-ajuda prazo-unidade-falta');
    });

    it('cita a ajuda, a situação, a falta e a recusa, nessa ordem, sem opções para escolher', () => {
      const fixture = montarPrazo({
        ids: IDS_COM_AJUDA,
        unidades: [],
        situacao: 'carregando',
        faltaDaUnidade: 'Escolha a unidade.',
        recusasDaUnidade: [umaRecusa('prazoUnidade')],
      });
      expect(atributo(campoDaUnidade(fixture))).toBe(
        'prazo-ajuda prazo-situacao prazo-unidade-falta prazo-recusas-unidade',
      );
    });
  });

  describe('o parágrafo de situação', () => {
    it('cita só as recusas da unidade quando há', () => {
      const fixture = montarPrazo({
        unidades: [],
        situacao: 'carregando',
        recusasDaUnidade: [umaRecusa('prazoUnidade')],
      });
      expect(atributo(elemento(fixture, IDS.situacao))).toBe('prazo-recusas-unidade');
    });
  });
});
