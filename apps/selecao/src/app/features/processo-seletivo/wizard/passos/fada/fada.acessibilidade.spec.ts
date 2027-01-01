import axe from 'axe-core';
import { By } from '@angular/platform-browser';
import { OrigemCandidatosCodigo } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';
import { configurarPagina, montarPagina } from '../../../processo-seletivo.page.testing';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import { BasesLegaisDoFada } from './bases-legais-do-fada.service';
import { FadaPassoComponent } from './fada.component';
import { PASSO_FORMULARIO, ROTULOS_DOS_PASSOS } from '../../processo-seletivo.data';

describe('FADA: acessibilidade', () => {
  beforeEach(async () => {
    await configurarPagina();
  });

  function paginaDoFada() {
    const montagem = montarPagina();
    const { fixture, store } = montagem;
    store.patchObjectSection('identificacao', {
      origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
    });
    store.patchObjectSection('fada', { aplica: true });
    store.goTo(ROTULOS_DOS_PASSOS.indexOf('Fator de Atenuação'));
    fixture.detectChanges();
    return montagem;
  }

  function botao(pagina: HTMLElement): HTMLButtonElement {
    const elemento = pagina.querySelector<HTMLButtonElement>('#f-fada-ir-formularios');
    expect(elemento).not.toBeNull();
    expect(elemento?.disabled).toBe(false);
    expect(elemento?.tabIndex).toBeGreaterThanOrEqual(0);
    return elemento as HTMLButtonElement;
  }

  function verificarBloqueio(pagina: HTMLElement): void {
    const elemento = botao(pagina);
    const id = IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento;
    expect(elemento.getAttribute('aria-describedby')).toBe(id);
    expect(elemento.getAttribute('aria-disabled')).toBe('true');
    expect(pagina.querySelector(`[id="${id}"]`)).not.toBeNull();
  }

  async function verificarAxe(pagina: HTMLElement): Promise<void> {
    const passo = pagina.querySelector('sel-step-fada') as HTMLElement;
    expect(passo).not.toBeNull();
    document.body.append(pagina);
    try {
      const resultado = await axe.run(passo, { rules: { region: { enabled: false } } });
      expect(resultado.violations).toEqual([]);
    } finally {
      pagina.remove();
    }
  }

  it('libera o botão após a gravação e mantém a acessibilidade', async () => {
    const { fixture, store } = paginaDoFada();
    const pagina = fixture.nativeElement as HTMLElement;
    store.salvando.set(true);
    fixture.detectChanges();
    verificarBloqueio(pagina);
    store.salvando.set(false);
    fixture.detectChanges();
    expect(botao(pagina).getAttribute('aria-disabled')).toBeNull();
    expect(botao(pagina).getAttribute('aria-describedby')).toBeNull();
    await verificarAxe(pagina);
    botao(pagina).click();
    expect(store.passoAtual()).toBe(PASSO_FORMULARIO);
  });

  it('associa o botão ao motivo durante a gravação e mantém a acessibilidade', async () => {
    const { fixture, store } = paginaDoFada();
    const pagina = fixture.nativeElement as HTMLElement;
    botao(pagina);
    store.salvando.set(true);
    fixture.detectChanges();
    verificarBloqueio(pagina);
    await verificarAxe(pagina);
  });

  function verificarAvisos(pagina: HTMLElement): void {
    for (const [seletor, id] of [
      ['#f-fada-regra', 'f-fada-regras-carregando'],
      ['#f-fada-base-legal', 'f-fada-bases-legais-carregando'],
    ]) {
      expect(pagina.querySelector(`${seletor}[aria-describedby~="${id}"]`)).not.toBeNull();
      const aviso = pagina.querySelector<HTMLElement>(`[id="${id}"]`);
      expect(aviso?.textContent?.trim()).toBeTruthy();
      expect(aviso?.closest('[hidden]')).toBeNull();
      expect(getComputedStyle(aviso as HTMLElement).display).not.toBe('none');
      expect(getComputedStyle(aviso as HTMLElement).visibility).toBe('visible');
    }
  }

  it('associa os seletores aos avisos de carregamento e mantém a acessibilidade', async () => {
    const { fixture } = paginaDoFada();
    const injector = fixture.debugElement.query(By.directive(FadaPassoComponent)).injector;
    injector.get(CatalogosDeClassificacao).fada.carregando.set(true);
    injector.get(BasesLegaisDoFada).carregando.set(true);
    fixture.detectChanges();
    const pagina = fixture.nativeElement as HTMLElement;
    botao(pagina);
    verificarAvisos(pagina);
    await verificarAxe(pagina);
  });
});
