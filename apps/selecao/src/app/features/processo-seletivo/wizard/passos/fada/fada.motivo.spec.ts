import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  OrigemCandidatosCodigo,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { TEXTO_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS } from '../../shared/motivo-da-indisponibilidade/texto-do-carregamento-dos-catalogos-de-regras';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import { montarPasso } from './fada.component.testing';

describe('Motivo da edição parada no FADA', () => {
  let passo: ReturnType<typeof montarPasso>;
  beforeEach(() => {
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, {
      useValue: signal('motivo-da-pagina'),
    });
    passo = montarPasso();
    passo.store.patchObjectSection('identificacao', {
      origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
    });
    passo.componente.escolherAplicacao(true);
    passo.fixture.detectChanges();
  });

  function campo(seletor: string): HTMLInputElement {
    const elemento = (passo.fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      seletor,
    );
    expect(elemento).not.toBeNull();
    return elemento as HTMLInputElement;
  }

  function bloquear(estado: string): void {
    if (estado === 'gravação') passo.store.salvando.set(true);
    if (estado === 'pendência') TestBed.inject(GravacaoDoProcesso)['recursoPendente'].set('fada');
    if (estado === 'releitura') passo.store.releituraPendente.set(true);
    passo.fixture.detectChanges();
  }

  function verificarCamposBloqueados(): void {
    const seletores = [
      '#f-fada-regra',
      '#f-fada-fator',
      '#f-fada-teto',
      '#f-fada-base-legal',
      '#f-fada-elegibilidade',
    ];
    for (const seletor of seletores) {
      expect(campo(seletor).disabled).toBe(true);
      expect(campo(seletor).getAttribute('aria-describedby')?.split(' ')[0]).toBe(
        'motivo-da-pagina',
      );
    }
  }

  function verificarRadiosBloqueados(): void {
    for (const radio of (
      passo.fixture.nativeElement as HTMLElement
    ).querySelectorAll<HTMLInputElement>('input[type="radio"]')) {
      expect(radio.disabled).toBe(true);
    }
  }

  it.each(['gravação', 'pendência', 'releitura'])(
    'descreve e bloqueia os campos durante %s',
    (estado) => {
      bloquear(estado);
      verificarCamposBloqueados();
      expect(campo('#f-fada-elegibilidade').getAttribute('aria-describedby')).toContain(
        'f-fada-elegibilidade-ajuda',
      );
      expect(campo('fieldset').getAttribute('aria-describedby')).toBe('motivo-da-pagina');
      verificarRadiosBloqueados();
    },
  );

  function verificarRadiosLivres(): void {
    for (const radio of (
      passo.fixture.nativeElement as HTMLElement
    ).querySelectorAll<HTMLInputElement>('input[type=radio]')) {
      expect(radio.disabled).toBe(false);
    }
  }

  it('libera os campos e mantém a ajuda no estado livre', () => {
    bloquear('gravação');
    expect(campo('#f-fada-fator').getAttribute('aria-describedby')).toContain('motivo-da-pagina');
    passo.store.salvando.set(false);
    passo.fixture.detectChanges();
    verificarRadiosLivres();
    expect(campo('#f-fada-fator').disabled).toBe(false);
    expect(campo('#f-fada-fator').getAttribute('aria-describedby')).toBeNull();
    expect(campo('#f-fada-elegibilidade').getAttribute('aria-describedby')).toBe(
      'f-fada-elegibilidade-ajuda',
    );
  });

  function iniciarCarregamentos(): void {
    TestBed.inject(CatalogosDeClassificacao).fada.carregando.set(true);
    passo.basesLegais.carregando.set(true);
  }

  function verificarAvisosVisiveis(): void {
    expect(campo('#f-fada-regras-carregando').textContent?.trim()).toBe(
      TEXTO_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS,
    );
    expect(campo('#f-fada-bases-legais-carregando').textContent?.trim()).toBe(
      'Aguarde o carregamento das bases legais.',
    );
    expect(campo('#f-fada-regras-carregando').classList.contains('sr-only')).toBe(false);
    expect(campo('#f-fada-bases-legais-carregando').classList.contains('sr-only')).toBe(false);
  }

  it('descreve os seletores pelos carregamentos visíveis', () => {
    iniciarCarregamentos();
    passo.fixture.detectChanges();
    expect(campo('#f-fada-regra').disabled).toBe(true);
    expect(campo('#f-fada-base-legal').disabled).toBe(true);
    expect(campo('#f-fada-regra').getAttribute('aria-describedby')).toContain(
      'f-fada-regras-carregando',
    );
    expect(campo('#f-fada-base-legal').getAttribute('aria-describedby')).toContain(
      'f-fada-bases-legais-carregando',
    );
    verificarAvisosVisiveis();
  });

  function descricoesDosCatalogos(): (string | null)[] {
    return [campo('#f-fada-regra'), campo('#f-fada-base-legal')].map((c) =>
      c.getAttribute('aria-describedby'),
    );
  }

  it('prioriza o motivo da página sobre os carregamentos', () => {
    iniciarCarregamentos();
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
    expect(descricoesDosCatalogos()).toEqual([
      'motivo-da-pagina f-fada-regra-falta',
      'motivo-da-pagina',
    ]);
    passo.store.salvando.set(false);
    passo.fixture.detectChanges();
    expect(descricoesDosCatalogos()).toEqual([
      'f-fada-regras-carregando f-fada-regra-falta',
      'f-fada-bases-legais-carregando',
    ]);
  });

  it('não cita o motivo da edição em consulta', () => {
    bloquear('gravação');
    expect(campo('#f-fada-fator').getAttribute('aria-describedby')).toContain('motivo-da-pagina');
    passo.store.remoteSnapshot.set({
      situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
    } as never);
    passo.fixture.detectChanges();
    expect(
      (passo.fixture.nativeElement as HTMLElement).querySelector(
        '[aria-describedby~="motivo-da-pagina"]',
      ),
    ).toBeNull();
  });

  function prepararRecusas(): void {
    const recusa = [{ codigo: 'invalido', mensagem: 'Valor recusado.', pagina: null }];
    passo.componente['recusasPorCampo'].set(
      new Map([
        ['regra', recusa],
        ['dadoElegibilidade', recusa],
      ]),
    );
    passo.store.patchObjectSection('fada', { dadoElegibilidadeCodigo: 'DADO_AUSENTE' });
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
  }

  it('ordena motivo, falta, ajuda, erro e recusa nos campos correspondentes', () => {
    prepararRecusas();
    expect(campo('#f-fada-regra').getAttribute('aria-describedby')).toBe(
      'motivo-da-pagina f-fada-regra-falta f-fada-regra-recusa',
    );
    expect(campo('#f-fada-elegibilidade').getAttribute('aria-describedby')).toBe(
      'motivo-da-pagina f-fada-elegibilidade-ajuda f-fada-elegibilidade-erro f-fada-dadoElegibilidade-recusa',
    );
  });
});
