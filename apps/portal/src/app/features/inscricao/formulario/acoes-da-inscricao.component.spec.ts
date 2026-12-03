import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { AcoesDaInscricaoComponent } from './acoes-da-inscricao.component';

describe('ações da inscrição', () => {
  it.each([
    ['gravação bloqueada', true, true],
    ['pendência fora do curso', false, false],
  ])('não envia com %s', (_motivo, bloqueada, semCurso) => {
    const fixture = TestBed.createComponent(AcoesDaInscricaoComponent);
    fixture.componentRef.setInput('bloqueada', bloqueada);
    fixture.componentRef.setInput('semCurso', semCurso);
    fixture.componentRef.setInput('motivoDoEnvioBloqueado', 'Falta corrigir um item.');
    const emitir = vi.fn();
    fixture.componentInstance.enviar.subscribe(emitir);
    fixture.detectChanges();
    const botao = fixture.nativeElement.querySelector('.btn--primary') as HTMLButtonElement;
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    botao.click();
    expect(emitir).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('permite quebrar a linha do botão de recusa', () => {
    const fixture = TestBed.createComponent(AcoesDaInscricaoComponent);
    fixture.componentRef.setInput('comVariosFormularios', true);
    fixture.componentRef.setInput('recusas', [
      {
        campo: 'NOME',
        mensagem: 'Confira a resposta.',
        destino: { tipo: 'campo' },
        formularioCodigo: 'INSCRICAO',
        formularioTitulo: 'Dados da inscrição',
        rotulo: 'Nome completo',
      },
    ]);
    fixture.detectChanges();
    const botao = fixture.nativeElement.querySelector(
      '#inscricao-recusas-titulo + ul button',
    ) as HTMLButtonElement;
    expect(botao.classList).toContain('btn--quebrar-linha');
    expect(botao.textContent).toContain('Confira a resposta.');
    fixture.destroy();
  });
});
