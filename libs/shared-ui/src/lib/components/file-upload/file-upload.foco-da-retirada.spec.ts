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

  it('foca Baixar quando o arquivo permanece confirmado com aviso', async () => {
    const primeiro = item({ fase: 'confirmado' });
    const { host, fixture } = montarModoControlado({ itens: [primeiro], permitirBaixar: true });
    const remover = botaoDeRemocao(host, 'a1');
    remover.focus();
    remover.click();
    fixture.componentRef.setInput('itens', [
      {
        ...primeiro,
        fase: 'confirmadoComAviso',
        mensagem: 'Arquivo confirmado com aviso.',
        podeRetirar: false,
      },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host.textContent).toContain('Arquivo confirmado com aviso.');
    expect(host.querySelector('[data-remover="a1"]')).toBeNull();
    expect(host.querySelector('[role="progressbar"]')).toBeNull();
    expect(document.activeElement).toBe(host.querySelector('button[aria-label^="Baixar"]'));
  });

  it('mantém o foco no arquivo enquanto a resposta demora', async () => {
    const primeiro = item({ fase: 'confirmado' });
    const { host, fixture } = montarModoControlado({ itens: [primeiro], permitirBaixar: true });
    const remover = botaoDeRemocao(host, 'a1');
    remover.focus();
    remover.click();
    fixture.componentRef.setInput('itens', [{ ...primeiro, podeRetirar: false }]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(host.querySelector('button[aria-label^="Baixar"]'));
  });

  it('mantém o foco fora do corpo quando o arquivo é encerrado', async () => {
    const primeiro = item({ fase: 'verificando' });
    const { host, fixture } = montarModoControlado({ itens: [primeiro] });
    const remover = botaoDeRemocao(host, 'a1');
    remover.focus();
    remover.click();
    fixture.componentRef.setInput('itens', [{ ...primeiro, podeRetirar: false }]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(host.querySelector('.uni-uploader__drop'));
    fixture.componentRef.setInput('itens', [
      { ...primeiro, fase: 'encerrado', podeRetirar: false },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).not.toBe(document.body);
  });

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

  it('foca a zona quando o próximo arquivo não tem controle focável', async () => {
    const proximo = item({ id: 'a2', podeRetirar: false });
    const { host, fixture } = montarModoControlado({ itens: [item(), proximo] });
    host.querySelector<HTMLButtonElement>('[data-remover="a1"]')?.click();
    fixture.componentRef.setInput('itens', [proximo]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(host.querySelector('.uni-uploader__drop'));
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
    expect(document.activeElement).toBe(host.querySelector('[data-remover="a2"]'));
    const fora = document.createElement('button');
    document.body.appendChild(fora);
    fora.focus();
    fixture.componentRef.setInput('itens', [segundo]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(fora);
    fora.remove();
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
    expect(document.activeElement).toBe(host.querySelector('[data-remover="a2"]'));
    fixture.componentRef.setInput('itens', [segundo]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(host.querySelector('[data-remover="a2"]'));
  });

  it('ao retirar um entre vários, mantém o foco no arquivo da mesma posição', async () => {
    const primeiro = item();
    const segundo = item({ id: 'a2' });
    const terceiro = item({ id: 'a3' });
    const { host, fixture } = montarModoControlado({ itens: [primeiro, segundo, terceiro] });
    botaoDeRemocao(host, 'a2').focus();
    botaoDeRemocao(host, 'a2').click();
    fixture.componentRef.setInput('itens', [
      primeiro,
      { ...segundo, podeRetirar: false },
      terceiro,
    ]);
    fixture.detectChanges();
    expect(document.activeElement).toBe(botaoDeRemocao(host, 'a3'));
    fixture.componentRef.setInput('itens', [primeiro, terceiro]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(botaoDeRemocao(host, 'a3'));
  });

  it('não retoma o foco quando a pessoa o muda durante a retirada do último arquivo', async () => {
    const primeiro = item();
    const { host, fixture } = montarModoControlado({ itens: [primeiro] });
    const seguinte = document.createElement('button');
    const escolhido = document.createElement('button');
    document.body.append(seguinte, escolhido);
    try {
      botaoDeRemocao(host, 'a1').focus();
      botaoDeRemocao(host, 'a1').click();
      fixture.componentRef.setInput('itens', [{ ...primeiro, podeRetirar: false }]);
      fixture.detectChanges();
      expect(document.activeElement).toBe(seguinte);
      escolhido.focus();
      fixture.componentRef.setInput('itens', []);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(document.activeElement).toBe(escolhido);
    } finally {
      seguinte.remove();
      escolhido.remove();
    }
  });

  it('mantém o foco em outro arquivo quando o retirado é confirmado com aviso', async () => {
    const primeiro = item({ fase: 'verificando' });
    const segundo = item({ id: 'a2' });
    const { host, fixture } = montarModoControlado({
      itens: [primeiro, segundo],
      permitirBaixar: true,
    });
    botaoDeRemocao(host, 'a1').focus();
    botaoDeRemocao(host, 'a1').click();
    fixture.componentRef.setInput('itens', [{ ...primeiro, podeRetirar: false }, segundo]);
    fixture.detectChanges();
    const outro = botaoDeRemocao(host, 'a2');
    expect(document.activeElement).toBe(outro);
    fixture.componentRef.setInput('itens', [
      { ...primeiro, fase: 'confirmadoComAviso', podeRetirar: false },
      segundo,
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(outro);
  });

  it('foca a mensagem de recusa quando o botão volta', async () => {
    const primeiro = item();
    const { host, fixture } = montarModoControlado({ itens: [primeiro] });
    const remover = botaoDeRemocao(host, 'a1');
    remover.focus();
    remover.click();
    fixture.componentRef.setInput('itens', [{ ...primeiro, podeRetirar: false }]);
    fixture.detectChanges();
    expect(document.activeElement).toBe(host.querySelector('.uni-uploader__drop'));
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

  it('foca a recusa se o foco permaneceu no controle do arquivo', async () => {
    const primeiro = item({ fase: 'confirmado' });
    const { host, fixture } = montarModoControlado({ itens: [primeiro], permitirBaixar: true });
    botaoDeRemocao(host, 'a1').focus();
    botaoDeRemocao(host, 'a1').click();
    fixture.componentRef.setInput('itens', [{ ...primeiro, podeRetirar: false }]);
    fixture.detectChanges();
    expect(document.activeElement).toBe(host.querySelector('button[aria-label^="Baixar"]'));
    fixture.componentRef.setInput('itens', [
      {
        ...primeiro,
        recusa: { codigo: 'recusa', mensagem: 'Não foi possível remover.', pagina: null },
      },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(host.querySelector('[data-recusa="a1"]'));
  });

  it('move o foco para o próximo arquivo quando o arquivo focado sai da lista', async () => {
    const primeiro = item();
    const segundo = item({ id: 'a2' });
    const { host, fixture } = montarModoControlado({ itens: [primeiro, segundo] });
    botaoDeRemocao(host, 'a1').focus();
    fixture.componentRef.setInput('itens', [segundo]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(botaoDeRemocao(host, 'a2'));
  });

  it('foca o último arquivo quando o focado no fim sai da lista', async () => {
    const primeiro = item();
    const segundo = item({ id: 'a2' });
    const { host, fixture } = montarModoControlado({ itens: [primeiro, segundo] });
    botaoDeRemocao(host, 'a2').focus();
    fixture.componentRef.setInput('itens', [primeiro]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(botaoDeRemocao(host, 'a1'));
  });

  it('leva o foco ao botão de anexar quando o último arquivo focado sai da lista', async () => {
    const { host, fixture } = montarModoControlado({ itens: [item()] });
    botaoDeRemocao(host, 'a1').focus();
    fixture.componentRef.setInput('itens', []);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(host.querySelector('.uni-uploader__drop'));
  });

  it('mantém o foco na linha quando o arquivo em envio troca de id', async () => {
    const local = item({ id: 'local-1', fase: 'enviando' });
    const { host, fixture } = montarModoControlado({ itens: [local] });
    botaoDeRemocao(host, 'local-1').focus();
    fixture.componentRef.setInput('itens', [{ ...local, id: 'servidor-1' }]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(botaoDeRemocao(host, 'servidor-1'));
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).not.toBe(host.querySelector('.uni-uploader__drop'));
  });

  it('mantém o foco na mesma posição quando o arquivo em envio troca de id entre dois', async () => {
    const local = item({ id: 'local-1', fase: 'enviando' });
    const outro = item({ id: 'a2' });
    const { host, fixture } = montarModoControlado({ itens: [local, outro] });
    botaoDeRemocao(host, 'local-1').focus();
    fixture.componentRef.setInput('itens', [{ ...local, id: 'servidor-1' }, outro]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(botaoDeRemocao(host, 'servidor-1'));
  });

  it('não move o foco quando ele está fora da lista', async () => {
    const { fixture } = montarModoControlado({ itens: [item()] });
    const fora = document.createElement('button');
    document.body.appendChild(fora);
    try {
      fora.focus();
      fixture.componentRef.setInput('itens', []);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(document.activeElement).toBe(fora);
    } finally {
      fora.remove();
    }
  });

  it('não desloca o foco de outro arquivo quando chega a recusa', async () => {
    const primeiro = item();
    const segundo = item({ id: 'a2' });
    const { host, fixture } = montarModoControlado({ itens: [primeiro, segundo] });
    botaoDeRemocao(host, 'a1').focus();
    botaoDeRemocao(host, 'a1').click();
    fixture.componentRef.setInput('itens', [{ ...primeiro, podeRetirar: false }, segundo]);
    fixture.detectChanges();
    const outro = botaoDeRemocao(host, 'a2');
    expect(document.activeElement).toBe(outro);
    fixture.componentRef.setInput('itens', [
      {
        ...primeiro,
        recusa: { codigo: 'recusa', mensagem: 'Não foi possível remover.', pagina: null },
      },
      segundo,
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(outro);
  });
});
