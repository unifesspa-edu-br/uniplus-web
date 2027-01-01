import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { criterio, montarPassoDeDesempate, PassoDeDesempate } from './desempate.component.testing';

let passo: PassoDeDesempate;
let aviso: HTMLParagraphElement;
const motivo = signal<string | null>('motivo-da-edicao');

function raiz(): HTMLElement {
  return passo.fixture.nativeElement as HTMLElement;
}

function elemento(seletor: string): HTMLElement {
  const resultado = raiz().querySelector<HTMLElement>(seletor);
  if (!resultado) throw new Error(`Elemento ausente: ${seletor}`);
  return resultado;
}

describe('Limites e descrições do desempate', () => {
  beforeEach(async () => {
    aviso = document.createElement('p');
    aviso.id = 'motivo-da-edicao';
    document.body.appendChild(aviso);
    passo = await montarPassoDeDesempate([
      { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: motivo },
    ]);
    passo.store.patchSection('desempate', [
      criterio({ regraCodigo: 'DESEMPATE_MAIOR_IDADE' }),
      criterio({ regraCodigo: 'DESEMPATE_IDOSO', idadeMinima: '60' }),
      criterio({ regraCodigo: 'DESEMPATE_CONDICAO_SOBRE_DADO' }),
    ]);
    passo.fixture.detectChanges();
    document.body.appendChild(raiz());
  });
  afterEach(() => {
    aviso.remove();
    raiz().remove();
    passo.controller.verify();
  });

  it.each([
    ['subir', 0, 'Este já é o primeiro critério da lista.'],
    ['descer', 2, 'Este já é o último critério da lista.'],
  ])('descreve o limite de %s', (direcao, indice, texto) => {
    const id = `desemp-${direcao}-motivo-${indice}`;
    const descricao = elemento(`#${id}`);
    expect(descricao.classList.contains('sr-only')).toBe(true);
    expect(descricao.textContent?.trim()).toBe(texto);
  });

  it.each([
    ['subir', 0],
    ['descer', 2],
  ])('associa o botão de %s ao limite', (direcao, indice) => {
    const botao = elemento(`#desemp-${direcao}-${indice}`);
    expect(botao.hasAttribute('disabled')).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe(`desemp-${direcao}-motivo-${indice}`);
  });

  it('não apresenta descrições de limite no meio', () => {
    expect(raiz().querySelector('#desemp-subir-motivo-1')).toBeNull();
    expect(raiz().querySelector('#desemp-descer-motivo-1')).toBeNull();
  });

  it.each([
    ['subir', 0],
    ['descer', 2],
  ])('prioriza a parada no limite de %s', (direcao, indice) => {
    passo.store.releituraPendente.set(true);
    passo.fixture.detectChanges();
    expect(elemento(`#desemp-${direcao}-${indice}`).getAttribute('aria-describedby')).toBe(
      aviso.id,
    );
  });

  it('anuncia o carregamento dos catálogos em cada critério', () => {
    TestBed.inject(CatalogosDeClassificacao).desempate.carregando.set(true);
    passo.fixture.detectChanges();
    expect(raiz().querySelectorAll('#desemp-catalogos-carregando')).toHaveLength(1);
    const anuncio = elemento('#desemp-catalogos-carregando');
    expect(anuncio.classList.contains('sr-only')).toBe(true);
    expect(anuncio.textContent?.trim()).toBe('Aguarde o carregamento dos catálogos de regras.');
    for (let indice = 0; indice < 3; indice++) {
      expect(elemento(`#desemp-regra-${indice}`).getAttribute('aria-describedby')).toContain(
        anuncio.id,
      );
    }
  });

  it('retira o anúncio dos catálogos após o carregamento', () => {
    const catalogos = TestBed.inject(CatalogosDeClassificacao);
    catalogos.desempate.carregando.set(true);
    passo.fixture.detectChanges();
    catalogos.desempate.carregando.set(false);
    passo.fixture.detectChanges();
    expect(raiz().querySelector('#desemp-catalogos-carregando')).toBeNull();
    for (let indice = 0; indice < 3; indice++) {
      expect(
        elemento(`#desemp-regra-${indice}`).getAttribute('aria-describedby') ?? '',
      ).not.toContain('desemp-catalogos-carregando');
    }
  });

  it('mantém identificadores únicos e descrições existentes no documento', () => {
    passo.store.releituraPendente.set(true);
    passo.fixture.detectChanges();
    const ids = Array.from(document.querySelectorAll('[id]'), (item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of raiz().querySelectorAll('[aria-describedby]')) {
      for (const id of (item.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)) {
        expect(document.getElementById(id)).not.toBeNull();
      }
    }
  });
});
