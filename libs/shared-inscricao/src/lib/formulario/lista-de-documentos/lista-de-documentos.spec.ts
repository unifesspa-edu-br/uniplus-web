import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { FormatoDoArquivoDoModeloCodigo } from '@uniplus/shared-data/selecao';

import { type DocumentoExigido, ListaDeDocumentosComponent } from './lista-de-documentos';

function documento(outros: Partial<DocumentoExigido> = {}): DocumentoExigido {
  return {
    rotulo: 'Comprovante de residência',
    aplicabilidade: 'CONDICIONAL',
    obrigatorio: false,
    formatos: { qualquer: false, lista: ['PDF', 'JPG'] },
    modelo: null,
    ...outros,
  };
}

function renderizar(documentos: readonly DocumentoExigido[]): HTMLElement {
  const fixture = TestBed.createComponent(ListaDeDocumentosComponent);
  fixture.componentRef.setInput('documentos', documentos);
  fixture.componentRef.setInput('semDocumentos', 'Nada a enviar.');
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('ListaDeDocumentosComponent', () => {
  /** A obrigatoriedade é escrita, não só pela cor da etiqueta (WCAG 1.4.1). */
  it('mostra o nome como título, a obrigatoriedade escrita, a quem se aplica e os formatos', () => {
    const tela = renderizar([documento()]);

    const item = tela.querySelector('li') as HTMLElement;
    expect(item.querySelector('h4')?.textContent).toBe('Comprovante de residência');
    const texto = item.textContent?.replace(/\s+/g, ' ');
    expect(texto).toContain('Facultativo');
    expect(texto).toContain('Só para quem está na situação descrita no edital · PDF, JPG');
  });

  const metaDe = (tela: HTMLElement) =>
    tela.querySelector('.lista-de-documentos__meta')?.textContent?.trim();
  const etiquetasDe = (tela: HTMLElement) =>
    [...tela.querySelectorAll('ui-tag')].map((tag) => tag.textContent?.trim());

  it('diz a situação avaliada numa etiqueta, e a linha de baixo fica só com os formatos', () => {
    const tela = renderizar([documento({ situacao: 'Pendente' })]);

    expect(etiquetasDe(tela)).toEqual(['Facultativo', 'Pendente']);
    expect(metaDe(tela)).toBe('PDF, JPG');
  });

  it('com a situação ainda desconhecida, não põe etiqueta dela', () => {
    const tela = renderizar([documento({ situacao: null })]);

    expect(etiquetasDe(tela)).toEqual(['Facultativo']);
    expect(metaDe(tela)).toBe('PDF, JPG');
  });

  it('anuncia o nome do documento no nível de título que quem hospeda informar', () => {
    const fixture = TestBed.createComponent(ListaDeDocumentosComponent);
    fixture.componentRef.setInput('documentos', [documento()]);
    fixture.componentRef.setInput('semDocumentos', 'Nada a enviar.');
    fixture.detectChanges();
    const nome = (fixture.nativeElement as HTMLElement).querySelector('h4') as HTMLElement;

    expect(nome.getAttribute('aria-level')).toBeNull();
    fixture.componentRef.setInput('nivelDoNome', 5);
    fixture.detectChanges();
    expect(nome.getAttribute('aria-level')).toBe('5');
  });

  describe('modelo do documento', () => {
    const modelo = {
      nome: 'Declaração',
      arquivos: [
        {
          formato: { codigo: 'PDF' as FormatoDoArquivoDoModeloCodigo, rotulo: 'PDF' },
          tamanhoBytes: 122880,
          urlDownload: '/a.pdf',
        },
        {
          formato: { codigo: 'ODT' as FormatoDoArquivoDoModeloCodigo, rotulo: 'ODT' },
          tamanhoBytes: 2048,
          urlDownload: '/a.odt',
        },
      ],
    };

    it('oferece um link para cada arquivo com formato, tamanho e documento', () => {
      const tela = renderizar([documento({ modelo })]);

      const links = tela.querySelectorAll('a');
      expect(links).toHaveLength(2);
      expect(links[0].getAttribute('href')).toBe('/a.pdf');
      expect(links[0].textContent).toContain('Baixar o modelo (PDF, 120 KB)');
      expect(links[0].textContent).toContain('Comprovante de residência');
      expect(links[1].getAttribute('href')).toBe('/a.odt');
      expect(links[1].textContent).toContain('Baixar o modelo (ODT, 2 KB)');
    });

    it('não mostra link quando não há modelo', () => {
      const tela = renderizar([documento()]);

      expect(tela.querySelector('a')).toBeNull();
    });
  });

  it('com a lista vazia, diz o que quem hospeda informar', () => {
    const tela = renderizar([]);

    expect(tela.querySelector('ul')).toBeNull();
    expect(tela.textContent?.trim()).toBe('Nada a enviar.');
  });
});
