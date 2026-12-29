import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { item } from './publicar-documento.component.testing';
import {
  criarConfirmacaoDeTeste,
  inicio,
} from './confirmacao-de-publicacao-antecipada.component.testing';

describe('Confirmação de publicação antecipada', () => {
  let contexto: ReturnType<typeof criarConfirmacaoDeTeste>;
  let produto: typeof contexto.produto;
  let consultar: typeof contexto.consultar;
  let resposta: typeof contexto.resposta;
  let abrir: typeof contexto.abrir;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-02-10T11:59:59Z'));
    contexto = criarConfirmacaoDeTeste();
    ({ produto, consultar, resposta, abrir } = contexto);
  });
  afterEach(() => vi.useRealTimers());

  it('foca a opção com aviso e erro já associados após a renderização', async () => {
    const atual = item({ ...produto, avisoAntesDePublicar: 'Aviso sintético.' });
    consultar.mockReturnValue(of(resposta(inicio, atual)));
    const fixture = abrir(atual);
    await fixture.whenStable();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const controle = host.querySelector<HTMLInputElement>('input[type="checkbox"]');
    const publicar = host.querySelector<HTMLButtonElement>(
      '[data-testid="confirm-dialog-confirm"]',
    );
    if (!controle || !publicar) throw new Error('Controles ausentes.');
    const foco = vi.fn(() => ({
      invalido: controle.getAttribute('aria-invalid'),
      descricoes: controle
        .getAttribute('aria-describedby')
        ?.split(' ')
        .map((id) => host.querySelector(`[id="${id}"]`)?.textContent?.trim()),
    }));
    controle.addEventListener('focus', foco, { once: true });
    publicar.focus();
    publicar.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(foco).toHaveBeenCalledOnce();
    expect(foco.mock.results[0].value).toEqual({
      invalido: 'true',
      descricoes: [
        expect.stringContaining('Aviso sintético.'),
        'Confirme que quer publicar antes da data prevista.',
      ],
    });
    expect(fixture.componentInstance.aberto()).toBe(true);
  });

  it('remove o erro ao marcar e volta a validar ao desmarcar', async () => {
    const atual = item({ ...produto, avisoAntesDePublicar: 'Aviso sintético.' });
    consultar.mockReturnValue(of(resposta(inicio, atual)));
    const fixture = abrir(atual);
    await fixture.whenStable();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const controle = host.querySelector<HTMLInputElement>('input[type="checkbox"]');
    const publicar = host.querySelector<HTMLButtonElement>(
      '[data-testid="confirm-dialog-confirm"]',
    );
    if (!controle || !publicar) throw new Error('Controles ausentes.');
    const confirmado = vi.fn();
    fixture.componentInstance.confirmado.subscribe(confirmado);
    publicar.focus();
    publicar.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(controle.getAttribute('aria-invalid')).toBe('true');
    controle.click();
    fixture.detectChanges();
    expect(controle.checked).toBe(true);
    expect(document.activeElement).toBe(controle);
    expect(controle.getAttribute('aria-invalid')).toBeNull();
    expect(controle.getAttribute('aria-describedby')).toBe('pub-aviso-antes-de-publicar');
    expect(host.querySelector('#pub-antecipacao-erro')).toBeNull();
    expect(controle.closest('.field')?.classList.contains('is-error')).toBe(false);
    expect(confirmado).not.toHaveBeenCalled();
    expect(fixture.componentInstance.aberto()).toBe(true);
    controle.click();
    fixture.detectChanges();
    publicar.focus();
    publicar.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(controle.getAttribute('aria-invalid')).toBe('true');
    expect(controle.getAttribute('aria-describedby')).toContain('pub-antecipacao-erro');
    expect(confirmado).not.toHaveBeenCalled();
  });

  it('não desloca foco quando a confirmação fecha antes da renderização', async () => {
    const fixture = abrir();
    await fixture.whenStable();
    fixture.detectChanges();
    const controle = fixture.nativeElement.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    const publicar = fixture.nativeElement.querySelector(
      '[data-testid="confirm-dialog-confirm"]',
    ) as HTMLButtonElement;
    const foco = vi.fn();
    controle.addEventListener('focus', foco);
    publicar.focus();
    publicar.click();
    fixture.componentRef.setInput('aberto', false);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(foco).not.toHaveBeenCalled();
  });

  it('restaura o foco ao acionador ao fechar imediatamente durante a leitura', async () => {
    const leitura = new Subject<ReturnType<typeof resposta>>();
    consultar.mockReturnValue(leitura);
    const acionador = document.createElement('button');
    document.body.appendChild(acionador);
    try {
      acionador.focus();
      const fixture = abrir();
      fixture.componentRef.setInput('aberto', false);
      fixture.detectChanges();
      await Promise.resolve();
      expect(document.activeElement).toBe(acionador);
    } finally {
      acionador.remove();
    }
  });

  it('descarta resposta recebida após o fechamento', async () => {
    const leitura = new Subject<ReturnType<typeof resposta>>();
    consultar.mockReturnValue(leitura);
    const fixture = abrir();
    expect(
      fixture.nativeElement.querySelector('dialog').getAttribute('aria-describedby'),
    ).not.toContain('pub-aviso-antecipacao');
    await Promise.resolve();
    fixture.componentRef.setInput('aberto', false);
    fixture.detectChanges();
    const foco = document.createElement('button');
    document.body.appendChild(foco);
    foco.focus();
    try {
      leitura.next(resposta(inicio));
      leitura.complete();
      await fixture.whenStable();
      expect(fixture.componentInstance.motivo()).not.toBeNull();
      expect(document.activeElement).toBe(foco);
    } finally {
      foco.remove();
    }
  });
  it.each(['mudança voluntária', 'troca de modo', 'início da fase'])(
    'descarta foco quando ocorre %s antes da renderização',
    async (mudanca) => {
      const fixture = abrir();
      await fixture.whenStable();
      fixture.detectChanges();
      const controle = fixture.nativeElement.querySelector(
        'input[type="checkbox"]',
      ) as HTMLInputElement;
      const publicar = fixture.nativeElement.querySelector(
        '[data-testid="confirm-dialog-confirm"]',
      ) as HTMLButtonElement;
      const cancelar = fixture.nativeElement.querySelector(
        '[data-testid="confirm-dialog-cancel"]',
      ) as HTMLButtonElement;
      const foco = vi.fn();
      controle.addEventListener('focus', foco);
      publicar.focus();
      publicar.click();
      if (mudanca === 'mudança voluntária') cancelar.focus();
      if (mudanca === 'troca de modo') fixture.componentRef.setInput('modo', { tipo: 'avulso' });
      if (mudanca === 'início da fase') vi.setSystemTime(new Date(inicio));
      fixture.detectChanges();
      await fixture.whenStable();
      expect(foco).not.toHaveBeenCalled();
    },
  );
});
