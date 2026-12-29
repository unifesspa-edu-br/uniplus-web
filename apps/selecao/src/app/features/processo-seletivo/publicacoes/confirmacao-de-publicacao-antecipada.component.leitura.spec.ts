import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { item } from './publicar-documento.component.testing';
import { ato } from './publicacoes-do-processo.page.testing';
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

  it('permite nova leitura após falha', async () => {
    consultar.mockReturnValueOnce(of({ ok: false })).mockReturnValueOnce(of(resposta(inicio)));
    const fixture = abrir();
    await Promise.resolve();
    fixture.detectChanges();
    const botoes = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    const reler = botoes.find((botao) => botao.textContent?.trim() === 'Ler de novo');
    if (!reler) throw new Error('Botão para ler novamente não encontrado.');
    reler.focus();
    reler.click();
    const destino = fixture.nativeElement.querySelector('[tabindex="-1"]');
    expect(document.activeElement).toBe(destino);
    await Promise.resolve();
    fixture.detectChanges();
    expect(consultar).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(destino);
    expect(fixture.nativeElement.textContent).toContain('A fase começa em');
  });

  it('mantém o foco na área de leitura quando a nova tentativa falha', async () => {
    consultar.mockReturnValue(of({ ok: false }));
    const fixture = abrir();
    await Promise.resolve();
    fixture.detectChanges();
    const reler = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((botao) => botao.textContent?.trim() === 'Ler de novo');
    if (!reler) throw new Error('Botão de nova leitura ausente.');
    reler.focus();
    reler.click();
    await Promise.resolve();
    fixture.detectChanges();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('[tabindex="-1"]'));
    const dialogo = fixture.nativeElement.querySelector('dialog');
    expect(dialogo.getAttribute('aria-describedby')).not.toContain('pub-aviso-antecipacao');
  });

  it('bloqueia após erro da consulta e permite recuperar com nova leitura', async () => {
    consultar
      .mockReturnValueOnce(throwError(() => new Error('Consulta indisponível')))
      .mockReturnValueOnce(of(resposta(inicio)));
    const fixture = abrir();
    await Promise.resolve();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    expect(fixture.componentInstance.aberto()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Não foi possível ler');
    const botao = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((elemento) => elemento.textContent?.trim() === 'Ler de novo');
    if (!botao) throw new Error('Botão de nova leitura ausente.');
    botao.click();
    await Promise.resolve();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('A fase começa em');
    fixture.nativeElement.querySelector('input[type="checkbox"]').click();
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it('ignora erro tardio da consulta anterior após reabertura válida', async () => {
    const anterior = new Subject<ReturnType<typeof resposta>>();
    consultar.mockReturnValueOnce(anterior).mockReturnValueOnce(of(resposta(inicio)));
    const fixture = abrir();
    fixture.componentRef.setInput('aberto', false);
    fixture.detectChanges();
    fixture.componentRef.setInput('aberto', true);
    fixture.detectChanges();
    await Promise.resolve();
    anterior.error(new Error('Consulta anterior indisponível'));
    await Promise.resolve();
    fixture.detectChanges();
    expect(fixture.componentInstance.motivo()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('A fase começa em');
    fixture.nativeElement.querySelector('input[type="checkbox"]').click();
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it.each([undefined, 'data inválida'])('bloqueia início ausente ou inválido: %s', async (data) => {
    const fase = {
      id: 'fase',
      produtos: [produto],
      etapas: [],
      ...(data === undefined ? {} : { inicioDaFase: data }),
    };
    consultar.mockReturnValue(of({ ok: true, data: { fases: [fase] } }));
    const fixture = abrir();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível ler');
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    expect(fixture.componentInstance.aberto()).toBe(true);
  });

  it.each(['ciclo alterado', 'ato publicado'])(
    'recusa %s e recupera após nova leitura válida',
    async (situacao) => {
      const atual =
        situacao === 'ciclo alterado'
          ? { ...produto, ciclo: produto.ciclo + 1 }
          : { ...produto, ato: ato('publicado') };
      consultar
        .mockReturnValueOnce(of(resposta(inicio, atual)))
        .mockReturnValueOnce(of(resposta(inicio)));
      const fixture = abrir();
      const confirmado = vi.fn();
      fixture.componentInstance.confirmado.subscribe(confirmado);
      await Promise.resolve();
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Não foi possível ler');
      fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
      expect(fixture.componentInstance.aberto()).toBe(true);
      expect(confirmado).not.toHaveBeenCalled();
      const reler = Array.from(
        fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
      ).find((botao) => botao.textContent?.trim() === 'Ler de novo');
      if (!reler) throw new Error('Botão de nova leitura ausente.');
      reler.click();
      await Promise.resolve();
      fixture.detectChanges();
      expect(consultar).toHaveBeenCalledTimes(2);
      expect(fixture.nativeElement.textContent).toContain('A fase começa em');
      fixture.nativeElement.querySelector('input[type="checkbox"]').click();
      fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
      expect(confirmado).toHaveBeenCalledOnce();
      expect(fixture.componentInstance.aberto()).toBe(false);
    },
  );

  it('recusa dados ausentes na leitura', async () => {
    consultar.mockReturnValue(of(resposta(inicio, item())));
    const fixture = abrir();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível ler');
  });
});
