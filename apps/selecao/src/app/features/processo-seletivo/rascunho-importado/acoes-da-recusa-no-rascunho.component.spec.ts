import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AcoesDaRecusaNoRascunhoComponent } from './acoes-da-recusa-no-rascunho.component';

const casos = [
  [428, 'uniplus.selecao.precondicao_requerida', 'Recarregar o processo importado'],
  [503, 'uniplus.concorrencia.espera_esgotada', 'Repetir a exclusão'],
  [409, 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado', 'Ver processo seletivo'],
] as const;

describe('Ações da recusa no rascunho', () => {
  function montar(status: number, code: string, indisponivel = false) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const tela = TestBed.createComponent(AcoesDaRecusaNoRascunhoComponent);
    tela.componentRef.setInput('problema', { status, code, title: 'Recusa', type: 'about:blank' });
    tela.componentRef.setInput('indisponivel', indisponivel);
    tela.componentRef.setInput('rotuloDeRepetir', 'Repetir a exclusão');
    tela.componentRef.setInput('id', 'processo');
    tela.detectChanges();
    return tela;
  }
  it.each(casos)(
    'mostra ação só com situação %s e código correspondente',
    (status, code, texto) => {
      const tela = montar(status, code);
      expect(tela.nativeElement.textContent).toContain(texto);
      tela.componentRef.setInput('problema', {
        status,
        code: 'outro',
        title: 'Recusa',
        type: 'about:blank',
      });
      tela.detectChanges();
      expect(tela.nativeElement.textContent).not.toContain(texto);
      tela.componentRef.setInput('problema', {
        status: 400,
        code,
        title: 'Recusa',
        type: 'about:blank',
      });
      tela.detectChanges();
      expect(tela.nativeElement.textContent).not.toContain(texto);
    },
  );
  it('impede repetição indisponível e informa a condição', () => {
    const tela = montar(503, casos[1][1], true);
    const repetir = vi.fn();
    tela.componentInstance.repetir.subscribe(repetir);
    const botao = tela.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    botao.click();
    expect(repetir).not.toHaveBeenCalled();
  });
  it('emite a recarga e a repetição disponíveis', () => {
    const tela = montar(428, casos[0][1]);
    const recarregar = vi.fn();
    const repetir = vi.fn();
    tela.componentInstance.recarregar.subscribe(recarregar);
    tela.componentInstance.repetir.subscribe(repetir);
    tela.nativeElement.querySelector('button').click();
    expect(recarregar).toHaveBeenCalledOnce();
    tela.componentRef.setInput('problema', {
      status: 503,
      code: casos[1][1],
      title: 'Recusa',
      type: 'about:blank',
    });
    tela.detectChanges();
    tela.nativeElement.querySelector('button').click();
    expect(repetir).toHaveBeenCalledOnce();
  });
});
