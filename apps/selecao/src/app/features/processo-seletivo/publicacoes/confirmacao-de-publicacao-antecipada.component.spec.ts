import { TestBed } from '@angular/core/testing';
import { PapelDaPublicacaoPrevistaCodigo } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmacaoDePublicacaoAntecipadaComponent } from './confirmacao-de-publicacao-antecipada.component';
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

  it('exige confirmação antes do início e mostra o fim exclusivo do recurso', async () => {
    const fixture = abrir();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('antes de 12/02/2027, 09:00');
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Confirme que quer publicar');
    const controle = fixture.nativeElement.querySelector('input[type="checkbox"]');
    expect(controle.getAttribute('aria-invalid')).toBe('true');
    expect(controle.getAttribute('aria-describedby')).toBe('pub-antecipacao-erro');
    expect(fixture.nativeElement.querySelector('#pub-antecipacao-erro')).not.toBeNull();
    expect(document.activeElement).toBe(
      fixture.nativeElement.querySelector('input[type="checkbox"]'),
    );
    expect(fixture.componentInstance.aberto()).toBe(true);
    fixture.nativeElement.querySelector('input[type="checkbox"]').click();
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it.each([inicio, '2027-02-10T12:00:01Z'])(
    'dispensa confirmação no início ou depois: %s',
    async (agora) => {
      vi.setSystemTime(new Date(agora));
      const fixture = abrir();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(
        fixture.nativeElement.querySelector('dialog').getAttribute('aria-describedby'),
      ).not.toContain('pub-aviso-antecipacao');
      fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
      expect(fixture.componentInstance.aberto()).toBe(false);
    },
  );

  it('dispensa confirmação quando a fase não tem data', async () => {
    consultar.mockReturnValue(of(resposta(null)));
    const fixture = abrir();
    await fixture.whenStable();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it('reavalia o horário ao confirmar', async () => {
    const fixture = abrir();
    await fixture.whenStable();
    fixture.detectChanges();
    vi.setSystemTime(new Date(inicio));
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it('associa os dois avisos ao diálogo antes do controle', async () => {
    const fixture = abrir();
    const comAviso = item({ ...produto, avisoAntesDePublicar: 'Confira o documento.' });
    consultar.mockReturnValue(of(resposta(inicio, comAviso)));
    fixture.componentRef.setInput('modo', {
      tipo: 'previsto',
      faseId: 'fase',
      item: comAviso,
      politica: null,
      corrigido: null,
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const dialogo = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialogo.getAttribute('aria-describedby')).toContain('pub-aviso-antes-de-publicar');
    expect(dialogo.getAttribute('aria-describedby')).toContain('pub-aviso-antecipacao');
    expect(dialogo.textContent).toContain('Confira o documento.');
    expect(dialogo.textContent).toContain('A fase começa em');
  });

  it.each([
    [null, 'Novo aviso'],
    ['Aviso antigo', 'Aviso alterado'],
    ['Aviso antigo', null],
  ])('atualiza o aviso de %s para %s', async (anterior, aviso) => {
    consultar.mockReturnValue(
      of(resposta(inicio, item({ ...produto, avisoAntesDePublicar: aviso }))),
    );
    const fixture = abrir(item({ ...produto, avisoAntesDePublicar: anterior }));
    await fixture.whenStable();
    fixture.detectChanges();
    if (anterior) expect(fixture.nativeElement.textContent).not.toContain(anterior);
    const alerta = fixture.nativeElement.querySelector('#pub-aviso-antes-de-publicar');
    const controle = fixture.nativeElement.querySelector('input[type="checkbox"]');
    if (aviso) expect(alerta?.textContent).toContain(aviso);
    else expect(alerta).toBeNull();
    const ids = controle.getAttribute('aria-labelledby').split(' ');
    expect(ids).toEqual(['pub-aviso-antecipacao', 'pub-antecipacao-rotulo']);
    const partes = ids.map((id: string) => {
      const elemento = fixture.nativeElement.querySelector(`[id="${id}"]`) as HTMLElement | null;
      expect(elemento).not.toBeNull();
      return elemento?.textContent?.replace(/\s+/g, ' ').trim();
    });
    expect(partes[0]).toContain('A fase começa em');
    expect(partes[0]).toContain('recurso seria aceito antes de');
    expect(partes[1]).toBe('Quero publicar antes da data prevista');
    expect(controle.getAttribute('aria-describedby')).toBe(
      aviso ? 'pub-aviso-antes-de-publicar' : null,
    );
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    fixture.detectChanges();
    const descricoes = controle.getAttribute('aria-describedby').split(' ');
    expect(descricoes).toEqual([
      ...(aviso ? ['pub-aviso-antes-de-publicar'] : []),
      'pub-antecipacao-erro',
    ]);
    expect(new Set(descricoes).size).toBe(descricoes.length);
    for (const id of descricoes)
      expect(fixture.nativeElement.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
    expect(descricoes).not.toContain('pub-aviso-antecipacao');
  });

  it('mostra apenas a data quando não cabe recurso', async () => {
    consultar.mockReturnValue(
      of(resposta(inicio, item({ cabeRecurso: false, prazoPrevistoDoRecurso: null }))),
    );
    const fixture = abrir();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('recurso seria aceito');
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    expect(fixture.componentInstance.aberto()).toBe(true);
  });

  it('impede a confirmação quando o prazo não pode ser calculado', async () => {
    consultar.mockReturnValue(
      of(resposta(inicio, item({ cabeRecurso: true, prazoPrevistoDoRecurso: null }))),
    );
    const fixture = abrir();
    await fixture.whenStable();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    expect(fixture.componentInstance.aberto()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Ler de novo');
  });

  it('mostra apenas a data para resultado definitivo', async () => {
    const definitivo = item({
      papel: { codigo: PapelDaPublicacaoPrevistaCodigo.DEFINITIVO, rotulo: 'Definitivo' },
      cabeRecurso: false,
      prazoPrevistoDoRecurso: null,
    });
    consultar.mockReturnValue(of(resposta(inicio, definitivo)));
    const fixture = abrir();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('A fase começa em');
    expect(fixture.nativeElement.textContent).not.toContain('recurso seria aceito');
  });

  it('limpa a confirmação e lê novamente ao reabrir', async () => {
    const fixture = abrir();
    await fixture.whenStable();
    fixture.detectChanges();
    const controle = fixture.nativeElement.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    controle.click();
    fixture.componentRef.setInput('aberto', false);
    fixture.detectChanges();
    fixture.componentRef.setInput('aberto', true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(consultar).toHaveBeenCalledTimes(2);
    expect(
      (fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement).checked,
    ).toBe(false);
  });

  it('repete envio sem resposta sem nova leitura nem confirmação antecipada', async () => {
    const fixture = TestBed.createComponent(ConfirmacaoDePublicacaoAntecipadaComponent);
    fixture.componentRef.setInput('processoId', 'processo');
    fixture.componentRef.setInput('modo', {
      tipo: 'previsto',
      faseId: 'fase',
      item: produto,
      politica: null,
      corrigido: null,
    });
    fixture.componentRef.setInput('semResposta', true);
    fixture.componentRef.setInput('aberto', true);
    fixture.detectChanges();
    const confirmado = vi.fn();
    fixture.componentInstance.confirmado.subscribe(confirmado);
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    expect(consultar).not.toHaveBeenCalled();
    expect(confirmado).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('input[type="checkbox"]')).toBeNull();
  });
});
