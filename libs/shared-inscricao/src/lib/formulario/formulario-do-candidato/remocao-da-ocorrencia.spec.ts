import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RemocaoDaOcorrenciaComponent } from './remocao-da-ocorrencia';

describe('retirada de uma pessoa da lista', () => {
  let fixture: ComponentFixture<RemocaoDaOcorrenciaComponent>;
  let tela: HTMLElement;
  let legenda: HTMLElement;
  const confirmada = vi.fn();

  beforeEach(() => {
    confirmada.mockReset();
    legenda = document.createElement('h3');
    legenda.tabIndex = -1;
    document.body.append(legenda);
  });

  function montar(documentosAnexados: number, titulo = 'Marina Exemplo'): void {
    fixture = TestBed.createComponent(RemocaoDaOcorrenciaComponent);
    const entradas = { titulo, documentosAnexados, destinoDoFoco: legenda };
    for (const [nome, valor] of Object.entries(entradas))
      fixture.componentRef.setInput(nome, valor);
    fixture.componentRef.setInput('oQueSeEnvia', 'o formulário');
    fixture.componentInstance.confirmada.subscribe(confirmada);
    fixture.detectChanges();
    tela = fixture.nativeElement as HTMLElement;
  }

  const botao = (): HTMLButtonElement => tela.querySelector('button') as HTMLButtonElement;
  const dialogo = (): HTMLDialogElement | null => tela.querySelector('dialog');
  const doDialogo = (acao: 'cancel' | 'confirm'): HTMLButtonElement =>
    tela.querySelector(`[data-testid="confirm-dialog-${acao}"]`) as HTMLButtonElement;
  const mensagemDoDialogo = (): string =>
    document.getElementById(dialogo()?.getAttribute('aria-describedby') ?? '')?.textContent ?? '';

  async function pedir(): Promise<void> {
    botao().focus();
    botao().click();
    await fixture.whenStable();
  }

  /** Como o Firefox trata uma legenda: o foco só pega com a página recalculada sem o diálogo. */
  function exigirRecalculoAntesDoFoco(destino: HTMLElement): void {
    const medir = destino.getBoundingClientRect.bind(destino);
    const focar = destino.focus.bind(destino);
    let recalculada = false;
    vi.spyOn(destino, 'getBoundingClientRect').mockImplementation(() => {
      recalculada = dialogo() === null;
      return medir();
    });
    vi.spyOn(destino, 'focus').mockImplementation(() => {
      if (recalculada) focar();
    });
  }

  it('sem documento anexado, sai sem pergunta e leva o foco ao destino', async () => {
    montar(0);
    await pedir();

    expect(dialogo()).toBeNull();
    expect(confirmada).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(legenda);
  });

  it.each([
    [1, 'Marina Exemplo', '1 documento já anexado de Marina Exemplo deixa de ser enviado'],
    [3, 'Marina Exemplo', '3 documentos já anexados de Marina Exemplo deixam de ser enviados'],
    [2, 'Integrante 2', '2 documentos já anexados do Integrante 2 deixam de ser enviados'],
  ])(
    'com %i documento(s) de %s, pergunta antes e diz o que deixa de ser enviado',
    async (...caso) => {
      const [documentos, titulo, inicio] = caso;
      montar(documentos, titulo);
      await pedir();

      expect(dialogo()?.open).toBe(true);
      expect(dialogo()?.contains(document.activeElement)).toBe(true);
      expect(dialogo()?.querySelector('h3')?.textContent).toBe(`Remover ${titulo}?`);
      expect(mensagemDoDialogo()).toBe(
        `${inicio} com o formulário. Se você incluir a pessoa de novo, terá de anexar os arquivos outra vez.`,
      );
      expect(confirmada).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['pelo botão «Manter»', () => doDialogo('cancel').click()],
    ['pela tecla Esc', () => dialogo()?.dispatchEvent(new Event('cancel'))],
  ])('desiste %s, e o foco volta ao botão de remover', async (_modo, desistir) => {
    montar(3);
    await pedir();
    desistir();
    await fixture.whenStable();

    expect(dialogo()?.open).toBe(false);
    expect(confirmada).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(botao());
  });

  it('ao confirmar, avisa a saída uma vez e leva o foco ao destino', async () => {
    montar(3);
    await pedir();
    doDialogo('confirm').click();
    await fixture.whenStable();

    expect(dialogo()).toBeNull();
    expect(confirmada).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(legenda);
  });

  it('ao confirmar, o foco chega também ao destino que só o aceita depois do recálculo', async () => {
    montar(3);
    exigirRecalculoAntesDoFoco(legenda);
    await pedir();
    doDialogo('confirm').click();
    await fixture.whenStable();

    expect(document.activeElement).toBe(legenda);
  });
});
