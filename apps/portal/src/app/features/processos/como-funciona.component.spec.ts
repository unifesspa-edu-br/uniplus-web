import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { ComoFuncionaComponent } from './como-funciona.component';

const textoDe = (elemento: Element | null): string =>
  (elemento?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('ComoFuncionaComponent', () => {
  let host: HTMLElement;

  beforeEach(() => {
    const fixture = TestBed.createComponent(ComoFuncionaComponent);
    fixture.detectChanges();
    host = fixture.nativeElement;
  });

  it('orienta no passo 1 a entrar com a conta gov.br', () => {
    const passo = host.querySelector('.portal-steps__item');

    expect(textoDe(passo?.querySelector('h3') ?? null)).toBe('Entre com o gov.br');
    expect(textoDe(passo?.querySelector('p') ?? null)).toBe(
      'Acesse o Portal do Candidato com sua conta gov.br. Se ainda não tiver uma, ' +
        'veja como criar sua conta gov.br (abre em nova aba) antes de entrar.',
    );
  });

  it('leva às instruções de criação da conta gov.br em nova aba', () => {
    const links = host.querySelectorAll('a');

    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe(
      'https://www.gov.br/pt-br/servicos/criar-sua-conta-gov.br',
    );
    expect(links[0].getAttribute('target')).toBe('_blank');
    expect(links[0].getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('mantém os demais passos', () => {
    const titulos = Array.from(host.querySelectorAll('h3'), textoDe);

    expect(titulos.slice(1)).toEqual([
      'Escolha um edital',
      'Preencha sua inscrição',
      'Acompanhe o resultado',
    ]);
  });
});
