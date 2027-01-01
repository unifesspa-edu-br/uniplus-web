import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { criterio, montarPassoDeDesempate, PassoDeDesempate } from './desempate.component.testing';

const motivo = signal<string | null>('motivo-da-edicao');
let passo: PassoDeDesempate;
let aviso: HTMLParagraphElement;

function elemento(seletor: string): HTMLElement {
  const resultado = (passo.fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
    seletor,
  );
  if (!resultado) throw new Error(`Elemento ausente: ${seletor}`);
  return resultado;
}

function clicar(seletor: string): void {
  elemento(seletor).click();
  passo.fixture.detectChanges();
}

function pararPorGravacaoSemResposta(): void {
  const gravacao = TestBed.inject(GravacaoDoProcesso);
  void gravacao.gravarPasso('classificacao', {}, () => NEVER, 'Desempate');
  gravacao.enviando.set(false);
}

describe('Desempate com a edição parada', () => {
  beforeEach(async () => {
    motivo.set('motivo-da-edicao');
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
  });
  afterEach(() => {
    aviso.remove();
    passo.fixture.nativeElement.remove();
    passo.controller.verify();
  });

  it.each([
    ['gravação em andamento', () => passo.store.salvando.set(true)],
    ['gravação sem resposta', pararPorGravacaoSemResposta],
    ['releitura pendente', () => passo.store.releituraPendente.set(true)],
  ])('mantém botões acessíveis e recusa ações durante %s', (_descricao, parar) => {
    parar();
    passo.fixture.detectChanges();
    expect(passo.store.aceitaEdicao()).toBe(false);
    const criterios = structuredClone(passo.store.draft().desempate);
    for (const seletor of [
      '#desempate-acrescentar',
      '#desemp-remover-1',
      '#desemp-subir-1',
      '#desemp-descer-1',
      '#desemp-subir-0',
      '#desemp-descer-2',
    ]) {
      const botao = elemento(seletor);
      expect(botao.hasAttribute('disabled')).toBe(false);
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.getAttribute('aria-describedby')).toBe(aviso.id);
      clicar(seletor);
      expect(passo.store.draft().desempate).toEqual(criterios);
    }
  });

  it('descreve os grupos durante a parada', () => {
    passo.store.releituraPendente.set(true);
    passo.fixture.detectChanges();
    const grupos = (passo.fixture.nativeElement as HTMLElement).querySelectorAll(
      'sel-criterio-de-desempate[role="group"]',
    );
    expect(grupos).toHaveLength(3);
    for (const grupo of grupos) expect(grupo.getAttribute('aria-describedby')).toBe(aviso.id);
  });

  it('informa os limites de movimento sem retirar os botões do teclado', () => {
    for (const [seletor, id, texto] of [
      ['#desemp-subir-0', 'desemp-subir-motivo-0', 'Este já é o primeiro critério da lista.'],
      ['#desemp-descer-2', 'desemp-descer-motivo-2', 'Este já é o último critério da lista.'],
    ]) {
      const botao = elemento(seletor);
      expect(botao.hasAttribute('disabled')).toBe(false);
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.getAttribute('aria-describedby')).toBe(id);
      expect(elemento(`#${id}`).classList.contains('sr-only')).toBe(true);
      expect(elemento(`#${id}`).textContent?.trim()).toBe(texto);
    }
    expect(
      (passo.fixture.nativeElement as HTMLElement).querySelector('#desemp-subir-motivo-1'),
    ).toBeNull();
    expect(
      (passo.fixture.nativeElement as HTMLElement).querySelector('#desemp-descer-motivo-1'),
    ).toBeNull();
  });

  it.each([
    ['#desemp-subir-1', '#desemp-subir-0'],
    ['#desemp-descer-1', '#desemp-descer-2'],
  ])('mantém o foco ao mover %s para o limite', (origem, destino) => {
    document.body.appendChild(passo.fixture.nativeElement);
    elemento(origem).focus();
    clicar(origem);
    expect(document.activeElement).toBe(elemento(destino));
    passo.fixture.nativeElement.remove();
  });

  it('anuncia uma única vez o carregamento dos catálogos para todos os critérios', () => {
    const catalogos = TestBed.inject(CatalogosDeClassificacao);
    catalogos.desempate.carregando.set(true);
    passo.fixture.detectChanges();
    const raiz = passo.fixture.nativeElement as HTMLElement;
    expect(raiz.querySelectorAll('#desemp-catalogos-carregando')).toHaveLength(1);
    const anuncio = elemento('#desemp-catalogos-carregando');
    expect(anuncio.classList.contains('sr-only')).toBe(true);
    expect(anuncio.textContent?.trim()).toBe('Aguarde o carregamento dos catálogos de regras.');
    for (let indice = 0; indice < 3; indice++) {
      expect(elemento(`#desemp-regra-${indice}`).getAttribute('aria-describedby')).toContain(
        anuncio.id,
      );
    }
    catalogos.desempate.carregando.set(false);
    passo.fixture.detectChanges();
    expect(raiz.querySelector('#desemp-catalogos-carregando')).toBeNull();
  });

  it('não cria descrição vazia quando o motivo é nulo', () => {
    motivo.set(null);
    passo.store.releituraPendente.set(true);
    passo.fixture.detectChanges();
    expect(elemento('#desempate-acrescentar').getAttribute('aria-disabled')).toBe('true');
    expect(elemento('#desempate-acrescentar').hasAttribute('aria-describedby')).toBe(false);
  });
});
