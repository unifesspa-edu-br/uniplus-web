import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AcoesDaRecusaNoRascunhoComponent } from './acoes-da-recusa-no-rascunho.component';

const casos = [
  [428, 'uniplus.selecao.precondicao_requerida', 'Recarregar o processo importado'],
  [503, 'uniplus.concorrencia.espera_esgotada', 'Repetir a exclusão'],
  [424, 'uniplus.client.pedido_nao_enviado', 'Repetir a exclusão'],
  [409, 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado', 'Ver processo seletivo'],
] as const;

describe('Ações da recusa no rascunho', () => {
  it('associa e remove a descrição da repetição', () => {
    const tela = montar(503, casos[1][1]);
    const botao = tela.nativeElement.querySelector('button') as HTMLButtonElement;
    tela.componentRef.setInput('descricao', 'aviso');
    tela.detectChanges();
    expect(botao.getAttribute('aria-describedby')).toBe('aviso');
    tela.componentRef.setInput('descricao', null);
    tela.detectChanges();
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
  });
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
  function abrirRecusa(tela: ReturnType<typeof montar>, status: number, code: string) {
    tela.componentRef.setInput('problema', { status, code, title: 'Recusa', type: 'about:blank' });
    tela.detectChanges();
  }
  it.each(casos)(
    'mostra ação só com situação %s e código correspondente',
    (status, code, texto) => {
      const tela = montar(status, code);
      expect(tela.nativeElement.textContent).toContain(texto);
      abrirRecusa(tela, status, 'outro');
      expect(tela.nativeElement.textContent).not.toContain(texto);
      abrirRecusa(tela, 400, code);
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
    abrirRecusa(tela, 503, casos[1][1]);
    tela.nativeElement.querySelector('button').click();
    expect(repetir).toHaveBeenCalledOnce();
  });
});
