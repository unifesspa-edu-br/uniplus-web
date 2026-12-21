import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { esperarBotaoDoRodapeEmOperacao } from '@uniplus/shared-testing';
import { describe, expect, it } from 'vitest';
import { IndisponivelPeloMotivoDirective } from './indisponivel-pelo-motivo.directive';

@Component({
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective],
  template: `<button [uiIndisponivelPeloMotivo]="motivo()" (click)="cliques = cliques + 1">
    Continuar
  </button>`,
})
class HospedeiroComponent {
  readonly motivo = signal<string | null>(null);
  cliques = 0;
}

function montar() {
  const fixture = TestBed.createComponent(HospedeiroComponent);
  fixture.detectChanges();
  const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
  return { fixture, botao };
}

describe('IndisponivelPeloMotivoDirective', () => {
  it('não define atributos sem motivo', () => {
    const { botao } = montar();
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
  });

  it('informa o motivo e mantém o botão focável', () => {
    const { fixture, botao } = montar();
    fixture.componentInstance.motivo.set('operacao');
    fixture.detectChanges();
    esperarBotaoDoRodapeEmOperacao(botao);
    expect(botao.getAttribute('aria-describedby')).toBe('operacao');
    document.body.append(botao);
    botao.focus();
    expect(document.activeElement).toBe(botao);
    botao.remove();
  });

  it('remove os atributos quando o motivo volta a nulo', () => {
    const { fixture, botao } = montar();
    fixture.componentInstance.motivo.set('operacao');
    fixture.detectChanges();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    fixture.componentInstance.motivo.set(null);
    fixture.detectChanges();
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
  });

  it('não considera texto vazio como motivo', () => {
    const { fixture, botao } = montar();
    fixture.componentInstance.motivo.set('');
    fixture.detectChanges();
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
  });

  it('deixa o clique chegar ao componente', () => {
    const { fixture, botao } = montar();
    fixture.componentInstance.motivo.set('operacao');
    fixture.detectChanges();
    botao.click();
    expect(fixture.componentInstance.cliques).toBe(1);
  });
});
