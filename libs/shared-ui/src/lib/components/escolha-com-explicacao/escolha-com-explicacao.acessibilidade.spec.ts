import { ComponentFixture } from '@angular/core/testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EscolhaComExplicacaoComponent } from './escolha-com-explicacao';
import {
  type EntradasDaEscolha,
  OPCOES,
  RECUSA,
  aplicar,
  montar,
} from './escolha-com-explicacao.testing';

const COM_OPCOES: Partial<EntradasDaEscolha> = {
  opcoes: OPCOES,
  instrucao: 'Escolha uma opção.',
  textoDeObrigatoriedade: '(obrigatório)',
};

describe('EscolhaComExplicacaoComponent: acessibilidade', () => {
  let fixture: ComponentFixture<EscolhaComExplicacaoComponent>;

  beforeEach(() => {
    fixture = montar();
  });

  afterEach(() => fixture.nativeElement.remove());

  async function violacoes(): Promise<unknown[]> {
    const resultado = await axe.run(fixture.nativeElement, {
      rules: { region: { enabled: false } },
    });
    return resultado.violations;
  }

  it.each<[string, Partial<EntradasDaEscolha>]>([
    ['opções, nenhuma marcada', COM_OPCOES],
    ['uma opção marcada', { ...COM_OPCOES, valor: 'NENHUM' }],
    ['recusa ativa', { ...COM_OPCOES, recusas: [RECUSA] }],
    ['falta dita pela tela', { ...COM_OPCOES, falta: 'Escolha o efeito do recurso.' }],
    [
      'recusa a conferir com nota',
      { ...COM_OPCOES, recusasAConferir: [RECUSA], notaDasRecusasAConferir: 'A conferir.' },
    ],
    ['opções ainda carregando', { opcoes: [], situacao: 'carregando' }],
    ['falha ao carregar as opções', { opcoes: [], situacao: 'falhou', recusas: [RECUSA] }],
    ['lista vazia', { opcoes: [] }],
    ['opção sem explicação', { opcoes: [{ codigo: 'A', rotulo: 'Opção A' }] }],
  ])('não tem violações com %s', async (_nome, entradas) => {
    aplicar(fixture, entradas);

    expect(await violacoes()).toEqual([]);
  });

  it('a falta dita pela tela marca o grupo e cada opção como inválidos e descreve o grupo', () => {
    aplicar(fixture, { ...COM_OPCOES, falta: 'Escolha o efeito do recurso.' });

    const grupo = fixture.nativeElement.querySelector('#grupo-grupo') as HTMLElement;
    const mensagem = document.getElementById('grupo-falta');
    expect(grupo.getAttribute('aria-invalid')).toBe('true');
    expect(grupo.getAttribute('aria-describedby')).toBe('grupo-falta');
    expect(mensagem?.getAttribute('role')).toBe('alert');
    expect(mensagem?.textContent?.trim()).toBe('Escolha o efeito do recurso.');
    const opcao = fixture.nativeElement.querySelector('#grupo-opcao-TODOS') as HTMLInputElement;
    expect(opcao.getAttribute('aria-invalid')).toBe('true');
  });

  it('sem falta nem recusa, o grupo não é marcado como inválido', () => {
    aplicar(fixture, COM_OPCOES);

    const grupo = fixture.nativeElement.querySelector('#grupo-grupo') as HTMLElement;
    expect(grupo.hasAttribute('aria-invalid')).toBe(false);
    expect(document.getElementById('grupo-falta')).toBeNull();
  });

  it('cada opção tem nome acessível e a explicação como descrição', () => {
    aplicar(fixture, COM_OPCOES);

    const campo = fixture.nativeElement.querySelector('#grupo-opcao-TODOS') as HTMLInputElement;
    const rotulos = campo.labels;
    const descricao = document.getElementById('grupo-explicacao-TODOS');
    expect(rotulos?.[0].textContent?.trim()).toBe('Todos os recursos');
    expect(descricao?.textContent?.trim()).toBe('Todos os recursos suspendem o resultado.');
    expect(campo.getAttribute('aria-describedby')).toContain('grupo-explicacao-TODOS');
  });
});
