import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { TipoRegraCodigo, type RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConducaoDoWizard } from './editor/conducao-do-wizard.service';
import { configurarPagina, montarPagina, type Montagem } from './processo-seletivo.page.testing';
import { CatalogoDasRegrasDoPreenchimento } from './wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { ProntidaoDaPublicacao } from './wizard/passos/revisao/prontidao-da-publicacao.service';
import { RevisaoPassoComponent } from './wizard/passos/revisao/revisao.component';
import { distribuicao } from './wizard/passos/vagas/distribuicao-de-vagas.testing';
import { VagasPassoComponent } from './wizard/passos/vagas/vagas.component';

const PENDENCIA_DO_MOMENTO = {
  codigo: 'uniplus.selecao.preenchimento_das_vagas.regra_do_momento_obrigatoria',
  dimensao: 'preenchimento_das_vagas',
  mensagem: 'Falta o momento.',
  ok: false,
};
const REGRA_DO_MOMENTO = {
  codigo: 'MOMENTO',
  versao: '1',
  baseLegal: 'Lei',
  tipo: { codigo: TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO },
} as RegraCatalogoDto;

const assentar = () => new Promise((resolve) => setTimeout(resolve, 30));

async function abrirARevisaoComAPendencia({ fixture, store }: Montagem): Promise<void> {
  vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  store.patchObjectSection('vagas', { ofertas: [distribuicao()] });
  store.processoSeletivoId.set('01960000-0000-7000-0000-0000000009aa');
  store.goTo(store.totalDePassos - 1);
  fixture.detectChanges();
  await assentar();
  const revisao = fixture.debugElement.query(By.directive(RevisaoPassoComponent)).injector;
  const prontidao = revisao.get(ProntidaoDaPublicacao);
  prontidao.erro.set(null);
  prontidao.carregando.set(false);
  prontidao.estrutural.set([PENDENCIA_DO_MOMENTO]);
  fixture.detectChanges();
}

function catalogoDoPassoDeVagas({ fixture }: Montagem): CatalogoDasRegrasDoPreenchimento {
  const vagas = fixture.debugElement.query(By.directive(VagasPassoComponent)).injector;
  return vagas.get(CatalogoDasRegrasDoPreenchimento);
}

describe('Foco das pendências no assistente', () => {
  beforeEach(configurarPagina);
  afterEach(() => TestBed.resetTestingModule());

  it('na Revisão, a pendência local deixa o foco no resumo', async () => {
    const { fixture, page, store } = montarPagina();
    document.body.appendChild(fixture.nativeElement);
    store.goTo(store.totalDePassos - 1);
    fixture.detectChanges();
    await page.nextOrPublish();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.step-error'));
  });

  it('na Revisão, a recusa de um passo anterior deixa o foco no resumo', async () => {
    const { fixture, page, store } = montarPagina();
    document.body.appendChild(fixture.nativeElement);
    const conducao = fixture.debugElement.injector.get(ConducaoDoWizard);
    const valido = { validar: () => ({ valid: true }) };
    const recusa = {
      ...valido,
      persistir: async () => ({ valid: false, messages: ['Recusada.'] }),
    };
    vi.spyOn(conducao, 'passoNo').mockImplementation((indice) => (indice === 2 ? recusa : valido));
    store.goTo(store.totalDePassos - 1);
    fixture.detectChanges();
    await page.nextOrPublish();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.step-error'));
  });

  it('a pendência do momento leva o foco à opção, sem o título do passo tomá-lo', async () => {
    const montagem = montarPagina();
    const { fixture, store } = montagem;
    document.body.appendChild(fixture.nativeElement);
    catalogoDoPassoDeVagas(montagem).regras.set([REGRA_DO_MOMENTO]);
    await abrirARevisaoComAPendencia(montagem);
    const botao = fixture.nativeElement.querySelector('.revisao-item__ir') as HTMLButtonElement;
    botao.click();
    fixture.detectChanges();
    await assentar();
    expect(store.passoAtual()).toBe(3);
    expect(document.activeElement?.id).toBe('preenchimento-momento-opcao-0');
  });

  it('a recusa do desempate recebe o foco após a troca de passo', async () => {
    const { fixture, store } = montarPagina();
    document.body.appendChild(fixture.nativeElement);
    const titulo = fixture.nativeElement.querySelector('.step-head h1') as HTMLElement;
    const focoNoTitulo = vi.spyOn(titulo, 'focus');
    const campo = document.createElement('input');
    campo.setAttribute('aria-invalid', 'true');
    fixture.nativeElement.querySelectorAll('.step-pane')[1].appendChild(campo);
    const conducao = fixture.debugElement.injector.get(ConducaoDoWizard);
    vi.spyOn(conducao, 'gravarDesempatePendente').mockResolvedValue({
      indice: 1,
      mensagens: ['Recusada.'],
    });
    await conducao.gravarEAvancar({
      validar: () => ({ valid: true }),
      persistir: async () => ({ valid: true }),
    });
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(store.passoAtual()).toBe(1);
    expect(focoNoTitulo).toHaveBeenCalled();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.step-error'));
  });

  it('a recusa recebe o foco mesmo quando há campo inválido visível', async () => {
    const { fixture } = montarPagina();
    document.body.appendChild(fixture.nativeElement);
    const conducao = fixture.debugElement.injector.get(ConducaoDoWizard);
    const campo = document.createElement('input');
    campo.setAttribute('aria-invalid', 'true');
    fixture.nativeElement.querySelector('.step-pane:not([hidden])').appendChild(campo);
    await conducao.gravarEAvancar({
      validar: () => ({ valid: true }),
      persistir: async () => ({ valid: false, messages: ['Recusada.'] }),
    });
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 30));
    const resumo = fixture.nativeElement.querySelector('.step-error');
    expect(document.activeElement).toBe(resumo);
    expect(document.activeElement).not.toBe(campo);
    expect(resumo.getAttribute('role')).toBe('group');
    expect(resumo.querySelector(`#${resumo.getAttribute('aria-labelledby')}`)).not.toBeNull();
  });
});
