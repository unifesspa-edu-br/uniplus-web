import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CampoNaTela } from './campo-de-etiquetas.testing';
import { CampoDeEtiquetasComponent } from './campo-de-etiquetas';

let tela: CampoNaTela;

beforeEach(() => {
  tela = new CampoNaTela();
});

afterEach(() => tela.desmontar());

describe('campo de etiquetas: separação dos itens', () => {
  it('Enter inclui o texto digitado e não envia o formulário', () => {
    tela.escrever('casa');
    const enter = tela.teclar('Enter');

    expect(enter.defaultPrevented).toBe(true);
    expect(tela.etiquetas()).toEqual(['casa']);
    expect(tela.controle.value).toEqual(['casa']);
    expect(tela.campo.value).toBe('');
  });

  it('Enter com Shift também não envia o formulário', () => {
    expect(tela.teclar('Enter', { shiftKey: true }).defaultPrevented).toBe(true);
  });

  it('digitar «;» separa o item sem esperar o Enter', () => {
    tela.escrever('casa;');

    expect(tela.etiquetas()).toEqual(['casa']);
    expect(tela.campo.value).toBe('');
  });

  it('o «;» digitado de novo, com o mesmo resultado, volta a limpar o campo', () => {
    tela.escrever(';');
    tela.escrever(';');

    expect(tela.campo.value).toBe('');
  });

  it('colar texto com «;» inclui todos os itens, inclusive o último', () => {
    tela.escrever('casa; rio;sol', 'insertFromPaste');

    expect(tela.etiquetas()).toEqual(['casa', 'rio', 'sol']);
    expect(tela.campo.value).toBe('');
  });

  it.each(['paste', 'drop'] as const)('cada linha do texto de um %s vira um item', (origem) => {
    tela.inserirDeFora(origem, 'casa\r\nrio\nsol\n');

    expect(tela.etiquetas()).toEqual(['casa', 'rio', 'sol']);
    expect(tela.campo.value).toBe('');
  });

  it.each([
    ['no meio do texto digitado', [2, 2], ['abx', 'ycd']],
    ['sobre o trecho selecionado', [1, 3], ['ax', 'yd']],
  ])('colar várias linhas %s entra ali', (_onde, [inicio, fim], itens) => {
    tela.escrever('abcd');
    tela.campo.setSelectionRange(inicio, fim);

    tela.inserirDeFora('paste', 'x\ny');

    expect(tela.etiquetas()).toEqual(itens);
  });

  it('colar uma linha só, com quebra no fim, não separa o que já está no campo', () => {
    tela.escrever('ca');

    tela.inserirDeFora('paste', 'sa\n');

    expect(tela.campo.value).toBe('casa');
    expect(tela.etiquetas()).toEqual([]);
  });

  it.each([{ isComposing: true }, { keyCode: 229 }])(
    'o Enter que confirma a composição do teclado não separa o item (%o)',
    (composicao) => {
      tela.escrever('casa');

      const enter = tela.teclar('Enter', composicao);

      expect(enter.defaultPrevented).toBe(false);
      expect(tela.etiquetas()).toEqual([]);
      expect(tela.campo.value).toBe('casa');
    },
  );

  it('tira os espaços das pontas e ignora itens vazios', () => {
    tela.escrever('  casa  ;   ;; rio ;', 'insertFromPaste');

    expect(tela.controle.value).toEqual(['casa', 'rio']);
    expect(tela.recusas()).toEqual([]);
  });
});

describe('campo de etiquetas: recusas', () => {
  it('não usa maxlength, e o texto comprido fica inteiro com a recusa ligada ao campo', () => {
    tela.incluir('paralelepípedo');

    expect(tela.campo.hasAttribute('maxlength')).toBe(false);
    expect(tela.campo.value).toBe('paralelepípedo');
    expect(tela.recusas()).toEqual(['«paralelepípedo» tem 14 caracteres. Encurte para até 10.']);
    expect(tela.campo.getAttribute('aria-invalid')).toBe('true');
    const descricao = document.getElementById(tela.campo.getAttribute('aria-describedby') ?? '');
    expect(descricao?.textContent).toContain('Encurte para até 10.');
    expect(descricao?.getAttribute('aria-live')).toBe('polite');
  });

  it('recusa o item repetido, sem incluí-lo duas vezes', () => {
    tela.incluir('casa');
    tela.incluir(' casa ');

    expect(tela.etiquetas()).toEqual(['casa']);
    expect(tela.recusas()).toEqual(['«casa» já está na lista. Apague a repetição.']);
    expect(tela.campo.value).toBe('casa');
  });

  it.each([
    ['maiúscula', '9.39.1 a)', '9.39.1 A)'],
    ['acento', 'Seção 1', 'secao 1'],
  ])('trata como repetido o item que só difere por %s', (_, primeiro, segundo) => {
    tela.incluir(primeiro);
    tela.incluir(segundo);

    expect(tela.etiquetas()).toEqual([primeiro]);
    expect(tela.recusas()).toEqual([`«${segundo}» já está na lista. Apague a repetição.`]);
  });

  it('não trata como repetido o item que difere pela pontuação', () => {
    tela.incluir('3.8');
    tela.incluir('3.8.');

    expect(tela.etiquetas()).toEqual(['3.8', '3.8.']);
  });

  it('conta como um só o caractere colado com o acento separado', () => {
    const item = 'açúcar 1.2';

    tela.incluir(item.normalize('NFD'));

    expect(tela.recusas()).toEqual([]);
    expect(tela.controle.value).toEqual([item]);
  });

  it('na colagem, os itens bons entram e os recusados ficam com todas as recusas juntas', () => {
    tela.escrever('casa;paralelepípedo;casa;rio', 'insertFromPaste');

    expect(tela.etiquetas()).toEqual(['casa', 'rio']);
    expect(tela.campo.value).toBe('paralelepípedo; casa');
    expect(tela.recusas()).toEqual([
      '«paralelepípedo» tem 14 caracteres. Encurte para até 10.',
      '«casa» já está na lista. Apague a repetição.',
    ]);
  });

  it('o controle fica inválido enquanto há texto recusado e volta a valer depois', () => {
    tela.incluir('paralelepípedo');
    expect(tela.controle.errors).toEqual({ itensRecusados: true });

    tela.escrever('paralelep');
    expect(tela.controle.invalid).toBe(true);
    tela.teclar('Enter');

    expect(tela.controle.valid).toBe(true);
    expect(tela.campo.getAttribute('aria-invalid')).toBeNull();
    expect(tela.recusas()).toEqual([]);
  });

  it('colar outro texto com «;» sobre o recusado separa de novo', () => {
    tela.escrever('paralelepípedo;paralelogramo', 'insertFromPaste');

    tela.escrever('casa;rio', 'insertFromPaste');

    expect(tela.etiquetas()).toEqual(['casa', 'rio']);
    expect(tela.recusas()).toEqual([]);
  });

  it('colar a correção de um item recusado não separa pelo «;» que já estava no campo', () => {
    tela.escrever('paralelepípedo;paralelogramo', 'insertFromPaste');

    tela.escrever('casa; paralelogramo', 'insertFromPaste', 'casa');

    expect(tela.etiquetas()).toEqual([]);
    expect(tela.campo.value).toBe('casa; paralelogramo');
  });

  it('corrigir o texto recusado não o separa de novo a cada tecla', () => {
    tela.escrever('paralelepípedo;paralelogramo', 'insertFromPaste');
    tela.escrever('paralelepíp; paralelogramo', 'deleteContentBackward');

    expect(tela.etiquetas()).toEqual([]);
    expect(tela.campo.value).toBe('paralelepíp; paralelogramo');
    expect(tela.recusas()).toHaveLength(2);
  });

  it('apagar o texto recusado desfaz a recusa', () => {
    tela.incluir('paralelepípedo');
    tela.escrever('', 'deleteContentBackward');

    expect(tela.controle.valid).toBe(true);
    expect(tela.recusas()).toEqual([]);
  });

  it('retirar o item repetido desfaz a recusa e mantém o texto no campo', () => {
    tela.incluir('casa');
    tela.incluir('casa');
    tela.retirar('casa');

    expect(tela.recusas()).toEqual([]);
    expect(tela.controle.valid).toBe(true);
    expect(tela.campo.value).toBe('casa');
  });
});

describe('campo de etiquetas: saída do campo', () => {
  it('ao sair do campo, o texto ainda não separado vira item', () => {
    tela.focar(tela.campo);
    tela.escrever('casa');
    tela.focar(tela.um('#fora'));

    expect(tela.controle.value).toEqual(['casa']);
    expect(tela.controle.touched).toBe(true);
  });

  it('ao sair do campo, o texto que não pode entrar é recusado e continua nele', () => {
    tela.focar(tela.campo);
    tela.escrever('paralelepípedo');
    tela.focar(tela.um('#fora'));

    expect(tela.campo.value).toBe('paralelepípedo');
    expect(tela.recusas()).toHaveLength(1);
    expect(tela.controle.invalid).toBe(true);
  });

  it('passar do campo para um botão de retirar não conta como sair', () => {
    tela.incluir('casa');
    tela.focar(tela.campo);
    tela.escrever('rio');
    tela.focar(tela.botaoDeRetirar('casa'));

    expect(tela.controle.value).toEqual(['casa']);
    expect(tela.campo.value).toBe('rio');
    expect(tela.controle.touched).toBe(false);
  });
});

describe('campo de etiquetas: retirada e anúncios', () => {
  beforeEach(() => {
    tela.escrever('casa;rio;sol', 'insertFromPaste');
  });

  it('cada botão de retirar tem o texto do item no nome e não envia o formulário', () => {
    const botoes = [...tela.elemento.querySelectorAll('li button')];

    expect(tela.textos('li button')).toEqual(['Retirar casa', 'Retirar rio', 'Retirar sol']);
    expect(botoes.map((botao) => botao.getAttribute('type'))).toEqual([
      'button',
      'button',
      'button',
    ]);
  });

  it('ao retirar, o foco vai ao botão do item seguinte', () => {
    tela.retirar('rio');

    expect(tela.controle.value).toEqual(['casa', 'sol']);
    expect(document.activeElement).toBe(tela.botaoDeRetirar('sol'));
  });

  it('ao retirar o último da lista, o foco vai ao botão do item anterior', () => {
    tela.retirar('sol');

    expect(document.activeElement).toBe(tela.botaoDeRetirar('rio'));
  });

  it('sem itens, o foco vai ao campo e o valor fica vazio e válido', () => {
    tela.retirar('casa');
    tela.retirar('rio');
    tela.retirar('sol');

    expect(document.activeElement).toBe(tela.campo);
    expect(tela.controle.value).toEqual([]);
    expect(tela.controle.valid).toBe(true);
    expect(tela.elemento.querySelector('ul')).toBeNull();
  });

  it('anuncia a inclusão e a retirada ao leitor de tela', () => {
    expect(tela.anuncio()).toBe('Incluído: casa, rio, sol.');

    tela.retirar('rio');

    expect(tela.anuncio()).toBe('Retirado: rio.');
  });
});

describe('campo de etiquetas: rótulo, dica e formulário', () => {
  it('mostra o rótulo ligado ao campo e usado como nome da lista', () => {
    tela.incluir('casa');
    const rotulo = tela.um('label') as HTMLLabelElement;

    expect(rotulo.textContent?.trim()).toBe('Palavras-chave');
    expect(rotulo.htmlFor).toBe(tela.campo.id);
    expect(tela.um('ul').getAttribute('aria-labelledby')).toBe(rotulo.id);
  });

  it('descreve o campo pela dica só quando ela existe', () => {
    expect(tela.campo.getAttribute('aria-describedby')).toBeNull();

    tela.fixture.componentInstance.dica.set('Separe com «;».');
    tela.fixture.detectChanges();

    const descricao = document.getElementById(tela.campo.getAttribute('aria-describedby') ?? '');
    expect(descricao?.textContent?.trim()).toBe('Separe com «;».');
  });

  it('sem dica própria, diz como incluir um item', () => {
    const semDica = TestBed.createComponent(CampoDeEtiquetasComponent);
    semDica.componentRef.setInput('fieldLabel', 'Palavras-chave');
    semDica.componentRef.setInput('maximoPorItem', 10);
    semDica.detectChanges();

    const elemento = semDica.nativeElement as HTMLElement;
    expect(elemento.querySelector('.field__hint')?.textContent?.trim()).toBe(
      'Tecle Enter ou «;» para incluir cada item.',
    );
  });

  it('o valor posto pelo formulário aparece e descarta texto pendente e recusa', () => {
    tela.incluir('paralelepípedo');
    tela.controle.setValue(['mar']);
    tela.fixture.detectChanges();

    expect(tela.etiquetas()).toEqual(['mar']);
    expect(tela.campo.value).toBe('');
    expect(tela.recusas()).toEqual([]);
    expect(tela.controle.valid).toBe(true);
  });

  it('desabilitado, bloqueia o campo e as retiradas e não altera o valor ao perder o foco', () => {
    tela.incluir('casa');
    tela.focar(tela.campo);
    tela.escrever('rio');
    tela.controle.disable();
    tela.fixture.detectChanges();
    tela.campo.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));

    expect(tela.campo.disabled).toBe(true);
    const botao = tela.botaoDeRetirar('casa');
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    const motivo = document.getElementById(botao.getAttribute('aria-describedby') ?? '');
    expect(motivo?.textContent?.trim()).toBe(
      'Os itens não podem ser retirados enquanto o campo está indisponível.',
    );
    botao.click();
    tela.fixture.detectChanges();
    expect(tela.etiquetas()).toContain('casa');
    expect(tela.controle.value).toEqual(['casa']);
    expect(tela.campo.value).toBe('rio');
  });
});

describe('campo de etiquetas: erro de quem usa o campo', () => {
  it('mostra o erro recebido, marca o campo como inválido e o liga à descrição', () => {
    tela.fixture.componentInstance.erro.set('Informe ao menos um item.');
    tela.fixture.detectChanges();

    expect(tela.recusas()).toEqual(['Informe ao menos um item.']);
    expect(tela.campo.getAttribute('aria-invalid')).toBe('true');
    const descricoes = tela.campo.getAttribute('aria-describedby')?.split(' ') ?? [];
    const textos = descricoes.map((id) => document.getElementById(id)?.textContent?.trim());
    expect(textos).toContain('Informe ao menos um item.');
  });
});

describe('campo de etiquetas: texto ainda não incluído', () => {
  it('avisa o que está escrito e ainda não é item', () => {
    tela.escrever('renda');
    expect(tela.fixture.componentInstance.pendente()).toBe('renda');

    tela.teclar('Enter');
    expect(tela.fixture.componentInstance.pendente()).toBe('');
  });

  it('repõe no campo o texto devolvido, com a recusa que ele tem', () => {
    tela.fixture.componentInstance.pendente.set('texto comprido demais');
    tela.fixture.detectChanges();

    expect(tela.campo.value).toBe('texto comprido demais');
    expect(tela.campo.getAttribute('aria-invalid')).toBe('true');
    expect(tela.etiquetas()).toEqual([]);
  });
});
