import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { FASES } from '../abas-do-formulario.testing';
import { AcrescimoDeFormularioComponent } from './acrescimo.component';

function montar(comMotivo = true) {
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      ...(comMotivo
        ? [{ provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: signal('motivo-da-pagina') }]
        : []),
    ],
  });
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set('processo-1');
  const tela = TestBed.createComponent(AcrescimoDeFormularioComponent);
  tela.componentRef.setInput('fases', FASES);
  tela.componentRef.setInput('modelos', []);
  tela.componentRef.setInput('codigosEmUso', []);
  tela.detectChanges();
  return { tela, store, host: tela.nativeElement as HTMLElement };
}

type Contexto = ReturnType<typeof montar>;
function campo(contexto: Contexto, id: string): HTMLInputElement {
  return contexto.host.querySelector(`#${id}`) as HTMLInputElement;
}
function mudar(contexto: Contexto, id: string, valor: string, evento: string): void {
  const elemento = campo(contexto, id);
  elemento.value = valor;
  elemento.dispatchEvent(new Event(evento));
  contexto.tela.detectChanges();
}
function fase(contexto: Contexto): void {
  mudar(contexto, 'form-nova-fase', 'AVALIACAO', 'change');
}
function codigo(contexto: Contexto, valor: string): void {
  mudar(contexto, 'form-novo-codigo', valor, 'input');
}
function textoDaRazao(contexto: Contexto): string | undefined {
  const id = campo(contexto, 'form-acrescentar').getAttribute('aria-describedby');
  const span = id === null ? null : contexto.host.querySelector(`span.sr-only[id="${id}"]`);
  return span?.textContent?.trim();
}

function verificarCliqueIndisponivel(contexto: Contexto): void {
  const recebeu = vi.fn();
  contexto.tela.componentInstance.acrescentou.subscribe(recebeu);
  const botao = campo(contexto, 'form-acrescentar');
  document.body.appendChild(contexto.host);
  expect(botao.getAttribute('aria-disabled')).toBe('true');
  botao.focus();
  botao.click();
  expect(recebeu).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(botao);
  contexto.host.remove();
}

describe('Motivos para acrescentar formulário', () => {
  it('explica a fase ausente e mantém o botão no teclado', () => {
    const contexto = montar();
    const botao = campo(contexto, 'form-acrescentar');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('disabled')).toBeNull();
    expect(textoDaRazao(contexto)).toBe('Escolha a fase em que o candidato responde.');
  });
  it('explica o código vazio depois de escolher a fase', () => {
    const contexto = montar();
    fase(contexto);
    expect(textoDaRazao(contexto)).toBe('Informe o código do formulário.');
  });
  it('aponta o erro visível do código inválido', () => {
    const contexto = montar();
    fase(contexto);
    codigo(contexto, '1x');
    expect(campo(contexto, 'form-acrescentar').getAttribute('aria-describedby')).toBe(
      'form-novo-codigo-erro',
    );
  });
  it('recusa o clique indisponível e conserva o foco', () => {
    const contexto = montar();
    const recebeu = vi.fn();
    contexto.tela.componentInstance.acrescentou.subscribe(recebeu);
    const botao = campo(contexto, 'form-acrescentar');
    document.body.appendChild(contexto.host);
    botao.focus();
    botao.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(recebeu).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(botao);
    contexto.host.remove();
  });
  it('recusa código vazio e conserva o foco', () => {
    const contexto = montar();
    fase(contexto);
    verificarCliqueIndisponivel(contexto);
  });
  it('recusa código inválido e conserva o foco', () => {
    const contexto = montar();
    fase(contexto);
    codigo(contexto, '1x');
    verificarCliqueIndisponivel(contexto);
  });
  it('recusa código repetido, aponta o erro e conserva o foco', () => {
    const contexto = montar();
    contexto.tela.componentRef.setInput('codigosEmUso', ['LAUDO']);
    fase(contexto);
    codigo(contexto, 'LAUDO');
    expect(campo(contexto, 'form-acrescentar').getAttribute('aria-describedby')).toBe(
      'form-novo-codigo-erro',
    );
    expect(contexto.host.querySelector('#form-novo-codigo-erro')?.textContent?.trim()).toBe(
      'Já existe um formulário com este código.',
    );
    verificarCliqueIndisponivel(contexto);
  });
  it('recusa durante a parada e conserva o foco', () => {
    const contexto = montar();
    fase(contexto);
    codigo(contexto, 'LAUDO');
    contexto.store.salvando.set(true);
    contexto.tela.detectChanges();
    verificarCliqueIndisponivel(contexto);
  });
  it('não indica indisponibilidade quando está pronto', () => {
    const contexto = montar();
    fase(contexto);
    codigo(contexto, 'LAUDO');
    expect(campo(contexto, 'form-acrescentar').getAttribute('aria-disabled')).toBeNull();
    expect(campo(contexto, 'form-acrescentar').getAttribute('aria-describedby')).toBeNull();
  });
  it('prioriza o motivo da página quando a edição está parada', () => {
    const contexto = montar();
    contexto.store.salvando.set(true);
    contexto.tela.detectChanges();
    const botao = campo(contexto, 'form-acrescentar');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    const ids = botao.getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(ids[0]).toBe('motivo-da-pagina');
    expect(contexto.host.querySelector(`#${ids[1]}`)?.textContent?.trim()).toBe(
      'Escolha a fase em que o candidato responde.',
    );
  });
  it('os campos parados citam primeiro o motivo e preservam ajuda e erro', () => {
    const contexto = montar();
    codigo(contexto, '1x');
    contexto.store.salvando.set(true);
    contexto.tela.detectChanges();
    expect(campo(contexto, 'form-nova-fase').getAttribute('aria-describedby')).toBe(
      'motivo-da-pagina',
    );
    expect(campo(contexto, 'form-novo-modelo').getAttribute('aria-describedby')).toBe(
      'motivo-da-pagina form-novo-modelo-ajuda',
    );
    expect(campo(contexto, 'form-novo-codigo').getAttribute('aria-describedby')).toBe(
      'motivo-da-pagina form-novo-codigo-ajuda form-novo-codigo-erro',
    );
    for (const id of ['form-nova-fase', 'form-novo-modelo', 'form-novo-codigo'])
      expect(campo(contexto, id).disabled).toBe(true);
  });
  it('os campos liberados não citam o motivo da página', () => {
    const contexto = montar();
    expect(campo(contexto, 'form-nova-fase').getAttribute('aria-describedby')).toBeNull();
    expect(campo(contexto, 'form-novo-modelo').getAttribute('aria-describedby')).toBe(
      'form-novo-modelo-ajuda',
    );
    expect(campo(contexto, 'form-novo-codigo').getAttribute('aria-describedby')).toBe(
      'form-novo-codigo-ajuda',
    );
  });
  it('não escreve id vazio quando o contrato usa o padrão nulo', () => {
    const contexto = montar(false);
    contexto.store.salvando.set(true);
    contexto.tela.detectChanges();
    expect(campo(contexto, 'form-nova-fase').getAttribute('aria-describedby')).toBeNull();
    expect(campo(contexto, 'form-novo-modelo').getAttribute('aria-describedby')).toBe(
      'form-novo-modelo-ajuda',
    );
  });
});
