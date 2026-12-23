import { ChangeDetectionStrategy, Component, type WritableSignal, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SessaoEncerrada } from '@uniplus/shared-auth/bootstrap';
import { AvisoDeSessaoEncerradaComponent } from '@uniplus/shared-ui/sessao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CenarioDasPaginas, textoDe } from './recurso.page.testing';

const TEXTO = 'Peço a revisão da nota de redação usada no cálculo.';

/** O aviso geral de sessão encerrada, ligado como a raiz do portal o liga. */
@Component({
  selector: 'ptl-aviso-geral-em-teste',
  imports: [AvisoDeSessaoEncerradaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-aviso-de-sessao-encerrada [aberto]="sessao.aberto()" (dispensar)="sessao.dispensar()" />
  `,
})
class AvisoGeralEmTesteComponent {
  protected readonly sessao = inject(SessaoEncerrada);
}

describe('a sessão termina com o texto na tela', () => {
  let cenario: CenarioDasPaginas;
  let avisoGeral: HTMLElement;
  const irAPaginaInicial = vi.fn();
  const orientacao = () =>
    cenario.tela.querySelector<HTMLElement>('ptl-orientacao-da-sessao-encerrada [role="group"]');

  beforeEach(async () => {
    cenario = await CenarioDasPaginas.preparar(irAPaginaInicial);
    const fixture = TestBed.createComponent(AvisoGeralEmTesteComponent);
    fixture.autoDetectChanges();
    avisoGeral = fixture.nativeElement as HTMLElement;
    // Criar outro componente tira da página o que o teste já tinha posto nela.
    document.body.append(cenario.raiz, avisoGeral);
    await cenario.abrirParaApresentar();
    await cenario.escrever(TEXTO);
  });

  afterEach(() => {
    avisoGeral.remove();
    cenario.encerrar();
  });

  async function encerrarASessao(): Promise<void> {
    cenario.justificativa.focus();
    (cenario.sessaoEncerrada as WritableSignal<boolean>).set(true);
    await cenario.atualizar();
  }

  async function dispensarOAvisoGeral(): Promise<void> {
    const agoraNao = [...avisoGeral.querySelectorAll('button')].find(
      (b) => textoDe(b) === 'Agora não',
    );
    agoraNao?.click();
    await cenario.atualizar();
  }

  it('com a sessão ativa, não há orientação', () => {
    expect(orientacao()).toBeNull();
  });

  it('manda copiar o texto, junto do campo, e não tira o foco do aviso aberto', async () => {
    await encerrarASessao();

    expect(cenario.descricaoDe(orientacao())).toContain('Copie o texto antes de entrar novamente');
    expect(orientacao()?.closest('fieldset')).toBe(cenario.justificativa.closest('fieldset'));
    expect(avisoGeral.contains(document.activeElement)).toBe(true);
  });

  it('fechado o aviso geral, o foco vai à orientação, e o texto continua no campo', async () => {
    await encerrarASessao();
    await dispensarOAvisoGeral();

    expect(document.activeElement).toBe(orientacao());
    expect(cenario.justificativa.value).toBe(TEXTO);
    expect(cenario.justificativa.matches(':disabled')).toBe(false);
    expect(irAPaginaInicial).not.toHaveBeenCalled();
  });
});
