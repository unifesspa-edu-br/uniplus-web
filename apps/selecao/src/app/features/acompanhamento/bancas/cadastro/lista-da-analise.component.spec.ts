import { TestBed } from '@angular/core/testing';
import { OrigemDaListaDeConferenciaCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import type { ListaDaAnalise } from './analise-das-bancas';
import { ListaDaAnaliseComponent } from './lista-da-analise.component';

const SEM_LISTA: ListaDaAnalise = {
  emVigor: null,
  aviso: null,
  julgaRecurso: false,
  revisao: '"0"',
};

const ITENS = [{ chave: 'identidade', texto: 'O documento está legível' }];

const ESCOLHIDA: ListaDaAnalise = {
  ...SEM_LISTA,
  emVigor: {
    origem: {
      codigo: OrigemDaListaDeConferenciaCodigo.ESCOLHIDA_PELA_UNIDADE,
      rotulo: 'Escolhida pela unidade',
    },
    listaId: 'documentos',
    codigo: 'DOCUMENTOS',
    nome: 'Conferência de documentos',
    itens: ITENS,
    escolhidaEm: '2026-12-20T13:30:00Z',
    escolhidaPorNome: 'Pessoa de Teste',
  },
};

const DO_EDITAL: ListaDaAnalise = {
  ...SEM_LISTA,
  emVigor: {
    origem: {
      codigo: OrigemDaListaDeConferenciaCodigo.DECLARADA_NO_EDITAL,
      rotulo: 'Declarada no edital',
    },
    listaId: null,
    codigo: null,
    nome: null,
    itens: ITENS,
    escolhidaEm: null,
    escolhidaPorNome: null,
  },
};

async function montar(lista: ListaDaAnalise, podeAlterar = true): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(ListaDaAnaliseComponent);
  fixture.componentRef.setInput('lista', lista);
  fixture.componentRef.setInput('titulo', 'Análise documental');
  fixture.componentRef.setInput('podeAlterar', podeAlterar);
  await fixture.whenStable();
  return fixture.nativeElement;
}

const texto = (raiz: HTMLElement): string => raiz.textContent?.replace(/\s+/g, ' ') ?? '';
const botao = (raiz: HTMLElement) => raiz.querySelector('button');

describe('ListaDaAnaliseComponent', () => {
  it('mostra a lista em vigor, os itens, quem escolheu e o botão de trocar', async () => {
    const raiz = await montar(ESCOLHIDA);

    expect(texto(raiz)).toContain(
      'Conferência de documentos (DOCUMENTOS). Escolhida pela unidade.',
    );
    expect(texto(raiz)).toContain('O documento está legível');
    expect(texto(raiz)).toContain('Escolha registrada por Pessoa de Teste em');
    expect(botao(raiz)?.textContent?.trim()).toBe('Trocar lista de Análise documental');
  });

  it('da lista do edital mostra só os itens, sem campos vazios', async () => {
    const raiz = await montar(DO_EDITAL);

    expect(texto(raiz)).toContain('Lista declarada no edital.');
    expect(texto(raiz)).not.toContain('()');
    expect(texto(raiz)).not.toContain('Escolha registrada');
  });

  it('sem lista, mostra o aviso como a API o escreveu', async () => {
    const raiz = await montar({ ...SEM_LISTA, aviso: 'Análise sem lista de conferência' });

    expect(raiz.querySelector('ui-alert')?.textContent).toContain(
      'Análise sem lista de conferência',
    );
    expect(botao(raiz)?.textContent?.trim()).toBe('Escolher lista de Análise documental');
  });

  it('na análise de recurso sem lista, diz que a escolha é opcional, sem aviso', async () => {
    const raiz = await montar({ ...SEM_LISTA, julgaRecurso: true });

    expect(texto(raiz)).toContain('a escolha é opcional');
    expect(raiz.querySelector('ui-alert')).toBeNull();
  });

  it('para quem só consulta, não mostra ação', async () => {
    const raiz = await montar(ESCOLHIDA, false);

    expect(botao(raiz)).toBeNull();
  });
});
