import { signal } from '@angular/core';
import { type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AlteracoesDosArquivos } from './envio-de-documentos';
import { EnvioDoDocumentoComponent } from './envio-do-documento';
import { CONFIRMADO, montarEnvio } from './envio-do-documento.testing';

const elemento = <T extends Element>(tela: HTMLElement, seletor: string): T => {
  const encontrado = tela.querySelector<T>(seletor);
  if (!encontrado) throw new Error(`Elemento não encontrado: ${seletor}`);
  return encontrado;
};

describe('Recusa da exclusão de arquivo', () => {
  let fixture: ComponentFixture<EnvioDoDocumentoComponent>;
  let envio: {
    arquivos: ReturnType<typeof signal<readonly never[]>>;
    nomesEscolhidos: ReturnType<typeof signal<ReadonlyMap<string, string>>>;
    alteracoes: ReturnType<typeof signal<AlteracoesDosArquivos>>;
    mudancas: ReturnType<typeof signal<number>>;
    ocupado: ReturnType<typeof signal<boolean>>;
    remover: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    envio = {
      arquivos: signal<readonly never[]>([]),
      nomesEscolhidos: signal<ReadonlyMap<string, string>>(new Map()),
      alteracoes: signal<AlteracoesDosArquivos>(new Map()),
      mudancas: signal(0),
      ocupado: signal(false),
      remover: vi.fn(),
    };
  });
  const montar = (entradas: Record<string, unknown>): HTMLElement => {
    const resultado = montarEnvio(envio, entradas);
    fixture = resultado.fixture;
    return resultado.tela;
  };

  it('mostra a recusa com código e mensagem junto ao arquivo e descreve Remover', async () => {
    envio.remover.mockResolvedValueOnce({
      ok: false,
      recusa: {
        codigo: 'documento.recusado',
        mensagem: 'Não é possível remover.',
        pagina: null,
      },
    });
    const tela = montar({ arquivos: [CONFIRMADO] });
    const botao = elemento<HTMLButtonElement>(tela, 'button[aria-label^="Remover"]');
    botao.click();
    await fixture.whenStable();
    fixture.detectChanges();
    const recusa = elemento<HTMLElement>(tela, 'li ui-recusa-do-campo');
    expect(recusa.textContent).toContain('Não é possível remover.');
    expect(recusa.textContent).toContain('documento.recusado');
    expect(botao.getAttribute('aria-describedby')).toBe(recusa.id);
  });

  it('remove a recusa ao tentar novamente', async () => {
    envio.remover.mockResolvedValueOnce({
      ok: false,
      recusa: {
        codigo: 'recusa',
        mensagem: 'Não é possível remover.',
        pagina: null,
      },
    });
    envio.remover.mockImplementationOnce(() => new Promise(() => undefined));
    const tela = montar({ arquivos: [CONFIRMADO] });
    const botao = elemento<HTMLButtonElement>(tela, 'button[aria-label^="Remover"]');
    botao.click();
    await fixture.whenStable();
    fixture.detectChanges();
    botao.click();
    fixture.detectChanges();
    expect(tela.querySelector('ui-recusa-do-campo')).toBeNull();
  });

  it('mantém Baixar visível durante a remoção e após a recusa', async () => {
    let terminar: (valor: unknown) => void = () => undefined;
    envio.remover.mockImplementationOnce(() => new Promise((resolve) => (terminar = resolve)));
    const tela = montar({ arquivos: [CONFIRMADO] });
    elemento<HTMLButtonElement>(tela, 'button[aria-label^="Remover"]').click();
    fixture.detectChanges();
    expect(tela.querySelector('button[aria-label^="Baixar"]')).not.toBeNull();
    terminar({ ok: false, recusa: { codigo: '', mensagem: 'Falhou.', pagina: null } });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(tela.querySelector('button[aria-label^="Baixar"]')).not.toBeNull();
  });
});
