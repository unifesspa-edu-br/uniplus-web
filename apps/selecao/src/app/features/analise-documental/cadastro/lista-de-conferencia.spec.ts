import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import type { ItemDeConferenciaDto } from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { MarcacaoFeita } from './conferencia';
import { ListaDeConferenciaComponent } from './lista-de-conferencia.component';

const ITENS: readonly ItemDeConferenciaDto[] = Array.from({ length: 200 }, (_, indice) => ({
  chave: `c${indice + 1}`,
  texto: `Item ${indice + 1} da conferência`,
}));
const SALTAR = 'Ir para o próximo item sem resposta';

describe('lista de conferência', () => {
  let fixture: ComponentFixture<ListaDeConferenciaComponent>;
  let marcacoes: MarcacaoFeita[];

  beforeEach(() => {
    fixture = TestBed.createComponent(ListaDeConferenciaComponent);
    marcacoes = [];
    fixture.componentInstance.marcou.subscribe((marcacao) => marcacoes.push(marcacao));
    definir('itens', ITENS);
    document.body.appendChild(fixture.nativeElement);
  });

  afterEach(() => {
    fixture.destroy();
    document.body.replaceChildren();
  });

  function definir(entrada: string, valor: unknown): void {
    fixture.componentRef.setInput(entrada, valor);
    fixture.detectChanges();
  }

  const elemento = () => fixture.nativeElement as HTMLElement;
  const texto = () => elemento().textContent?.replace(/\s+/g, ' ') ?? '';
  const grupos = () => Array.from(elemento().querySelectorAll('fieldset'));
  const radios = (indice: number) => Array.from(grupos()[indice].querySelectorAll('input'));
  const anuncio = () => elemento().querySelector('[role="status"]')?.textContent?.trim();
  const limpar = (indice: number) => grupos()[indice].querySelector('button');
  const descricao = (indice: number) =>
    (grupos()[indice].getAttribute('aria-describedby')?.split(' ') ?? [])
      .map((id) => document.getElementById(id)?.textContent?.trim())
      .join(' | ');
  const botoes = () =>
    Array.from(elemento().querySelectorAll('button')).filter(
      (botao) => botao.textContent?.trim() === SALTAR,
    );

  function marcar(indice: number, opcao = 0): void {
    radios(indice)[opcao].click();
    fixture.detectChanges();
  }

  function saltar(): number {
    botoes()[0].click();
    return grupos().findIndex((grupo) => grupo.contains(document.activeElement));
  }

  it('tem um grupo de opções por item, com o texto do item como legenda', () => {
    expect(grupos()).toHaveLength(200);
    expect(grupos()[199].querySelector('legend')?.textContent?.trim()).toBe(
      'Item 200 da conferência',
    );
    expect(new Set(radios(0).map((radio) => radio.name)).size).toBe(1);
    expect(radios(0)[0].name).not.toBe(radios(1)[0].name);
    expect(
      Array.from(grupos()[0].querySelectorAll('label'), (rotulo) => rotulo.textContent?.trim()),
    ).toEqual(['Atendido', 'Não atendido', 'Não se aplica']);
  });

  it('informa cada mudança e diz por escrito quantas faltam, sem anunciar a cada item', () => {
    marcar(0);
    marcar(1, 2);

    expect(marcacoes).toEqual([
      { chave: 'c1', resposta: 'ATENDIDO' },
      { chave: 'c2', resposta: 'NAO_SE_APLICA' },
    ]);
    expect(texto()).toContain('Falta responder 198 de 200 itens.');
    expect(anuncio()).toBe('');
  });

  it('limpa a resposta de um item, informa a resposta nula e devolve o foco ao item', () => {
    expect(limpar(0)).toBeNull();
    marcar(0);
    expect(limpar(0)?.getAttribute('aria-label')).toBe('Limpar resposta: Item 1 da conferência');

    limpar(0)?.click();
    fixture.detectChanges();

    expect(marcacoes.at(-1)).toEqual({ chave: 'c1', resposta: null });
    expect(radios(0).some((radio) => radio.checked)).toBe(false);
    expect(document.activeElement).toBe(radios(0)[0]);
    expect(texto()).toContain('Falta responder 200 de 200 itens.');
  });

  it('sem gravação item a item, não fala em gravação', () => {
    definir('respostas', { c1: 'ATENDIDO' });
    marcar(1);

    expect(texto()).not.toMatch(/grava/i);
    expect(radios(0)[0].checked).toBe(true);
  });

  it('diz o que está gravado, gravando e por gravar', () => {
    definir('respostas', { c1: 'ATENDIDO', c2: 'NAO_ATENDIDO' });
    definir('gravacao', {});
    expect(texto()).toContain('Gravadas: 2 de 200.');
    expect(descricao(0)).toBe('Gravada.');

    marcar(1);
    definir('gravacao', { c2: { situacao: 'por-gravar' } });
    expect(descricao(1)).toBe('Ainda não gravada. O que está gravado: Não atendido.');

    definir('gravacao', { c2: { situacao: 'gravando' } });
    expect(descricao(1)).toBe('Gravando. O que está gravado: Não atendido.');
    expect(texto()).toContain('Gravadas: 1 de 200.');
  });

  it('na falha conserva a marcação escolhida, diz o motivo e anuncia uma vez', () => {
    definir('gravacao', {});
    marcar(0);
    marcar(1);
    definir('gravacao', { c1: { situacao: 'falha', motivo: 'Sem conexão.' } });
    const primeiro = anuncio();
    definir('gravacao', {
      c1: { situacao: 'falha', motivo: 'Sem conexão.' },
      c2: { situacao: 'falha', motivo: 'Sem conexão.' },
    });

    expect(radios(0)[0].checked).toBe(true);
    expect(radios(1)[0].checked).toBe(true);
    expect(descricao(0)).toBe('Não foi gravada: Sem conexão. O que está gravado: sem marcação.');
    expect(primeiro).toBe('Há marcações que não foram gravadas. Veja o motivo em cada item.');
    expect(anuncio()).toBe(primeiro);
  });

  it('o que acaba de ser gravado não apaga a escolha ainda por gravar de outro item', () => {
    definir('gravacao', {});
    marcar(0);
    marcar(1);
    definir('gravacao', { c1: { situacao: 'gravando' }, c2: { situacao: 'por-gravar' } });

    definir('gravacao', { c1: { situacao: 'gravada' }, c2: { situacao: 'por-gravar' } });
    definir('respostas', { c1: 'ATENDIDO' });

    expect(radios(0)[0].checked).toBe(true);
    expect(radios(1)[0].checked).toBe(true);
    expect(descricao(0)).toBe('Gravada.');
  });

  it('avisa o item marcado antes do reenvio e mostra a recusa de cada item', () => {
    definir(
      'itens',
      ITENS.map((item, indice) => (indice === 0 ? { ...item, anteriorAoReenvio: true } : item)),
    );
    definir('respostas', { c1: 'ATENDIDO' });
    definir('erros', { c2: 'Marque uma resposta para este item.' });

    expect(descricao(0)).toBe('Marcado antes do reenvio. Confira.');
    expect(descricao(1)).toBe('Marque uma resposta para este item.');
    expect(radios(1).every((radio) => radio.getAttribute('aria-invalid') === 'true')).toBe(true);
    expect(grupos()[2].hasAttribute('aria-describedby')).toBe(false);
  });

  it('leva ao próximo item sem resposta a partir do último visitado, e volta ao começo', () => {
    marcar(0);
    expect(saltar()).toBe(1);
    expect(document.activeElement).toBe(radios(1)[0]);
    expect(saltar()).toBe(2);

    radios(199)[0].focus();
    expect(saltar()).toBe(1);
  });

  it('repete o salto no fim da lista longa e o tira quando nada falta', () => {
    expect(botoes()).toHaveLength(2);

    ITENS.forEach((_, indice) => marcar(indice));

    expect(botoes()).toHaveLength(0);
    expect(texto()).toContain('Os 200 itens têm resposta.');
  });

  it('desativada, não aceita marcação nem oferece saltar ou limpar', () => {
    definir('respostas', { c1: 'ATENDIDO' });
    definir('desativada', true);

    expect(grupos().every((grupo) => grupo.disabled)).toBe(true);
    expect(elemento().querySelectorAll('button')).toHaveLength(0);
  });

  it('não tem violação de estrutura nem de nomes', async () => {
    definir('itens', ITENS.slice(0, 5));
    definir('respostas', { c1: 'ATENDIDO' });
    definir('gravacao', { c2: { situacao: 'falha', motivo: 'Sem conexão.' } });

    const resultado = await axe.run(elemento(), {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations.map((violacao) => violacao.id)).toEqual([]);
  });

  it('mantém a escolha que ainda não tem estado de gravação e segue o gravado quando iguala', () => {
    definir('gravacao', {});
    marcar(0);
    marcar(1);

    definir('gravacao', { c1: { situacao: 'gravando' } });
    expect(radios(1)[0].checked).toBe(true);

    definir('gravacao', { c1: { situacao: 'gravada' } });
    definir('respostas', { c1: 'ATENDIDO', c2: 'ATENDIDO' });
    definir('respostas', { c1: 'NAO_ATENDIDO', c2: 'ATENDIDO' });
    expect(radios(0)[1].checked).toBe(true);
  });

  it('não perde a marcação trocada enquanto a anterior está sendo gravada', () => {
    definir('respostas', { c1: 'NAO_ATENDIDO' });
    definir('gravacao', {});
    marcar(0);
    definir('gravacao', { c1: { situacao: 'gravando' } });
    marcar(0, 1);
    definir('gravacao', { c1: { situacao: 'por-gravar' } });

    definir('respostas', { c1: 'ATENDIDO' });

    expect(radios(0)[1].checked).toBe(true);
    expect(descricao(0)).toBe('Ainda não gravada. O que está gravado: Atendido.');
  });

  it('sem resposta, o item não afirma que não gravou e usa «Antes desta mudança»', () => {
    definir('respostas', { c1: 'ATENDIDO' });
    definir('gravacao', {});
    marcar(0, 1);
    definir('gravacao', { c1: { situacao: 'falha', motivo: MENSAGEM_SEM_RESPOSTA } });

    expect(descricao(0)).toBe(
      `Sem resposta do servidor. ${MENSAGEM_SEM_RESPOSTA} Antes desta mudança: Atendido.`,
    );
  });

  it('sem resposta sem nada gravado antes, o item diz «Antes desta mudança: sem marcação»', () => {
    definir('gravacao', {});
    marcar(0);
    definir('gravacao', { c1: { situacao: 'falha', motivo: MENSAGEM_SEM_RESPOSTA } });

    expect(descricao(0)).toBe(
      `Sem resposta do servidor. ${MENSAGEM_SEM_RESPOSTA} Antes desta mudança: sem marcação.`,
    );
  });

  it('recusa de verdade mantém «Não foi gravada» e «O que está gravado»', () => {
    definir('respostas', { c1: 'ATENDIDO' });
    definir('gravacao', {});
    marcar(0, 1);
    definir('gravacao', { c1: { situacao: 'falha', motivo: 'A resposta foi recusada.' } });

    expect(descricao(0)).toBe(
      'Não foi gravada: A resposta foi recusada. O que está gravado: Atendido.',
    );
  });

  it('aviso geral com só falta de resposta não afirma que não gravou', () => {
    definir('gravacao', {});
    marcar(0);
    definir('gravacao', { c1: { situacao: 'falha', motivo: MENSAGEM_SEM_RESPOSTA } });

    expect(anuncio()).toBe('Há marcações sem resposta do servidor. Veja cada item.');
  });

  it('aviso geral com só recusas mantém o texto de hoje', () => {
    definir('gravacao', {});
    marcar(0);
    definir('gravacao', { c1: { situacao: 'falha', motivo: 'A resposta foi recusada.' } });

    expect(anuncio()).toBe('Há marcações que não foram gravadas. Veja o motivo em cada item.');
  });

  it('aviso geral com recusa e falta de resposta não afirma nem uma nem outra para todas', () => {
    definir('gravacao', {});
    marcar(0);
    marcar(1);
    definir('gravacao', {
      c1: { situacao: 'falha', motivo: 'A resposta foi recusada.' },
      c2: { situacao: 'falha', motivo: MENSAGEM_SEM_RESPOSTA },
    });

    expect(anuncio()).toBe(
      'Há marcações recusadas ou sem resposta do servidor. Veja o motivo em cada item.',
    );
  });
});
