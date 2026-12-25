import { TestBed } from '@angular/core/testing';
import type { AtoDoProcessoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it, vi } from 'vitest';

import { AtosDoProcessoComponent } from './atos-do-processo.component';
import { ato } from './publicacoes-do-processo.page.testing';

function correcao(atoId: string, codigo: 'RETIFICACAO' | 'ERRATA' = 'ERRATA') {
  return {
    atoId,
    tipoNome: codigo === 'ERRATA' ? 'Errata' : 'Retificação',
    numero: '2',
    natureza: {
      codigo: codigo as NonNullable<AtoDoProcessoDto['corrigidaPor']>['natureza']['codigo'],
      rotulo: 'Correção',
    },
  };
}

function montar(atos: AtoDoProcessoDto[], podeAbrir = true) {
  const fixture = TestBed.createComponent(AtosDoProcessoComponent);
  fixture.componentRef.setInput('atos', atos);
  fixture.componentRef.setInput('podeAbrir', () => podeAbrir);
  const abrir = vi.fn();
  fixture.componentInstance.abrir.subscribe(abrir);
  fixture.detectChanges();
  const linhas = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr'));
  return { linhas, abrir };
}

function botaoDoAviso(linha: Element): HTMLButtonElement | null {
  return linha.querySelector(':scope > td:first-child sel-botao-abrir-documento button');
}

describe('Avisos dos atos publicados', () => {
  it.each([
    ['RETIFICACAO', 'Retificado por Retificação nº 2'],
    ['ERRATA', 'Teve errata: Errata nº 2'],
  ] as const)('mostra %s e abre o documento da correção', (codigo, texto) => {
    const { linhas, abrir } = montar([
      ato('original', { corrigidaPor: correcao('corretor', codigo) }),
      ato('corretor'),
    ]);
    const botao = botaoDoAviso(linhas[0]);
    expect(botao?.textContent?.trim()).toBe(texto);
    expect(botao?.getAttribute('aria-label')).toBe(`${texto} (abre em nova aba)`);
    botao?.click();
    expect(abrir).toHaveBeenCalledWith('doc-corretor');
  });

  it('mostra texto e processamento quando a correção está fora da lista', () => {
    const { linhas } = montar([ato('original', { corrigidaPor: correcao('ausente') })]);
    expect(botaoDoAviso(linhas[0])).toBeNull();
    expect(linhas[0].textContent).toContain('Teve errata: Errata nº 2');
    expect(linhas[0].textContent).toContain('O documento de Errata nº 2 está em processamento.');
  });

  it('mostra só o aviso da correção, sem botão, quando a abertura não é oferecida', () => {
    const { linhas } = montar(
      [ato('original', { corrigidaPor: correcao('corretor') }), ato('corretor')],
      false,
    );

    expect(linhas[0].querySelector('button')).toBeNull();
    expect(linhas[0].textContent).toContain('Teve errata: Errata nº 2');
    expect(linhas[0].textContent).not.toContain('está em processamento');
    expect(linhas[0].textContent).toContain('original.pdf');
  });

  it('mostra só o aviso da substituição, sem botão, quando a abertura não é oferecida', () => {
    const substituidaPor = {
      atoId: 'novo',
      tipoNome: 'Aviso',
      numero: null,
      dataDoAto: '2026-12-06',
    };
    const { linhas } = montar([ato('antigo', { substituidaPor }), ato('novo')], false);

    expect(linhas[0].querySelector('button')).toBeNull();
    expect(linhas[0].textContent).toContain('Publicado novamente em 06/12/2026');
  });

  it('mostra a data da substituição e abre o documento novo', () => {
    const substituidaPor = {
      atoId: 'novo',
      tipoNome: 'Aviso',
      numero: null,
      dataDoAto: '2026-12-06',
    };
    const { linhas, abrir } = montar([ato('antigo', { substituidaPor }), ato('novo')]);
    expect(botaoDoAviso(linhas[0])?.textContent?.trim()).toBe('Publicado novamente em 06/12/2026');
    botaoDoAviso(linhas[0])?.click();
    expect(abrir).toHaveBeenCalledWith('doc-novo');
  });

  it('não mostra aviso para publicação sem correção ou substituição', () => {
    const { linhas } = montar([ato('original')]);
    expect(botaoDoAviso(linhas[0])).toBeNull();
    expect(linhas[0].textContent).not.toMatch(/Retificado por|Teve errata|Publicado novamente/);
  });

  it('mostra a correção imediata em cada publicação da cadeia', () => {
    const { linhas, abrir } = montar([
      ato('a', { corrigidaPor: correcao('b') }),
      ato('b', { corrigidaPor: correcao('c', 'RETIFICACAO') }),
      ato('c'),
    ]);
    expect(botaoDoAviso(linhas[0])?.textContent).toContain('Teve errata');
    expect(botaoDoAviso(linhas[1])?.textContent).toContain('Retificado por');
    botaoDoAviso(linhas[0])?.click();
    botaoDoAviso(linhas[1])?.click();
    expect(abrir.mock.calls).toEqual([['doc-b'], ['doc-c']]);
  });

  it('continua abrindo os arquivos da publicação corrigida', () => {
    const { linhas, abrir } = montar([
      ato('original', { corrigidaPor: correcao('corretor') }),
      ato('corretor'),
    ]);
    linhas[0].querySelector<HTMLButtonElement>('sel-arquivos-do-ato button')?.click();
    expect(abrir).toHaveBeenCalledWith('doc-original');
  });
});
