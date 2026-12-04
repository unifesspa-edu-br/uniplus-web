import { resolve } from 'node:path';

import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CodigoDeVerificacaoComponent } from './codigo-de-verificacao';
import { declaracoesDaRegra, lerFolhaDeEstilo } from '@uniplus/shared-testing';

const CODIGO = '9e036c76130c5f7b0e8f9241ae1b6cdf';

function montar(clipboard: Pick<Clipboard, 'writeText'> | undefined) {
  Object.defineProperty(window.navigator, 'clipboard', { value: clipboard, configurable: true });
  const fixture = TestBed.createComponent(CodigoDeVerificacaoComponent);
  fixture.componentRef.setInput('codigo', CODIGO);
  fixture.detectChanges();
  return { fixture, tela: fixture.nativeElement as HTMLElement };
}

describe('CodigoDeVerificacaoComponent', () => {
  afterEach(() => {
    Reflect.deleteProperty(window.navigator, 'clipboard');
  });

  it('o código é texto contínuo, sem espaço, embora saia em grupos de oito na tela', () => {
    const { tela } = montar(undefined);
    const codigo = tela.querySelector('code') as HTMLElement;

    expect(codigo.textContent).toBe(CODIGO);
    expect([...codigo.querySelectorAll('span')].map((s) => s.textContent)).toEqual([
      '9e036c76',
      '130c5f7b',
      '0e8f9241',
      'ae1b6cdf',
    ]);
  });

  it('copia o código inteiro e anuncia a cópia', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const { fixture, tela } = montar({ writeText });

    (tela.querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith(CODIGO);
    expect(tela.querySelector('[role="status"]')?.textContent?.trim()).toBe('Código copiado.');
  });

  it('identifica o código e anuncia falha na região existente', async () => {
    const { fixture, tela } = montar({ writeText: vi.fn().mockRejectedValue(new Error()) });
    fixture.componentRef.setInput('nome', 'do texto aceito');
    fixture.detectChanges();
    const status = tela.querySelector('[role="status"]');
    expect(status?.textContent?.trim()).toBe('');
    const botao = tela.querySelector('button') as HTMLButtonElement;
    expect(botao.getAttribute('aria-label')).toBe('Copiar código do texto aceito');
    botao.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(status?.textContent).toContain('Não foi possível copiar');
  });

  it('sem área de transferência, não oferece copiar', () => {
    const { tela } = montar(undefined);

    expect(tela.querySelector('button')).toBeNull();
  });
});

describe('folha de estilo compartilhada — código de verificação', () => {
  const folha = lerFolhaDeEstilo(resolve(__dirname, '../../../styles/components.css'));

  it('permite selecionar o código sem quebras entre os grupos', () => {
    expect(declaracoesDaRegra(folha, '.codigo-de-verificacao__codigo').get('display')).toBe(
      'block',
    );
    expect(declaracoesDaRegra(folha, '.codigo-de-verificacao__grupo').get('display')).toBe(
      'inline-block',
    );
  });
});
