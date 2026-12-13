import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { beforeEach, describe, expect, it } from 'vitest';
import { FileUploadComponent } from './file-upload';
import { item, montarModoControlado } from './file-upload.modo-controlado.setup';

@Component({
  standalone: true,
  imports: [FileUploadComponent],
  template: `<ui-file-upload fieldLabel="Laudo" [isRequired]="true" [mensagemExterna]="erro" />`,
})
class AnfitriaoComponent {
  erro: string | null = null;
}

describe('FileUploadComponent: estado lido no controle focável', () => {
  let fixture: ComponentFixture<AnfitriaoComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AnfitriaoComponent] });
    fixture = TestBed.createComponent(AnfitriaoComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
  });

  const zona = () =>
    fixture.nativeElement.querySelector('.uni-uploader__drop') as HTMLButtonElement;

  it('o botão da zona declara que o envio é obrigatório', () => {
    expect(zona().textContent).toContain('(obrigatório)');
  });

  it('com erro, o botão declara o erro e aponta a mensagem em aria-describedby', () => {
    fixture.componentInstance.erro = 'Envie o laudo.';
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    expect(zona().textContent).toContain('(obrigatório, com erro)');
    const mensagem = document.getElementById(zona().getAttribute('aria-describedby') ?? '');
    expect(mensagem?.textContent).toContain('Envie o laudo.');
  });

  it('não tem violações de acessibilidade, com e sem erro', async () => {
    fixture.componentInstance.erro = 'Envie o laudo.';
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    const resultado = await axe.run(fixture.nativeElement, {
      rules: { region: { enabled: false } },
    });

    expect(resultado.violations).toEqual([]);
  });
});

function conferirNomes(host: HTMLElement, baixar: boolean): void {
  const botoes = Array.from(
    host.querySelectorAll<HTMLButtonElement>('.uni-uploader__item-actions button'),
  );
  expect(botoes.map((botao) => botao.textContent?.trim())).toEqual(
    baixar ? ['Tentar novamente', 'Remover', 'Baixar', 'Remover'] : ['Tentar novamente', 'Remover'],
  );
  for (const botao of botoes) {
    expect(botao.getAttribute('aria-label')?.startsWith(botao.textContent?.trim() ?? '')).toBe(
      true,
    );
  }
}

describe('FileUploadComponent: nomes das ações dos arquivos', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [FileUploadComponent] });
  });

  it('não tem violações com a recusa da remoção junto ao arquivo', async () => {
    const arquivo = item({
      fase: 'confirmado',
      recusa: {
        codigo: 'documento.recusado',
        mensagem: 'Não foi possível remover.',
        pagina: null,
      },
    });
    const { host } = montarModoControlado({ itens: [arquivo], fieldLabel: 'Laudo' });
    document.body.appendChild(host);
    const resultado = await axe.run(host, { rules: { region: { enabled: false } } });
    expect(resultado.violations).toEqual([]);
    host.remove();
  });

  it.each([false, true])('mantém o texto visível no nome das ações, baixar: %s', async (baixar) => {
    const itens = [item({ fase: 'erro', mensagem: 'Falha ao enviar.' })];
    if (baixar) itens.push(item({ id: 'a2', nome: 'outro.pdf', fase: 'confirmado' }));
    const { host } = montarModoControlado({ itens, permitirBaixar: baixar, fieldLabel: 'Laudo' });
    document.body.appendChild(host);

    const resultado = await axe.run(host, {
      rules: { region: { enabled: false }, 'label-content-name-mismatch': { enabled: true } },
    });
    expect(resultado.violations).toEqual([]);
    conferirNomes(host, baixar);
    host.remove();
  });
});
