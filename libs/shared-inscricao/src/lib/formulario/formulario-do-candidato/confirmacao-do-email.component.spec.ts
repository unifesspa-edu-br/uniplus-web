import { describe, expect, it, vi } from 'vitest';
import { montar, resposta } from './confirmacao-do-email.component.testing';

describe('confirmação do endereço', () => {
  it('associa as recusas do pedido e o motivo ao botão', () => {
    const fixture = montar();
    fixture.componentRef.setInput('recusasDoPedido', ['Pedido recusado']);
    fixture.componentRef.setInput('motivoParaNaoPedir', 'Aguarde.');
    fixture.detectChanges();
    const botao: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(botao.getAttribute('aria-describedby')?.split(/\s+/)).toEqual([
      'email-motivo-pedido',
      'email-recusas-pedido',
    ]);
    expect(fixture.nativeElement.querySelector('#email-recusas-pedido').textContent).toContain(
      'Pedido recusado',
    );
    fixture.componentRef.setInput('motivoParaNaoPedir', '');
    fixture.detectChanges();
    expect(botao.getAttribute('aria-describedby')).toBe('email-recusas-pedido');
  });

  it('apresenta o endereço do pedido e oculta o código para outro endereço', () => {
    const fixture = montar();
    expect(fixture.nativeElement.textContent).toContain(
      'O código foi enviado para teste@example.com.',
    );
    fixture.componentRef.setInput('enderecoDoPedidoCorresponde', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      'O código enviado é para teste@example.com. Para o endereço digitado, peça outro código.',
    );
    fixture.componentRef.setInput('enderecoDoPedidoCorresponde', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input')).not.toBeNull();
  });

  it('anuncia a confirmação quando o foco está fora do trecho', () => {
    const fixture = montar();
    const externo = document.createElement('button');
    document.body.appendChild(externo);
    externo.focus();
    fixture.componentRef.setInput('confirmado', true);
    fixture.detectChanges();
    expect(document.activeElement).toBe(externo);
    expect(fixture.nativeElement.querySelector('[aria-live]').textContent).toContain(
      'Endereço confirmado.',
    );
    externo.remove();
  });

  it('anuncia a confirmação e mantém o foco no botão de pedir código', () => {
    const fixture = montar();
    const elemento = fixture.nativeElement as HTMLElement;
    document.body.appendChild(elemento);
    const botao = elemento.querySelector<HTMLButtonElement>('button');
    if (!botao) throw new Error('Botão de pedido ausente.');
    botao.focus();
    fixture.componentRef.setInput('confirmado', true);
    fixture.detectChanges();
    expect(document.activeElement).toBe(botao);
    expect(elemento.querySelector('[aria-live]')?.textContent).toContain('Endereço confirmado.');
    elemento.remove();
  });
  it('mantém os alertas vazios antes das recusas e preenche os mesmos blocos', () => {
    const fixture = montar();
    const alertas = fixture.nativeElement.querySelectorAll(
      '[role="alert"]',
    ) as NodeListOf<HTMLElement>;
    expect(alertas).toHaveLength(2);
    expect(alertas[0].textContent?.trim()).toBe('');
    expect(alertas[1].textContent?.trim()).toBe('');
    fixture.componentRef.setInput('recusasDoPedido', ['Pedido recusado']);
    fixture.componentRef.setInput('recusasDaConfirmacao', ['Código recusado']);
    fixture.detectChanges();
    const depois = fixture.nativeElement.querySelectorAll('[role="alert"]');
    expect(depois[0]).toBe(alertas[0]);
    expect(depois[1]).toBe(alertas[1]);
    expect(alertas[0].textContent).toContain('Pedido recusado');
    expect(alertas[1].textContent).toContain('Código recusado');
  });

  it.each(['input', 'button[data-confirmacao-codigo]'])(
    'leva o foco de %s para a situação quando confirma',
    (seletor) => {
      const fixture = montar();
      const elemento = fixture.nativeElement as HTMLElement;
      document.body.appendChild(elemento);
      elemento.querySelector<HTMLElement>(seletor)?.focus();
      fixture.componentRef.setInput('confirmado', true);
      fixture.detectChanges();
      const situacao = elemento.querySelector<HTMLElement>('[data-situacao]');
      expect(document.activeElement).toBe(situacao);
      expect(situacao?.textContent).toContain('Situação: Confirmado');
      expect(elemento.querySelector('[aria-live]')?.textContent).not.toContain(
        'Endereço confirmado.',
      );
      expect(elemento.querySelector(seletor)).toBeNull();
      elemento.remove();
    },
  );

  it('preserva o foco fora da confirmação quando o endereço é confirmado', () => {
    const fixture = montar();
    const elemento = fixture.nativeElement as HTMLElement;
    document.body.appendChild(elemento);
    const botao = elemento.querySelector<HTMLButtonElement>('button');
    if (!botao) throw new Error('Botão de pedido ausente.');
    botao.focus();
    fixture.componentRef.setInput('confirmado', true);
    fixture.detectChanges();
    expect(document.activeElement).toBe(botao);
    elemento.remove();
  });

  it('mostra espera quando existe pedido não confirmado mesmo com outro rótulo da API', () => {
    const fixture = montar();
    fixture.componentRef.setInput('resposta', {
      ...resposta,
      situacao: { codigo: 'NAO_CONFIRMADO', rotulo: 'Não confirmado' },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Situação: Aguardando confirmação');
  });

  it('mostra o rótulo da API quando não existe pedido pendente', () => {
    const fixture = montar();
    fixture.componentRef.setInput('resposta', {
      ...resposta,
      situacao: { codigo: 'NAO_CONFIRMADO', rotulo: 'Não confirmado' },
      ultimoPedido: null,
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Situação: Não confirmado');
  });

  it('mostra que aguarda confirmação após editar o endereço confirmado', () => {
    const fixture = montar();
    fixture.componentRef.setInput('resposta', {
      ...resposta,
      situacao: { codigo: 'CONFIRMADO', rotulo: 'Confirmado' },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Situação: Aguardando confirmação');
  });
  it('mostra a situação recebida e o aviso quando confirmado', () => {
    const fixture = montar();
    expect(fixture.nativeElement.textContent).toContain('Aguardando confirmação');
    fixture.componentRef.setInput('confirmado', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Confirmado');
    expect(fixture.nativeElement.textContent).toContain('precisará confirmá-lo novamente');
  });

  it('mantém o código anterior quando a confirmação está indisponível', () => {
    const fixture = montar();
    fixture.componentRef.setInput('resposta', {
      ...resposta,
      pedidoDeConfirmacao: { codigo: 'INDISPONIVEL', rotulo: 'Indisponível' },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Você pode salvar e enviar o formulário');
    expect(fixture.nativeElement.textContent).not.toContain('Pedir código');
    expect(fixture.nativeElement.querySelector('input')).not.toBeNull();
  });

  it('oferece pedido obrigatório e oculta o campo sem pedido anterior', () => {
    const fixture = montar();
    fixture.componentRef.setInput('resposta', {
      ...resposta,
      ultimoPedido: null,
      pedidoDeConfirmacao: { codigo: 'OBRIGATORIO', rotulo: 'Obrigatório' },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Pedir código');
    expect(fixture.nativeElement.querySelector('input')).toBeNull();
  });

  it('remove separadores e confirma com Enter sem enviar o formulário', () => {
    const fixture = montar();
    const confirmar = vi.fn();
    fixture.componentInstance.confirmar.subscribe(confirmar);
    const campo: HTMLInputElement = fixture.nativeElement.querySelector('input');
    campo.value = '1234 - 5678';
    campo.dispatchEvent(new Event('input'));
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    campo.dispatchEvent(enter);
    expect(campo.value).toBe('12345678');
    expect(confirmar).toHaveBeenCalledWith('12345678');
    expect(enter.defaultPrevented).toBe(true);
    expect(campo.autocomplete).toBe('one-time-code');
    expect(campo.getAttribute('inputmode')).toBe('numeric');
  });

  it('mostra todas as recusas em ordem e associa as do código ao campo', () => {
    const fixture = montar();
    fixture.componentRef.setInput('recusasDoPedido', ['Primeira do pedido', 'Segunda do pedido']);
    fixture.componentRef.setInput('recusasDaConfirmacao', [
      'Primeira do código',
      'Segunda do código',
    ]);
    fixture.detectChanges();
    const campo: HTMLInputElement = fixture.nativeElement.querySelector('input');
    const texto = fixture.nativeElement.textContent as string;
    expect(texto.indexOf('Primeira do pedido')).toBeLessThan(texto.indexOf('Segunda do pedido'));
    expect(texto.indexOf('Primeira do código')).toBeLessThan(texto.indexOf('Segunda do código'));
    expect(campo.getAttribute('aria-describedby')).toBe('email-recusas');
    expect(campo.getAttribute('aria-invalid')).toBe('true');
  });

  it('impede pedido durante a espera e explica o motivo', () => {
    const fixture = montar();
    const pedir = vi.fn();
    fixture.componentInstance.pedirCodigo.subscribe(pedir);
    fixture.componentRef.setInput('segundosParaVencer', 30);
    fixture.componentRef.setInput('segundosParaNovoCodigo', 12);
    fixture.detectChanges();
    const botao: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    botao.click();
    expect(pedir).not.toHaveBeenCalled();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('email-motivo-pedido');
    expect(fixture.nativeElement.textContent).toContain('Validade do código: 30 s.');
    expect(fixture.nativeElement.textContent).toContain('Aguarde 12 s para pedir outro código.');
    expect(fixture.nativeElement.textContent).not.toContain('Espera para novo código');
  });

  it('mostra minutos e segundos apenas quando são maiores que zero', () => {
    const fixture = montar();
    fixture.componentRef.setInput('segundosParaVencer', 800);
    fixture.componentRef.setInput('segundosParaNovoCodigo', 60);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Validade do código: 13 min 20 s.');
    expect(fixture.nativeElement.textContent).toContain('Aguarde 1 min para pedir outro código.');
    expect(fixture.nativeElement.textContent).not.toContain('1 min 0 s');
  });

  it('informa o vencimento e orienta pedir outro código', () => {
    const fixture = montar();
    expect(fixture.nativeElement.textContent).toContain('O código venceu. Peça outro.');
    expect(fixture.nativeElement.textContent).not.toContain('Validade do código');
  });

  it('informa o vencimento sem sugerir pedido indisponível', () => {
    const fixture = montar();
    fixture.componentRef.setInput('resposta', {
      ...resposta,
      pedidoDeConfirmacao: { codigo: 'INDISPONIVEL', rotulo: 'Indisponível' },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('O código venceu.');
    expect(fixture.nativeElement.textContent).not.toContain('Peça outro.');
  });

  it('oculta a validade e o campo quando o endereço está confirmado', () => {
    const fixture = montar();
    fixture.componentRef.setInput('segundosParaVencer', 45);
    fixture.componentRef.setInput('confirmado', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Validade do código');
    expect(fixture.nativeElement.textContent).not.toContain('O código venceu');
    expect(fixture.nativeElement.querySelector('input')).toBeNull();
  });

  it('oculta a validade e o campo quando o último pedido está confirmado', () => {
    const fixture = montar();
    if (!resposta.ultimoPedido) throw new Error('Pedido anterior ausente.');
    fixture.componentRef.setInput('resposta', {
      ...resposta,
      ultimoPedido: { ...resposta.ultimoPedido, confirmado: true },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('O código venceu');
    expect(fixture.nativeElement.querySelector('input')).toBeNull();
  });

  it('aceita código colado com separadores e mais de oito dígitos', () => {
    const fixture = montar();
    const confirmar = vi.fn();
    fixture.componentInstance.confirmar.subscribe(confirmar);
    const campo: HTMLInputElement = fixture.nativeElement.querySelector('input');
    const texto = '1234 - 5678 9';
    expect(campo.maxLength).toBeGreaterThanOrEqual(texto.length);
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(confirmar).toHaveBeenCalledWith('123456789');
  });

  it('mantém a região viva ao receber um anúncio', () => {
    const fixture = montar();
    const regiao = fixture.nativeElement.querySelector('[aria-live]');
    fixture.componentRef.setInput('anuncio', 'Aguarde.');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-live]')).toBe(regiao);
    expect(regiao.textContent).toContain('Aguarde.');
  });

  it('emite o pedido quando está disponível', () => {
    const fixture = montar();
    const pedir = vi.fn();
    fixture.componentInstance.pedirCodigo.subscribe(pedir);
    fixture.nativeElement.querySelector('button').click();
    expect(pedir).toHaveBeenCalledOnce();
  });

  it('impede confirmação indisponível também pelo Enter', () => {
    const fixture = montar();
    const confirmar = vi.fn();
    fixture.componentInstance.confirmar.subscribe(confirmar);
    fixture.componentRef.setInput('motivoParaNaoConfirmar', 'Aguarde a confirmação.');
    fixture.detectChanges();
    const campo: HTMLInputElement = fixture.nativeElement.querySelector('input');
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    const botao = fixture.nativeElement.querySelectorAll('button')[1] as HTMLButtonElement;
    botao.click();
    expect(botao.getAttribute('aria-describedby')).toBe('email-motivo-confirmacao');
    expect(confirmar).not.toHaveBeenCalled();
  });
});
