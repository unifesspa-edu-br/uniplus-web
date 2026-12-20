import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  configurarLista,
  falha,
  listar,
  montarLista,
  obter,
  sucesso,
  unidade,
} from './rascunhos-importados.testing';

let tela: ReturnType<typeof montarLista>;
function elemento(): HTMLElement {
  return tela.nativeElement as HTMLElement;
}
function botao(): HTMLButtonElement {
  return Array.from(elemento().querySelectorAll('button')).find((controle) =>
    controle.textContent?.includes('Tentar de novo'),
  ) as HTMLButtonElement;
}
function descricaoDe(controle: Element): string | undefined {
  const identificador = controle.getAttribute('aria-describedby');
  expect(identificador).toBeTruthy();
  return document.getElementById(identificador as string)?.textContent?.trim();
}
function proximaPagina(): HTMLButtonElement {
  return elemento().querySelector('[data-pager="next"]') as HTMLButtonElement;
}
function abrirTentativa() {
  const resposta = new Subject<typeof falha>();
  listar.mockReturnValueOnce(of(falha)).mockReturnValue(resposta);
  tela = montarLista();
  botao().click();
  tela.detectChanges();
  return resposta;
}
function abrirPagina() {
  const resposta = new Subject<typeof sucesso>();
  listar.mockReturnValueOnce(of(sucesso)).mockReturnValue(resposta);
  tela = montarLista();
  proximaPagina().click();
  tela.detectChanges();
  return resposta;
}

describe('Motivos dos processos importados', () => {
  beforeEach(configurarLista);
  afterEach(() => {
    tela.destroy();
    elemento().remove();
  });

  it('explica a nova tentativa durante a leitura', () => {
    abrirTentativa();
    expect(botao().getAttribute('aria-disabled')).toBe('true');
    expect(descricaoDe(botao())).toBe(
      'Aguarde: a lista de processos importados já está sendo carregada.',
    );
  });
  it('recusa outra tentativa durante a leitura', () => {
    abrirTentativa();
    botao().click();
    expect(listar).toHaveBeenCalledTimes(2);
  });
  it('remove o motivo ao terminar a leitura', () => {
    const resposta = abrirTentativa();
    resposta.next(falha);
    tela.detectChanges();
    expect(document.getElementById('rascunhos-importados-leitura-motivo')).toBeNull();
    expect(botao().getAttribute('aria-describedby')).toBeNull();
  });
  it('explica a indisponibilidade dos controles de paginação', () => {
    abrirPagina();
    const controles = elemento().querySelectorAll('[data-pager]');
    expect(controles).toHaveLength(3);
    for (const controle of controles) {
      expect(controle.getAttribute('aria-disabled')).toBe('true');
      expect(controle.getAttribute('aria-describedby')).toBe('rascunhos-importados-carga-motivo');
      expect(descricaoDe(controle)).toBe('Aguarde a lista terminar de carregar.');
    }
  });
  it('recusa outra página durante a carga', () => {
    abrirPagina();
    proximaPagina().click();
    expect(listar).toHaveBeenCalledTimes(2);
  });
  it('restaura os motivos de paginação ao terminar a carga', () => {
    const resposta = abrirPagina();
    resposta.next(sucesso);
    tela.detectChanges();
    expect(document.getElementById('rascunhos-importados-carga-motivo')).toBeNull();
    expect(proximaPagina().getAttribute('aria-disabled')).toBeNull();
    const anterior = elemento().querySelector('[data-pager="prev"]') as Element;
    expect(anterior.getAttribute('aria-disabled')).toBe('true');
    expect(descricaoDe(anterior)).toBe('Você já está na primeira página.');
    expect(
      elemento().querySelector('[data-pager="page-size"]')?.getAttribute('aria-disabled'),
    ).toBeNull();
  });
  it('distingue a leitura de unidades da carga da lista', () => {
    const resposta = new Subject<typeof unidade>();
    listar.mockReturnValueOnce(of(falha)).mockReturnValue(of(sucesso));
    obter.mockReturnValue(resposta);
    tela = montarLista();
    botao().click();
    tela.detectChanges();
    expect(descricaoDe(botao())).toBe(
      'Aguarde: a lista de processos importados já está sendo carregada.',
    );
    expect(document.getElementById('rascunhos-importados-carga-motivo')).toBeNull();
  });
  it('mantém identificadores de descrição únicos', () => {
    obter.mockReturnValue(of(falha));
    abrirPagina();
    expect(document.getElementById('rascunhos-importados-leitura-motivo')).not.toBeNull();
    const identificadores = Array.from(document.querySelectorAll('[id]'), (no) => no.id);
    expect(new Set(identificadores).size).toBe(identificadores.length);
    expect(document.getElementById('rascunhos-importados-carga-motivo')).not.toBeNull();
  });
});
