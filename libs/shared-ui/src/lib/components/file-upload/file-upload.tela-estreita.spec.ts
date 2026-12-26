import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { FileUploadComponent } from './file-upload';

describe('FileUploadComponent: botão de anexar em tela estreita', () => {
  const montar = (botaoEmTelaEstreita: boolean) => {
    const fixture = TestBed.createComponent(FileUploadComponent);
    fixture.componentRef.setInput('fieldLabel', 'Enviar RG — Marina Exemplo');
    fixture.componentRef.setInput('botaoEmTelaEstreita', botaoEmTelaEstreita);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    return {
      zona: tela.querySelector('.uni-uploader') as HTMLElement,
      botao: tela.querySelector('.uni-uploader__drop') as HTMLButtonElement,
      tela,
    };
  };
  /** O nome do controle, na ordem dos elementos que o rotulam. */
  const nomeDe = (tela: HTMLElement, botao: HTMLButtonElement) =>
    (botao.getAttribute('aria-labelledby') ?? '')
      .split(' ')
      .map((id) => tela.querySelector(`[id="${id}"]`)?.textContent?.trim());

  it('sem pedir o botão, a zona segue só com o convite a arrastar', () => {
    const { zona, botao } = montar(false);

    expect(zona.classList).not.toContain('uni-uploader--botao-em-tela-estreita');
    expect(botao.textContent).not.toContain('Anexar arquivo');
  });

  it('pedido o botão, o mesmo controle leva os dois títulos, para o estilo escolher', () => {
    const { zona, tela } = montar(true);

    expect(zona.classList).toContain('uni-uploader--botao-em-tela-estreita');
    const botoes = tela.querySelectorAll('button.uni-uploader__drop');
    expect(botoes).toHaveLength(1);
    const titulos = [...botoes[0].querySelectorAll('.uni-uploader__title')];
    expect(titulos.map((titulo) => titulo.textContent)).toEqual([
      'Arraste um arquivo aqui ou selecione do computador',
      'Anexar arquivo',
    ]);
  });

  it('o nome do botão segue dizendo de qual documento e de qual pessoa é', () => {
    const { tela, botao } = montar(true);

    const [rotulo, conteudo] = nomeDe(tela, botao);
    expect(rotulo).toBe('Enviar RG — Marina Exemplo');
    expect(conteudo).toContain('Anexar arquivo');
  });
});
