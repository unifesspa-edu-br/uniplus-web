import { TestBed } from '@angular/core/testing';
import { type Navigation, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InscricaoListaPage } from './inscricao-lista.page';
import { CenarioDaListaDeInscricoes } from './inscricao-lista.page.testing';

function espionarAvisoVazio(pagina: InscricaoListaPage, tela: HTMLElement) {
  const aviso = pagina['aviso'];
  const definir = aviso.set.bind(aviso);
  return vi.spyOn(aviso, 'set').mockImplementation((texto) => {
    const regiao = tela.querySelector('.inscricoes-aviso');
    expect(regiao).not.toBeNull();
    expect(regiao?.textContent?.trim()).toBe('');
    definir(texto);
  });
}

function simularRetornoDoSalvamento(): void {
  vi.spyOn(TestBed.inject(Router), 'currentNavigation').mockReturnValue({
    extras: { state: { rascunhoSalvo: true } },
  } as unknown as Navigation);
}

describe('Retorno à lista de inscrições', () => {
  let cenario: CenarioDaListaDeInscricoes;

  beforeEach(() => {
    cenario = CenarioDaListaDeInscricoes.preparar();
  });
  afterEach(() => {
    cenario.restaurar();
    vi.restoreAllMocks();
  });

  it('mostra a confirmação e leva o foco ao título quando chega do salvamento', async () => {
    simularRetornoDoSalvamento();
    const pagina = TestBed.createComponent(InscricaoListaPage);
    const tela = pagina.nativeElement as HTMLElement;
    document.body.appendChild(tela);
    const definirAviso = espionarAvisoVazio(pagina.componentInstance, tela);
    pagina.detectChanges();
    expect(definirAviso).toHaveBeenCalledWith('Rascunho salvo.');
    await cenario.propagar();
    expect(tela.querySelector('.inscricoes-aviso')?.textContent).toContain('Rascunho salvo.');
    expect(document.activeElement).toBe(tela.querySelector('h1'));
    pagina.destroy();
    tela.remove();
  });

  it('não mostra a confirmação sem o estado de navegação', () => {
    expect(cenario.tela().querySelector('.inscricoes-aviso')?.textContent?.trim()).toBe('');
  });
});
