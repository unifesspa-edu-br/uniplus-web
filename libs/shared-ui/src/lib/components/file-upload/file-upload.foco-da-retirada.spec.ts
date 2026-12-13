import { beforeEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { FileUploadComponent } from './file-upload';
import { item, montarModoControlado } from './file-upload.modo-controlado.setup';

function botaoDeRemocao(host: HTMLElement, id: string): HTMLButtonElement {
  const botao = host.querySelector<HTMLButtonElement>(`[data-remover="${id}"]`);
  if (!botao) throw new Error(`Botão de remoção ausente: ${id}`);
  return botao;
}

describe('Foco após a retirada de arquivo', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [FileUploadComponent] }));

  it('foca o controle do próximo arquivo quando ele não pode ser removido', async () => {
    const proximo = item({ id: 'a2', fase: 'confirmado', podeRetirar: false });
    const { host, fixture } = montarModoControlado({
      itens: [item(), proximo],
      permitirBaixar: true,
    });
    host.querySelector<HTMLButtonElement>('[data-remover="a1"]')?.click();
    fixture.componentRef.setInput('itens', [proximo]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(host.querySelector('[data-arquivo="a2"] button'));
  });

  it('foca a lista quando o próximo arquivo não tem controle focável', async () => {
    const proximo = item({ id: 'a2', podeRetirar: false });
    const { host, fixture } = montarModoControlado({ itens: [item(), proximo] });
    host.querySelector<HTMLButtonElement>('[data-remover="a1"]')?.click();
    fixture.componentRef.setInput('itens', [proximo]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(host.querySelector('ul'));
  });

  it('não desloca o foco que saiu da lista enquanto a resposta era aguardada', async () => {
    const { host, fixture } = montarModoControlado({ itens: [item()] });
    const fora = document.createElement('button');
    document.body.appendChild(fora);
    host.querySelector<HTMLButtonElement>('[data-remover="a1"]')?.click();
    fora.focus();
    fixture.componentRef.setInput('itens', []);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(fora);
    fora.remove();
  });

  it('preserva o foco em outro arquivo enquanto aguarda a retirada', async () => {
    const primeiro = item();
    const segundo = item({ id: 'a2' });
    const { host, fixture } = montarModoControlado({ itens: [primeiro, segundo] });
    const remover = botaoDeRemocao(host, 'a1');
    remover.focus();
    remover.click();
    fixture.componentRef.setInput('itens', [{ ...primeiro, podeRetirar: false }, segundo]);
    fixture.detectChanges();
    expect(document.activeElement).toBe(document.body);
    const outro = botaoDeRemocao(host, 'a2');
    outro.focus();
    fixture.componentRef.setInput('itens', [segundo]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(outro);
  });

  it('restaura o foco no próximo arquivo quando o botão desapareceu', async () => {
    const primeiro = item();
    const segundo = item({ id: 'a2' });
    const { host, fixture } = montarModoControlado({ itens: [primeiro, segundo] });
    const remover = botaoDeRemocao(host, 'a1');
    remover.focus();
    remover.click();
    fixture.componentRef.setInput('itens', [{ ...primeiro, podeRetirar: false }, segundo]);
    fixture.detectChanges();
    expect(document.activeElement).toBe(document.body);
    fixture.componentRef.setInput('itens', [segundo]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(host.querySelector('[data-remover="a2"]'));
  });

  it('foca a recusa junto ao arquivo quando o botão volta', async () => {
    const primeiro = item();
    const { host, fixture } = montarModoControlado({ itens: [primeiro] });
    const remover = botaoDeRemocao(host, 'a1');
    remover.focus();
    remover.click();
    fixture.componentRef.setInput('itens', [{ ...primeiro, podeRetirar: false }]);
    fixture.detectChanges();
    expect(document.activeElement).toBe(document.body);
    fixture.componentRef.setInput('itens', [
      {
        ...primeiro,
        recusa: { codigo: 'recusa', mensagem: 'Não foi possível remover.', pagina: null },
      },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host.querySelector('[data-remover="a1"]')).not.toBeNull();
    expect(document.activeElement).toBe(host.querySelector('[data-recusa="a1"]'));
  });
});
