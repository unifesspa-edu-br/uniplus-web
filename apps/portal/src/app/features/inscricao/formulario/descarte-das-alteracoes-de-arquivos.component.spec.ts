import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { DescarteDasAlteracoesDeArquivosComponent } from './descarte-das-alteracoes-de-arquivos.component';

describe('descarte de alterações de arquivos', () => {
  function montar() {
    const bloqueada = signal(false);
    const descartarAlteracoes = vi.fn().mockResolvedValue({ ok: true });
    TestBed.configureTestingModule({
      providers: [
        {
          provide: GravacaoDaInscricao,
          useValue: { bloqueada, envioDeDocumentos: () => ({ descartarAlteracoes }) },
        },
        AnuncioDaInscricao,
      ],
    });
    const fixture = TestBed.createComponent(DescarteDasAlteracoesDeArquivosComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const botao = tela.querySelector('button') as HTMLButtonElement;
    const abrir = () => {
      botao.click();
      fixture.detectChanges();
    };
    const confirmar = () =>
      (tela.querySelector('[data-testid="confirm-dialog-confirm"]') as HTMLButtonElement).click();
    return { fixture, tela, botao, abrir, confirmar, bloqueada, descartarAlteracoes };
  }

  it('apresenta a confirmação sem descartar e volta ao botão', async () => {
    const c = montar();
    c.botao.focus();
    c.abrir();
    await Promise.resolve();
    expect(c.descartarAlteracoes).not.toHaveBeenCalled();
    expect(c.tela.textContent).toContain('Descartar alterações de arquivos?');
    expect(c.tela.textContent).toContain(
      'Os arquivos novos e as retiradas que você marcou, em todos os formulários, serão descartados. Vale o último envio, o do seu comprovante. As respostas que você alterou na tela e ainda não enviou não são afetadas.',
    );
    expect(c.tela.querySelector('[data-variant="danger"]')?.textContent).toContain(
      'Descartar alterações',
    );
    (c.tela.querySelector('[data-testid="confirm-dialog-cancel"]') as HTMLButtonElement).click();
    c.fixture.detectChanges();
    expect(document.activeElement).toBe(c.botao);
    expect(c.descartarAlteracoes).not.toHaveBeenCalled();
  });

  it('fecha pelo Esc e devolve o foco sem descartar', async () => {
    const c = montar();
    c.botao.focus();
    c.abrir();
    await Promise.resolve();
    c.tela.querySelector('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }));
    c.fixture.detectChanges();
    expect(document.activeElement).toBe(c.botao);
    expect(c.descartarAlteracoes).not.toHaveBeenCalled();
  });

  it('confirma uma vez, mantém o botão focável e emite apenas no sucesso', async () => {
    const c = montar();
    let concluir!: (valor: { ok: true }) => void;
    c.descartarAlteracoes.mockReturnValue(
      new Promise((resolve) => {
        concluir = resolve;
      }),
    );
    const emitido = vi.fn();
    c.fixture.componentInstance.descartadas.subscribe(emitido);
    c.abrir();
    c.confirmar();
    c.fixture.detectChanges();
    expect(c.botao.textContent).toContain('Descartando…');
    expect(c.botao.getAttribute('aria-busy')).toBe('true');
    expect(c.botao.disabled).toBe(false);
    c.botao.click();
    c.fixture.detectChanges();
    expect(c.descartarAlteracoes).toHaveBeenCalledTimes(1);
    expect(emitido).not.toHaveBeenCalled();
    concluir({ ok: true });
    await Promise.resolve();
    await Promise.resolve();
    expect(emitido).toHaveBeenCalledTimes(1);
  });

  it('explica a indisponibilidade e ignora o clique', () => {
    const c = montar();
    c.bloqueada.set(true);
    c.fixture.detectChanges();
    c.botao.click();
    c.fixture.detectChanges();
    expect(c.botao.getAttribute('aria-disabled')).toBe('true');
    expect(c.tela.textContent).toContain('Aguarde o fim do envio em andamento.');
    expect(c.tela.querySelector('dialog')?.hasAttribute('open')).toBe(false);
  });

  it('mostra a recusa junto do botão sem emitir sucesso', async () => {
    const c = montar();
    c.descartarAlteracoes.mockResolvedValue({ ok: false, mensagem: 'Não foi possível descartar.' });
    const emitido = vi.fn();
    c.fixture.componentInstance.descartadas.subscribe(emitido);
    c.abrir();
    c.confirmar();
    await c.fixture.whenStable();
    c.fixture.detectChanges();
    expect(c.tela.querySelector('p')?.textContent).toContain('Não foi possível descartar.');
    expect(emitido).not.toHaveBeenCalled();
  });

  it('o erro do descarte usa role=alert', async () => {
    const c = montar();
    c.descartarAlteracoes.mockResolvedValue({ ok: false, mensagem: 'Não foi possível descartar.' });
    c.abrir();
    c.confirmar();
    await c.fixture.whenStable();
    c.fixture.detectChanges();
    expect(c.tela.querySelector('p[role="alert"]')?.textContent).toContain(
      'Não foi possível descartar.',
    );
  });

  it('o botão aponta o aviso de espera por aria-describedby', () => {
    const c = montar();
    expect(c.botao.hasAttribute('aria-describedby')).toBe(false);
    c.bloqueada.set(true);
    c.fixture.detectChanges();
    const id = c.botao.getAttribute('aria-describedby');
    const aviso = c.tela.querySelector('p');
    expect(id).toBeTruthy();
    expect(aviso?.id).toBe(id);
    expect(aviso?.textContent).toContain('Aguarde o fim do envio em andamento.');
    expect(aviso?.hasAttribute('role')).toBe(false);
  });
});
