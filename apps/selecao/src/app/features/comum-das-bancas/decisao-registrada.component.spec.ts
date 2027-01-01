import { TestBed } from '@angular/core/testing';
import { ResultadoDoDocumentoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { DecisaoRegistradaComponent, type DecisaoEmLeitura } from './decisao-registrada.component';

function montar(decisao: DecisaoEmLeitura, nivelDoTitulo?: 3, motivo?: string): HTMLElement {
  const tela = TestBed.createComponent(DecisaoRegistradaComponent);
  tela.componentRef.setInput('titulo', 'Comprovante de renda');
  tela.componentRef.setInput('decisao', decisao);
  if (nivelDoTitulo) tela.componentRef.setInput('nivelDoTitulo', nivelDoTitulo);
  if (motivo !== undefined) tela.componentRef.setInput('motivo', motivo);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

function valorDe(celula: Element | null | undefined): string | undefined {
  if (!celula) return undefined;
  const itens = Array.from(celula.querySelectorAll('li'), (item) => item.textContent?.trim());
  return itens.length > 0 ? itens.join('; ') : celula.textContent?.replace(/\s+/g, ' ').trim();
}

function valores(tela: HTMLElement): Record<string, string | undefined> {
  return Object.fromEntries(
    Array.from(tela.querySelectorAll('dt'), (rotulo) => [
      rotulo.textContent?.trim() ?? '',
      valorDe(rotulo.nextElementSibling),
    ]),
  );
}

const SEM_MOTIVO_VISIVEL: DecisaoEmLeitura = {
  resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO,
  motivoId: null,
  texto: null,
  itensDoEdital: [],
};

const ACEITO_SEM_MOTIVO: DecisaoEmLeitura = {
  resultado: ResultadoDoDocumentoCodigo.ACEITO,
  motivoId: null,
  texto: null,
  itensDoEdital: [],
};

const COM_MOTIVO: DecisaoEmLeitura = {
  resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO,
  motivoId: 'ilegivel',
  texto: 'Falta o verso.',
  itensDoEdital: ['9.14', '7.3'],
  dataDeEmissao: '2027-01-10',
  dataDeVencimento: '2027-02-10',
};

describe('DecisaoRegistradaComponent', () => {
  it('o elemento do componente é o artigo com as classes do cartão', () => {
    const tela = montar(SEM_MOTIVO_VISIVEL);

    expect(tela.getAttribute('role')).toBe('article');
    expect(tela.classList.contains('field-group')).toBe(true);
    expect(tela.classList.contains('form-grid')).toBe(true);
    expect(tela.classList.contains('form-grid--1col')).toBe(true);
  });

  it('sem motivo visível, avisa que o motivo e o texto não aparecem', () => {
    const tela = montar(SEM_MOTIVO_VISIVEL);
    const texto = tela.textContent?.replace(/\s+/g, ' ') ?? '';

    expect(texto).toContain(
      'O motivo e o texto desta decisão não aparecem para quem não pode abrir o documento.',
    );
    expect(texto).not.toContain('Motivo');
    expect(texto).not.toContain('Texto da decisão');
    expect(texto).not.toContain('Itens do edital');
    expect(tela.querySelector('h4')?.textContent).toBe('Comprovante de renda');
    expect(tela.querySelector('h3')).toBeNull();
  });

  it('sem motivo e com o documento aceito, não mostra o aviso nem os campos do motivo', () => {
    const tela = montar(ACEITO_SEM_MOTIVO);
    const texto = tela.textContent?.replace(/\s+/g, ' ') ?? '';

    expect(texto).not.toContain('O motivo e o texto desta decisão não aparecem');
    expect(texto).not.toContain('Motivo');
    expect(texto).not.toContain('Texto da decisão');
  });

  it('usa o nível de título pedido por quem mostra a decisão', () => {
    const tela = montar(SEM_MOTIVO_VISIVEL, 3);

    expect(tela.querySelector('h3')?.textContent).toBe('Comprovante de renda');
    expect(tela.querySelector('h4')).toBeNull();
  });

  it('com motivo, mostra as datas, o motivo, o texto e os itens do edital', () => {
    const tela = montar(COM_MOTIVO, undefined, 'Documento ilegível');

    expect(valores(tela)).toEqual({
      'Data de emissão': '10/01/2027',
      'Data de vencimento': '10/02/2027',
      Motivo: 'Documento ilegível',
      'Texto da decisão': 'Falta o verso.',
      'Itens do edital': '9.14; 7.3',
    });
    expect(tela.textContent).not.toContain('não aparecem para quem não pode abrir');
  });
});
