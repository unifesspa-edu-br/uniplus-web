import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { SecaoDoComprovanteDto } from '@uniplus/shared-data/selecao';

import { SecoesDoComprovanteComponent } from './secoes-do-comprovante.component';

const SECOES: readonly SecaoDoComprovanteDto[] = [
  {
    codigo: 'FAMILIA',
    titulo: 'Família',
    itens: [],
    grupos: [
      {
        codigo: 'COMPOSICAO_FAMILIAR',
        rotulo: 'Composição familiar',
        ocorrencias: [{ id: 'ocorrencia-1', titulo: 'Integrante 1', itens: [] }],
      },
    ],
  },
  { codigo: 'SEM_TITULO', titulo: null, itens: [], grupos: [] },
];

async function montar(): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(SecoesDoComprovanteComponent);
  fixture.componentRef.setInput('secoes', SECOES);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

const titulosDe = (tela: HTMLElement, nivel: string): string[] =>
  Array.from(tela.querySelectorAll(nivel)).map((titulo) => titulo.textContent?.trim() ?? '');

describe('SecoesDoComprovanteComponent', () => {
  it('mostra cada seção, o grupo que se repete e cada ocorrência em níveis seguidos de título', async () => {
    const tela = await montar();

    expect(titulosDe(tela, 'h3')).toEqual(['Família', 'Outras informações']);
    expect(titulosDe(tela, 'h4')).toEqual(['Composição familiar']);
    expect(titulosDe(tela, 'h5')).toEqual(['Integrante 1']);
  });

  it('contribui as seções ao corpo de quem o hospeda', async () => {
    const tela = await montar();

    expect(tela.classList).toContain('documento__fragmento');
  });
});
