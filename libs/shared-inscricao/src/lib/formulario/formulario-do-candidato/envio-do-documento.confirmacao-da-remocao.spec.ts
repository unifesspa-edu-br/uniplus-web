import axe from 'axe-core';
import { signal, type WritableSignal } from '@angular/core';
import { type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AlteracoesDosArquivos, ArquivoEnviado } from './envio-de-documentos';
import type { EnvioDoDocumentoComponent } from './envio-do-documento';
import { CONFIRMADO, montarEnvio } from './envio-do-documento.testing';

const AVISO = 'Este arquivo também sai de outro lugar.';

describe('a confirmação antes de remover um arquivo', () => {
  let arquivos: WritableSignal<readonly ArquivoEnviado[]>;
  let alteracoes: WritableSignal<AlteracoesDosArquivos>;
  let remover: ReturnType<typeof vi.fn>;
  let fixture: ComponentFixture<EnvioDoDocumentoComponent>;
  let tela: HTMLElement;

  beforeEach(() => {
    arquivos = signal([CONFIRMADO]);
    alteracoes = signal(new Map([[CONFIRMADO.arquivoId, { tipo: 'CONFIRMADO' }]]));
    remover = vi.fn().mockImplementation(async () => {
      arquivos.set([]);
      alteracoes.set(new Map([[CONFIRMADO.arquivoId, { tipo: 'RETIRADO' }]]));
      return { ok: true };
    });
  });

  const montar = (avisoAntesDeRemover: string | null): void => {
    const nomesEscolhidos = signal<ReadonlyMap<string, string>>(new Map());
    const envio = { arquivos, alteracoes, nomesEscolhidos, remover, avisoAntesDeRemover };
    ({ fixture, tela } = montarEnvio(envio));
  };
  const clicar = async (seletor: string): Promise<void> => {
    const botao = tela.querySelector<HTMLButtonElement>(seletor);
    if (!botao) throw new Error(`Botão não encontrado: ${seletor}`);
    botao.click();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const janela = (): HTMLDialogElement | null => tela.querySelector('dialog');
  const REMOVER = '[data-remover]';
  const CONFIRMAR = '[data-testid="confirm-dialog-confirm"]';
  const DESISTIR = '[data-testid="confirm-dialog-cancel"]';

  it('sem aviso, remove na hora e não abre janela', async () => {
    montar(null);
    await clicar(REMOVER);

    expect(janela()).toBeNull();
    expect(remover).toHaveBeenCalledExactlyOnceWith(CONFIRMADO.arquivoId);
  });

  it('fecha sem remover quando o documento passa a só leitura com a janela aberta', async () => {
    montar(AVISO);
    await clicar(REMOVER);

    fixture.componentRef.setInput('podeEnviar', false);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(janela()?.open).toBe(false);
    expect(remover).not.toHaveBeenCalled();
  });

  it('com aviso, só remove depois da confirmação', async () => {
    montar(AVISO);
    await clicar(REMOVER);
    expect(janela()?.open).toBe(true);
    expect(janela()?.textContent).toContain(AVISO);
    expect(remover).not.toHaveBeenCalled();

    await clicar(CONFIRMAR);
    expect(remover).toHaveBeenCalledExactlyOnceWith(CONFIRMADO.arquivoId);
    expect(janela()?.open).toBe(false);
    expect(tela.textContent).not.toContain(CONFIRMADO.rotulo);
  });

  it('desistir mantém o arquivo, e o botão Remover volta a abrir a janela', async () => {
    montar(AVISO);
    await clicar(REMOVER);
    await clicar(DESISTIR);
    expect(janela()?.open).toBe(false);
    expect(remover).not.toHaveBeenCalled();
    expect(tela.textContent).toContain(CONFIRMADO.rotulo);

    await clicar(REMOVER);
    expect(janela()?.open).toBe(true);
  });

  it('a janela aberta não apresenta violação de acessibilidade', async () => {
    montar(AVISO);
    document.body.append(tela);
    await clicar(REMOVER);

    const { violations } = await axe.run(tela, { rules: { region: { enabled: false } } });
    tela.remove();
    expect(violations).toEqual([]);
  });
});
