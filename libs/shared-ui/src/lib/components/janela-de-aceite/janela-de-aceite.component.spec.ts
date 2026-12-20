import { TestBed } from '@angular/core/testing';
import { JanelaDeAceiteComponent, type EstadoDaJanelaDeAceite } from './janela-de-aceite.component';

const apresentando: EstadoDaJanelaDeAceite = {
  tipo: 'apresentando',
  versao: { id: '1', numero: 1, texto: 'Texto', resumo: 'resumo', ato: 'Ato' },
  perfis: ['Gestor'],
  enviando: false,
};

function exigir<T>(valor: T | null | undefined): T {
  if (valor == null) throw new Error('Elemento ausente');
  return valor;
}

function clicarAntesDaRenderizacao(host: HTMLElement): void {
  const botao = exigir(
    Array.from(host.querySelectorAll('button')).find((elemento) =>
      elemento.textContent?.includes('Aceitar e continuar'),
    ),
  );
  vi.useFakeTimers();
  const temporizador = vi.spyOn(globalThis, 'setTimeout');
  botao.click();
  const callback = temporizador.mock.calls.at(-1)?.[0];
  if (typeof callback === 'function') callback();
  temporizador.mockRestore();
  vi.useRealTimers();
}

describe('JanelaDeAceiteComponent', () => {
  function montar(estado: EstadoDaJanelaDeAceite = apresentando) {
    const fixture = TestBed.createComponent(JanelaDeAceiteComponent);
    fixture.componentRef.setInput('estado', estado);
    fixture.detectChanges();
    return { fixture, host: fixture.nativeElement as HTMLElement };
  }

  it('identifica a janela e mantém a região do texto acessível pelo teclado', () => {
    const { host } = montar();
    expect(host.querySelector('ui-dialog.janela-de-aceite .uni-dialog__panel')).not.toBeNull();
    const versao = exigir(host.querySelector('ui-versao-do-texto.versao-do-aceite'));
    const regiao = exigir(versao.querySelector('[aria-label^="Texto do termo"]'));
    expect(regiao.getAttribute('tabindex')).toBe('0');
  });

  it('apresenta o texto formatado abaixo do título da janela', () => {
    const versao = { ...apresentando.versao, texto: '# Título\n\n**Termo**' };
    const { host } = montar({ ...apresentando, versao });
    expect(host.querySelector('.uni-dialog__title')?.tagName).toBe('H3');
    expect(host.querySelector('ui-versao-do-texto h4')?.textContent).toBe('Título');
    expect(host.querySelector('ui-versao-do-texto strong')?.textContent).toBe('Termo');
    expect(host.querySelector('ui-versao-do-texto')?.textContent).not.toContain('**');
  });

  it('exige a caixa e associa o erro antes de aceitar', () => {
    const { fixture, host } = montar();
    const aceitar = vi.fn();
    fixture.componentInstance.aceitar.subscribe(aceitar);
    const botao = exigir(
      Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Aceitar e continuar'),
      ),
    );
    botao.click();
    fixture.detectChanges();
    const caixa = exigir(host.querySelector<HTMLInputElement>('input[type=checkbox]'));
    expect(aceitar).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(caixa);
    expect(host.querySelector('#' + caixa.getAttribute('aria-describedby'))?.textContent).toContain(
      'Marque',
    );
    caixa.click();
    fixture.detectChanges();
    botao.click();
    expect(aceitar).toHaveBeenCalledOnce();
  });

  it('rola o aceite e o erro até a área visível', async () => {
    const { fixture, host } = montar();
    const grupo = exigir(host.querySelector<HTMLElement>('.ui-versao-do-texto__aceite'));
    grupo.scrollIntoView = vi.fn();
    exigir(
      Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Aceitar e continuar'),
      ),
    ).click();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(grupo.scrollIntoView).toHaveBeenCalledWith({ block: 'end' });
    expect(grupo.querySelector('.field__error')).not.toBeNull();
  });

  it('rola somente depois de apresentar a mensagem de erro', () => {
    const { fixture, host } = montar();
    const grupo = exigir(host.querySelector<HTMLElement>('.ui-versao-do-texto__aceite'));
    const mensagensNaRolagem: boolean[] = [];
    grupo.scrollIntoView = () => mensagensNaRolagem.push(!!grupo.querySelector('.field__error'));
    clicarAntesDaRenderizacao(host);
    fixture.detectChanges();
    expect(mensagensNaRolagem).toEqual([true]);
  });

  it('anuncia mudança e ocupa os botões durante envio', () => {
    const { host } = montar({ ...apresentando, enviando: true, aviso: 'Leia novamente.' });
    const aviso = exigir(host.querySelector('[aria-live=polite][aria-atomic=true]'));
    expect(aviso.querySelector('ui-alert[variant=warning]')?.textContent).toContain(
      'O termo mudou',
    );
    expect(aviso.querySelector('[role=alert]')).toBeNull();
  });

  it('associa os botões à mensagem durante o envio', () => {
    const { host } = montar({ ...apresentando, enviando: true });
    const botao = exigir(host.querySelector<HTMLButtonElement>('[aria-busy=true]'));
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    const fechar = exigir(host.querySelector<HTMLButtonElement>('[aria-label="Fechar"]'));
    expect(fechar.getAttribute('aria-disabled')).toBe('true');
    expect(host.querySelector('#' + fechar.getAttribute('aria-describedby'))?.textContent).toBe(
      'Aguarde o registro do aceite do termo terminar.',
    );
    const continuar = exigir(host.querySelector<HTMLButtonElement>('.btn--quebrar-linha'));
    expect(continuar.disabled).toBe(false);
    expect(continuar.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
    expect(continuar.getAttribute('aria-describedby')).toBe(
      fechar.getAttribute('aria-describedby'),
    );
  });

  it('recusa os cliques no rodapé durante o envio', () => {
    const { fixture, host } = montar();
    const aceitar = vi.fn();
    const continuar = vi.fn();
    fixture.componentInstance.aceitar.subscribe(aceitar);
    fixture.componentInstance.continuarSem.subscribe(continuar);
    exigir(host.querySelector<HTMLInputElement>('input[type=checkbox]')).click();
    fixture.componentRef.setInput('estado', { ...apresentando, enviando: true });
    fixture.detectChanges();
    const botao = exigir(host.querySelector<HTMLButtonElement>('[aria-busy=true]'));
    const secundario = exigir(host.querySelector<HTMLButtonElement>('.btn--quebrar-linha'));
    expect(botao.disabled).toBe(false);
    expect(secundario.disabled).toBe(false);
    botao.click();
    secundario.click();
    expect(aceitar).not.toHaveBeenCalled();
    expect(continuar).not.toHaveBeenCalled();
  });

  it('identifica os perfis protegidos', () => {
    const { host } = montar({ ...apresentando, perfis: ['Gestor', 'Avaliador'] });
    expect(host.textContent).toContain('Perfil protegido: Gestor, Avaliador');
  });

  it('devolve o foco ao elemento anterior ao fechar', async () => {
    const anterior = document.createElement('button');
    document.body.append(anterior);
    anterior.focus();
    const { fixture, host } = montar();
    await fixture.whenStable();
    expect(document.activeElement).toBe(host.querySelector('[aria-label="Fechar"]'));
    fixture.componentRef.setInput('estado', { tipo: 'fechada' });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(anterior);
    anterior.remove();
  });

  it('anuncia a mudança quando a consulta está indisponível', () => {
    const { host } = montar({ tipo: 'indisponivel', aviso: 'Leia novamente.' });
    const aviso = exigir(host.querySelector('[aria-live=polite][aria-atomic=true]'));
    expect(aviso.querySelector('ui-alert[variant=warning]')?.textContent).toContain(
      'O termo mudou',
    );
    expect(aviso.textContent).toContain('Leia novamente.');
    expect(aviso.querySelector('[role=alert]')).toBeNull();
  });

  it('permite tentar novamente quando indisponível', () => {
    const { fixture, host } = montar({ tipo: 'indisponivel' });
    expect(host.querySelector('ui-alert[variant=danger] [role=alert]')?.textContent).toContain(
      'Não foi possível carregar o termo.',
    );
    const tentar = vi.fn();
    fixture.componentInstance.tentarNovamente.subscribe(tentar);
    exigir(
      Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Tentar novamente'),
      ),
    ).click();
    expect(tentar).toHaveBeenCalledOnce();
  });

  it('dispensa pelo botão de fechar e pelo Escape', () => {
    const { fixture, host } = montar();
    const continuar = vi.fn();
    fixture.componentInstance.continuarSem.subscribe(continuar);
    exigir(host.querySelector<HTMLButtonElement>('[aria-label="Fechar"]')).click();
    expect(continuar).toHaveBeenCalledOnce();
    const outra = montar();
    outra.fixture.componentInstance.continuarSem.subscribe(continuar);
    exigir(outra.host.querySelector('dialog')).dispatchEvent(
      new Event('cancel', { cancelable: true }),
    );
    expect(continuar).toHaveBeenCalledTimes(2);
  });

  it('impede o fechamento durante o envio', () => {
    const { fixture, host } = montar({ ...apresentando, enviando: true });
    const continuar = vi.fn();
    fixture.componentInstance.continuarSem.subscribe(continuar);
    exigir(host.querySelector<HTMLButtonElement>('[aria-label="Fechar"]')).click();
    exigir(host.querySelector('dialog')).dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(continuar).not.toHaveBeenCalled();
  });

  it('apresenta e focaliza a falha do envio', async () => {
    const { fixture, host } = montar();
    await fixture.whenStable();
    fixture.componentRef.setInput('estado', { ...apresentando, falha: 'Falha ao enviar' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    const erro = exigir(host.querySelector<HTMLElement>('[role=alert]'));
    expect(erro.matches('ui-alert[variant=danger]')).toBe(true);
    expect(erro.textContent).toContain('Falha ao enviar');
    expect(document.activeElement).toBe(erro);
  });
});
