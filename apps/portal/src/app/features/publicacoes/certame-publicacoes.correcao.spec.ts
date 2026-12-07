import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { CertamePublicacoesComponent } from './certame-publicacoes';
import { anexoDocx, editalPdf, medicina } from './certame-publicacoes.testing';
import type { PublicacaoDoCertame } from './publicacoes.model';

const documentoNovo = {
  nome: 'correcao.pdf',
  formato: 'PDF',
  tamanho: '100 KB',
  url: 'https://acervo.example/correcao.pdf',
};

function mostrar(alteracoes: Partial<PublicacaoDoCertame> = {}): HTMLElement {
  const fixture = TestBed.createComponent(CertamePublicacoesComponent);
  fixture.componentRef.setInput('certameId', 'certame-1');
  fixture.componentRef.setInput('publicacoes', {
    publicacoes: [{ ...medicina.publicacoes[0], ...alteracoes }],
  });
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  host.querySelector<HTMLButtonElement>('button')?.click();
  fixture.detectChanges();
  return host;
}

const retificacao = {
  natureza: 'retificacao' as const,
  titulo: 'Retificação fictícia',
  documento: documentoNovo,
};

describe('avisos de publicações corrigidas', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [CertamePublicacoesComponent] }));

  it('mostra a retificação com link para o documento novo', () => {
    const host = mostrar({ correcao: retificacao });
    const link = host.querySelector<HTMLAnchorElement>('.publicacao-timeline__aviso a');
    expect(link?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Retificado por Retificação fictícia, abre em nova aba',
    );
    expect(link?.href).toBe(documentoNovo.url);
    expect(link?.target).toBe('_blank');
    expect(link?.rel).toContain('noopener');
  });

  it('mostra o aviso de errata', () => {
    const host = mostrar({
      correcao: { natureza: 'errata', titulo: 'Errata fictícia', documento: documentoNovo },
    });
    expect(host.querySelector('.publicacao-timeline__aviso')?.textContent).toContain(
      'Teve errata: Errata fictícia',
    );
  });

  it('sem documento, mostra o processamento sem link', () => {
    const host = mostrar({ correcao: { natureza: 'retificacao', titulo: 'Retificação fictícia' } });
    const aviso = host.querySelector('.publicacao-timeline__aviso');
    expect(aviso?.textContent).toContain('Retificado por Retificação fictícia');
    expect(aviso?.textContent).toContain(
      'O documento de Retificação fictícia está em processamento.',
    );
    expect(aviso?.querySelector('a')).toBeNull();
  });

  it('mostra a data da nova publicação e o link quando disponível', () => {
    const host = mostrar({ substituicao: { data: '2026-10-21', documento: documentoNovo } });
    const link = host.querySelector<HTMLAnchorElement>('.publicacao-timeline__aviso a');
    expect(link?.textContent).toContain('Publicado novamente em 21/10/2026');
    expect(link?.href).toBe(documentoNovo.url);
  });

  it('mostra a substituição sem link quando o documento não está disponível', () => {
    const host = mostrar({ substituicao: { data: '2026-10-21' } });
    const aviso = host.querySelector('.publicacao-timeline__aviso');
    expect(aviso?.textContent).toContain('Publicado novamente em 21/10/2026');
    expect(aviso?.querySelector('a')).toBeNull();
  });

  it('não mostra aviso para publicação sem correção', () => {
    expect(mostrar().querySelector('.publicacao-timeline__aviso')).toBeNull();
  });

  it('mantém os links dos documentos da publicação corrigida', () => {
    const host = mostrar({ correcao: retificacao });
    const links = Array.from(host.querySelectorAll<HTMLAnchorElement>('.publicacao-documentos a'));
    expect(links.map((link) => link.href)).toContain(editalPdf.url);
    expect(links.map((link) => link.href)).toContain(anexoDocx.url);
  });

  it('deixa o link do aviso na ordem de tabulação e aponta para o documento novo', () => {
    const host = mostrar({ correcao: retificacao });
    const link = host.querySelector<HTMLAnchorElement>('.publicacao-timeline__aviso a');
    expect(link?.tabIndex).toBe(0);
    expect(host.querySelector('a')).toBe(link);
    expect(link?.href).toBe(documentoNovo.url);
  });
});
