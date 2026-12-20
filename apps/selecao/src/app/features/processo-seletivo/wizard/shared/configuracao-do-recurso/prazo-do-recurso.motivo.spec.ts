import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  campoDaUnidade,
  campoDoValor,
  descritoPor,
  IDS,
  montarPrazo,
} from './prazo-do-recurso.testing';

describe('Prazo do recurso: motivo da indisponibilidade', () => {
  const elementosAnexados: HTMLElement[] = [];
  afterEach(() => {
    for (const elemento of elementosAnexados.splice(0)) elemento.remove();
  });
  it('descreve o grupo pelo motivo enquanto a edição está parada', () => {
    const fixture = montarPrazo({ desabilitado: true, idDoAvisoDaIndisponibilidade: 'aviso' });
    expect(fixture.nativeElement.querySelector('fieldset').getAttribute('aria-describedby')).toBe(
      'aviso',
    );
    expect(campoDoValor(fixture).disabled).toBe(true);
    expect(campoDaUnidade(fixture).disabled).toBe(true);
    expect(descritoPor(campoDoValor(fixture))).toEqual([]);
    expect(descritoPor(campoDaUnidade(fixture))).toEqual([]);
  });

  it('mantém somente a situação na unidade sem opções', () => {
    const fixture = montarPrazo({
      desabilitado: true,
      idDoAvisoDaIndisponibilidade: 'aviso',
      unidades: [],
    });
    expect(campoDaUnidade(fixture).disabled).toBe(true);
    expect(descritoPor(campoDaUnidade(fixture))).toEqual([IDS.situacao]);
  });

  it('não descreve o grupo pelo aviso presente quando a edição está liberada', () => {
    const fixture = montarPrazo({ idDoAvisoDaIndisponibilidade: 'aviso' });
    const aviso = document.createElement('p');
    aviso.id = 'aviso';
    fixture.nativeElement.append(aviso);
    expect(
      fixture.nativeElement.querySelector('fieldset').getAttribute('aria-describedby'),
    ).toBeNull();
    expect(campoDoValor(fixture).disabled).toBe(false);
  });

  it('impede a retirada e mantém o foco durante a parada', () => {
    const fixture = montarPrazo({
      desabilitado: true,
      retiravel: true,
      idDoAvisoDaIndisponibilidade: 'aviso',
    });
    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    const retiradas = vi.fn();
    fixture.componentInstance.retirar.subscribe(retiradas);
    document.body.append(fixture.nativeElement);
    elementosAnexados.push(fixture.nativeElement);
    botao.focus();
    botao.click();
    expect(document.activeElement).toBe(botao);
    expect(retiradas).not.toHaveBeenCalled();
  });

  it('mantém o botão focável e descrito pelo motivo durante a parada', () => {
    const fixture = montarPrazo({
      desabilitado: true,
      retiravel: true,
      idDoAvisoDaIndisponibilidade: 'aviso',
    });
    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('aviso');
  });

  it('emite a retirada quando a edição está liberada', () => {
    const fixture = montarPrazo({ retiravel: true, idDoAvisoDaIndisponibilidade: 'aviso' });
    const retiradas = vi.fn();
    fixture.componentInstance.retirar.subscribe(retiradas);
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(retiradas).toHaveBeenCalledOnce();
  });

  it('impede a retirada e mantém o foco quando o aviso da página não é informado', () => {
    const fixture = montarPrazo({ desabilitado: true, retiravel: true });
    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    const retiradas = vi.fn();
    fixture.componentInstance.retirar.subscribe(retiradas);
    document.body.append(fixture.nativeElement);
    elementosAnexados.push(fixture.nativeElement);
    botao.focus();
    botao.click();
    expect(document.activeElement).toBe(botao);
    expect(retiradas).not.toHaveBeenCalled();
    expect(botao.getAttribute('aria-describedby')).toBeNull();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
  });
});
