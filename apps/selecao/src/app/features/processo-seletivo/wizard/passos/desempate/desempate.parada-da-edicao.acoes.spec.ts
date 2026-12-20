import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { criterio, montarPassoDeDesempate, PassoDeDesempate } from './desempate.component.testing';

let passo: PassoDeDesempate;
let aviso: HTMLParagraphElement;
const motivo = signal<string | null>('motivo-da-edicao');

function botao(seletor: string): HTMLButtonElement {
  const resultado = (passo.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
    seletor,
  );
  if (!resultado) throw new Error(`Botão ausente: ${seletor}`);
  return resultado;
}

function semResposta(): void {
  const gravacao = TestBed.inject(GravacaoDoProcesso);
  void gravacao.gravarPasso('classificacao', {}, () => NEVER, 'Desempate');
  gravacao.enviando.set(false);
}

const paradas = [
  ['gravação em andamento', () => passo.store.salvando.set(true)],
  ['gravação sem resposta', semResposta],
  ['releitura pendente', () => passo.store.releituraPendente.set(true)],
] as const;

const botoes = [
  ['acrescentar', '#desempate-acrescentar'],
  ['remover', '#desemp-remover-1'],
  ['subir', '#desemp-subir-1'],
  ['descer', '#desemp-descer-1'],
] as const;

describe('Ações de desempate durante a parada', () => {
  beforeEach(async () => {
    aviso = document.createElement('p');
    aviso.id = 'motivo-da-edicao';
    document.body.appendChild(aviso);
    passo = await montarPassoDeDesempate([
      { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: motivo },
    ]);
    passo.store.patchSection('desempate', [
      criterio({ regraCodigo: 'DESEMPATE_MAIOR_IDADE' }),
      criterio({ regraCodigo: 'DESEMPATE_IDOSO' }),
      criterio({ regraCodigo: 'DESEMPATE_CONDICAO_SOBRE_DADO' }),
    ]);
    passo.fixture.detectChanges();
  });
  afterEach(() => {
    aviso.remove();
    passo.fixture.nativeElement.remove();
    passo.controller.verify();
  });

  for (const [nome, seletor] of botoes) {
    it.each(paradas)(`${nome}: permanece no teclado durante %s`, (_descricao, parar) => {
      parar();
      passo.fixture.detectChanges();
      expect(botao(seletor).disabled).toBe(false);
    });
    it.each(paradas)(`${nome}: informa indisponibilidade durante %s`, (_descricao, parar) => {
      parar();
      passo.fixture.detectChanges();
      expect(botao(seletor).getAttribute('aria-disabled')).toBe('true');
    });
    it.each(paradas)(`${nome}: descreve o motivo durante %s`, (_descricao, parar) => {
      parar();
      passo.fixture.detectChanges();
      expect(botao(seletor).getAttribute('aria-describedby')).toBe(aviso.id);
    });
    it.each(paradas)(`${nome}: recusa o clique durante %s`, (_descricao, parar) => {
      parar();
      passo.fixture.detectChanges();
      const antes = structuredClone(passo.store.draft().desempate);
      botao(seletor).dispatchEvent(new MouseEvent('click', { bubbles: true }));
      passo.fixture.detectChanges();
      expect(passo.store.draft().desempate).toEqual(antes);
    });
    it(`${nome}: funciona com edição liberada`, () => {
      const antes = structuredClone(passo.store.draft().desempate);
      expect(botao(seletor).getAttribute('aria-disabled')).toBeNull();
      expect(botao(seletor).getAttribute('aria-describedby')).not.toBe(aviso.id);
      botao(seletor).click();
      passo.fixture.detectChanges();
      expect(passo.store.draft().desempate).not.toEqual(antes);
    });
  }

  it('não descreve grupos em consulta', () => {
    passo.store.publicacaoNaoConfirmada.set(true);
    passo.fixture.detectChanges();
    const grupos = (passo.fixture.nativeElement as HTMLElement).querySelectorAll(
      'sel-criterio-de-desempate[role="group"]',
    );
    expect(grupos).toHaveLength(3);
    for (const grupo of grupos) expect(grupo.getAttribute('aria-describedby')).toBeNull();
  });
});
