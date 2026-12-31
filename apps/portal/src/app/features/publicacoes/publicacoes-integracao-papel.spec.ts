import { TestBed } from '@angular/core/testing';
import {
  type CertamePublicoResponse,
  PapelDoDocumento,
  SituacaoDaInscricao,
} from '@uniplus/shared-data/portal';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { CertamePublicacoesComponent } from './certame-publicacoes';
import { paraPublicacoes } from './publicacoes.repository';

function pagina(): CertamePublicoResponse {
  return {
    identificador: 'certame-ficticio',
    nome: 'Certame fictício',
    numeroEdital: null,
    situacao: SituacaoDaInscricao.inscricoesAbertas,
    documentoEditalUrl: null,
    dataDoAto: null,
    aviso: null,
    linhaDoTempo: [
      {
        id: 'a',
        data: '2026-01-01',
        titulo: 'Resultado',
        numero: null,
        ano: 2026,
        tipo: { codigo: 'RESULTADO', nome: 'Resultado' },
        descricao: null,
        documentoUrl: null,
        papel: { codigo: 'PRELIMINAR', rotulo: 'Preliminar' },
        documentos: [
          {
            papel: PapelDoDocumento.principal,
            nome: 'resultado.pdf',
            tipoDeMidia: 'application/pdf',
            tamanhoBytes: 1024,
            url: 'https://example.test/resultado.pdf',
          },
          {
            papel: PapelDoDocumento.anexo,
            nome: 'lista.pdf',
            tipoDeMidia: 'application/pdf',
            tamanhoBytes: 1024,
            url: 'https://example.test/lista.pdf',
          },
        ],
      },
      {
        id: 'b',
        data: '2026-01-02',
        titulo: 'Retificação',
        numero: null,
        ano: 2026,
        tipo: { codigo: 'RETIFICACAO', nome: 'Retificação' },
        descricao: null,
        documentoUrl: null,
        papel: { codigo: 'PRELIMINAR', rotulo: 'Preliminar' },
        documentos: [
          {
            papel: PapelDoDocumento.principal,
            nome: 'retificacao.pdf',
            tipoDeMidia: 'application/pdf',
            tamanhoBytes: 1024,
            url: 'https://example.test/retificacao.pdf',
          },
        ],
      },
    ],
  };
}

function renderizar(resposta: CertamePublicoResponse): HTMLElement {
  TestBed.configureTestingModule({ imports: [CertamePublicacoesComponent] });
  const fixture = TestBed.createComponent(CertamePublicacoesComponent);
  fixture.componentRef.setInput('certameId', 'ficticio');
  fixture.componentRef.setInput('publicacoes', paraPublicacoes(resposta));
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const botao = host.querySelector<HTMLButtonElement>('.publicacoes-toggle');
  if (!botao) throw new Error('Botão de publicações ausente');
  botao.click();
  fixture.detectChanges();
  return host;
}

function nomesAcessiveis(elementos: readonly Element[]): string[] {
  axe.setup(document);
  try {
    return elementos.map((elemento) => axe.commons.text.accessibleText(elemento));
  } finally {
    axe.teardown();
  }
}

describe('publicações da resposta à apresentação', () => {
  it('preserva títulos, destinos e nomes visíveis', () => {
    const resposta = pagina();
    const host = renderizar(resposta);
    expect(
      Array.from(host.querySelectorAll('.publicacao-timeline__evento-titulo'), (e) =>
        e.firstChild?.textContent?.trim(),
      ),
    ).toEqual(['Resultado — Preliminar', 'Retificação — Preliminar']);
    const links = Array.from(host.querySelectorAll<HTMLAnchorElement>('.publicacao-documentos a'));
    expect(links.map((link) => link.href)).toEqual([
      'https://example.test/resultado.pdf',
      'https://example.test/lista.pdf',
      'https://example.test/retificacao.pdf',
    ]);
    expect(
      links.map((link) =>
        link.querySelector('.publicacao-timeline__link-nome')?.textContent?.trim(),
      ),
    ).toEqual(['resultado.pdf', 'lista.pdf', 'retificacao.pdf']);
  });

  it('associa data e publicação aos nomes acessíveis', () => {
    const host = renderizar(pagina());
    const links = Array.from(host.querySelectorAll<HTMLAnchorElement>('.publicacao-documentos a'));
    const titulos = Array.from(host.querySelectorAll('.publicacao-timeline__evento-titulo'));
    expect(nomesAcessiveis(titulos)).toEqual([
      'Resultado — Preliminar, 01/01/2026',
      'Retificação — Preliminar, 02/01/2026',
    ]);
    expect(nomesAcessiveis(links)).toEqual([
      'resultado.pdf (PDF, 1 KB) — Resultado — Preliminar, abre em nova aba',
      'lista.pdf (PDF, 1 KB) — Resultado — Preliminar, abre em nova aba',
      'retificacao.pdf (PDF, 1 KB) — Retificação — Preliminar, abre em nova aba',
    ]);
  });

  it('distingue o mesmo arquivo por papel e preserva título sem papel', () => {
    const resposta = pagina();
    const modelo = resposta.linhaDoTempo[0];
    const documento = modelo.documentos[0];
    const linhaDoTempo = [
      { ...modelo, id: 'p', documentos: [documento] },
      {
        ...modelo,
        id: 'd',
        papel: { codigo: 'DEFINITIVO', rotulo: 'Definitivo' },
        documentos: [documento],
      },
      { ...modelo, id: 'n', titulo: 'Convocação', papel: null, documentos: [documento] },
    ];
    const host = renderizar({ ...resposta, linhaDoTempo });
    const titulos = Array.from(host.querySelectorAll('.publicacao-timeline__evento-titulo'));
    const links = Array.from(host.querySelectorAll<HTMLAnchorElement>('.publicacao-documentos a'));
    expect(titulos.map((t) => t.firstChild?.textContent?.trim())).toEqual([
      'Resultado — Preliminar',
      'Resultado — Definitivo',
      'Convocação',
    ]);
    expect(
      links.map((l) => l.querySelector('.publicacao-timeline__link-nome')?.textContent?.trim()),
    ).toEqual(['resultado.pdf', 'resultado.pdf', 'resultado.pdf']);
    expect(nomesAcessiveis(links)).toEqual([
      'resultado.pdf (PDF, 1 KB) — Resultado — Preliminar, abre em nova aba',
      'resultado.pdf (PDF, 1 KB) — Resultado — Definitivo, abre em nova aba',
      'resultado.pdf (PDF, 1 KB) — Convocação, abre em nova aba',
    ]);
  });
});
