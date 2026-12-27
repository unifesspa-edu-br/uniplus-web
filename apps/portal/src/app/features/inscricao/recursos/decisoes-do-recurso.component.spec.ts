import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { DecisoesDoRecursoComponent } from './decisoes-do-recurso.component';
import { CLASSIFICACAO, NOTA } from './recurso.testing';

describe('DecisoesDoRecursoComponent', () => {
  it('mostra as decisões anteriores e devolve a decisão marcada inteira', async () => {
    const fixture = TestBed.createComponent(DecisoesDoRecursoComponent);
    fixture.componentRef.setInput('jaContestadas', [CLASSIFICACAO]);
    fixture.componentRef.setInput('marcaveis', [NOTA]);
    fixture.componentRef.setInput('marcadas', []);
    const recebeu = vi.fn();
    fixture.componentInstance.marcadasChange.subscribe(recebeu);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('As decisões já contestadas não podem ser retiradas.');
    const caixa = tela.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(caixa).not.toBeNull();
    caixa?.click();
    expect(recebeu).toHaveBeenCalledWith([NOTA.decisao]);
  });

  it('impede a alteração das opções quando estão bloqueadas', () => {
    const fixture = TestBed.createComponent(DecisoesDoRecursoComponent);
    fixture.componentRef.setInput('jaContestadas', []);
    fixture.componentRef.setInput('marcaveis', [NOTA]);
    fixture.componentRef.setInput('marcadas', []);
    fixture.componentRef.setInput('bloqueadas', true);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector('fieldset')?.disabled).toBe(true);
  });
});
