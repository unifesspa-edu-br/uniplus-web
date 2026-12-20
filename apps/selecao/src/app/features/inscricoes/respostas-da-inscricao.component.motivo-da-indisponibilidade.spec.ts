import { TestBed } from '@angular/core/testing';
import { FormaDoValorDoItemCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it, vi } from 'vitest';

import { item } from './detalhe-da-inscricao-dados.testing';
import { chaveDoCampo, type RevelacaoDoCampo } from './detalhe-da-inscricao.service';
import { RespostasDaInscricaoComponent } from './respostas-da-inscricao.component';

const campos = ['CPF', 'Passaporte'].map((rotulo) => ({
  ...item(rotulo, rotulo, FormaDoValorDoItemCodigo.TEXTO, '***'),
  podeRevelar: true,
}));
const espera = 'Aguarde: a revelação deste dado está em andamento.';

function criar(estado?: RevelacaoDoCampo) {
  const fixture = TestBed.createComponent(RespostasDaInscricaoComponent);
  fixture.componentRef.setInput('itens', campos);
  fixture.componentRef.setInput(
    'revelacoes',
    new Map(estado ? [[chaveDoCampo('CPF', null), estado]] : []),
  );
  fixture.detectChanges();
  return fixture;
}

describe('motivo da indisponibilidade de revelar', () => {
  it('não emite ao clicar enquanto a revelação está pendente', () => {
    const fixture = criar({ estado: 'pendente' });
    const emitir = vi.fn();
    fixture.componentInstance.revelar.subscribe(emitir);
    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    expect(emitir).not.toHaveBeenCalled();
  });

  it('descreve o botão pendente com o aviso visível', () => {
    const host: HTMLElement = criar({ estado: 'pendente' }).nativeElement;
    const botao = host.querySelector<HTMLButtonElement>('button');
    const aviso = host.querySelector<HTMLElement>('.resposta__aviso');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.disabled).toBe(false);
    expect(botao?.getAttribute('aria-describedby')).toBe(aviso?.id);
    expect(aviso?.id).toBeTruthy();
    expect(aviso?.textContent?.trim()).toBe(espera);
    expect(aviso?.classList.contains('sr-only')).toBe(false);
  });

  it('não descreve o botão quando não está pendente', () => {
    const host: HTMLElement = criar().nativeElement;
    expect(host.querySelector('button')?.hasAttribute('aria-describedby')).toBe(false);
  });

  it('associa somente o campo pendente ao próprio aviso', () => {
    const host: HTMLElement = criar({ estado: 'pendente' }).nativeElement;
    const botoes = host.querySelectorAll('button');
    const avisos = host.querySelectorAll('.resposta__aviso');
    expect(botoes[0].getAttribute('aria-describedby')).toBe(avisos[0].id);
    expect(botoes[1].hasAttribute('aria-describedby')).toBe(false);
    expect(avisos[0].id).not.toBe(avisos[1].id);
  });

  it('usa identificadores diferentes em duas instâncias', () => {
    const primeiro: HTMLElement = criar({ estado: 'pendente' }).nativeElement;
    const segundo: HTMLElement = criar({ estado: 'pendente' }).nativeElement;
    const ids = [
      ...primeiro.querySelectorAll('.resposta__aviso'),
      ...segundo.querySelectorAll('.resposta__aviso'),
    ].map((aviso) => aviso.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('anuncia o campo revelado sem mostrar a frase de espera', () => {
    const fixture = criar({ estado: 'pendente' });
    fixture.componentRef.setInput(
      'revelacoes',
      new Map([[chaveDoCampo('CPF', null), { estado: 'revelado', valor: 'valor' }]]),
    );
    fixture.detectChanges();
    const aviso = (fixture.nativeElement as HTMLElement).querySelector('.resposta__aviso');
    expect(aviso?.textContent?.trim()).toBe('CPF revelado');
    expect(aviso?.classList.contains('sr-only')).toBe(true);
    expect(aviso?.textContent).not.toContain(espera);
  });
});
