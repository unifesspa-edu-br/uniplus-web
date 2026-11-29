import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, Validators } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import type { ConcessaoDto } from '@uniplus/shared-data/autorizacao';
import {
  RevogarConcessaoDialogComponent,
  type ConfirmacaoDaRevogacao,
} from './revogar-concessao-dialog.component';
import { marcarRecusaDoServidor } from '../../shared/formulario';
import { TIPO_DE_ESCOPO, TIPO_DE_ORIGEM } from './testes';

const concessao: ConcessaoDto = {
  id: 'c1',
  beneficiario: {
    emissor: 'unifesspa',
    contaId: '0123456789abcdef',
    nome: 'Betina Marina das Neves',
  },
  perfil: { id: 'p1', nome: 'Operador de inscrições' },
  versao: 1,
  escopo: { tipo: TIPO_DE_ESCOPO.UNIDADE, unidadeId: 'unidade-1' },
  origem: { tipo: TIPO_DE_ORIGEM.PEDIDO, id: 'pedido-1' },
  concedidaEm: '2026-10-28T12:00:00Z',
  validaAte: null,
  revogadaEm: null,
  revogadaPor: null,
  revogadaPelaRevisaoId: null,
  motivoRevogacao: null,
  ativa: true,
  emailDoBeneficiario: 'maria.exemplo@exemplo.invalid',
};

@Component({
  standalone: true,
  imports: [RevogarConcessaoDialogComponent],
  template: `<cfg-revogar-concessao-dialog
    [(visible)]="aberto"
    [concessao]="concessao()"
    escopoDaConcessao="CEPS"
    [email]="email"
    [motivo]="motivo"
    [tentou]="tentou()"
    (confirmado)="confirmar()"
  />`,
})
class HospedeComponent {
  readonly aberto = signal(false);
  readonly concessao = signal<ConcessaoDto>(concessao);
  readonly enviados: ConfirmacaoDaRevogacao[] = [];
  readonly email = new FormControl('', { nonNullable: true });
  readonly motivo = new FormControl('', { nonNullable: true, validators: [Validators.required] });
  readonly tentou = signal(false);

  confirmar(): void {
    this.tentou.set(true);
    const motivo = this.motivo.value.trim();
    if (!motivo) {
      this.motivo.setErrors({ required: true });
      return;
    }
    this.enviados.push({ motivo, confirmacaoEmail: this.email.value.trim() });
  }
}

describe('RevogarConcessaoDialogComponent', () => {
  function montar() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(HospedeComponent);
    fixture.detectChanges();
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const digitar = (seletor: string, valor: string) => {
      const campo = host.querySelector(seletor) as HTMLInputElement;
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const botao = () => host.querySelector('.btn--danger') as HTMLButtonElement;
    return { fixture, host, digitar, botao };
  }

  it('mostra a concessão e mantém o botão inativo até o e-mail ser preenchido', () => {
    const { host, digitar, botao } = montar();
    expect(host.querySelector('input[type="email"]')?.getAttribute('aria-required')).toBe('true');
    expect(host.querySelector('textarea')?.getAttribute('aria-required')).toBe('true');

    expect(host.textContent).toContain('Betina Marina das Neves');
    expect(host.querySelector('dl')?.textContent).toContain('maria.exemplo@exemplo.invalid');
    expect(host.textContent).toContain('Operador de inscrições');
    expect(host.textContent).toContain('CEPS');
    expect(host.textContent).toContain('Sem prazo');
    expect(botao().disabled).toBe(true);

    digitar('input[type="email"]', '  betina@uniplus-test.local ');

    expect(botao().disabled).toBe(false);
  });

  it('sem e-mail mostra o nome sem rótulo vazio nos dados da concessão', () => {
    const { fixture, host } = montar();
    fixture.componentInstance.concessao.set({ ...concessao, emailDoBeneficiario: undefined });
    fixture.detectChanges();
    expect(host.querySelector('dl')?.textContent).toContain('Betina Marina das Neves');
    expect(host.querySelector('dl')?.textContent).not.toContain('E-mail do beneficiário');
  });

  it('emite o e-mail e o motivo sem espaços nas pontas', () => {
    const { fixture, digitar, botao } = montar();

    digitar('input[type="email"]', ' maria.exemplo@exemplo.invalid ');
    digitar('textarea', ' Saiu da função. ');
    botao().click();

    expect(fixture.componentInstance.enviados).toEqual([
      { motivo: 'Saiu da função.', confirmacaoEmail: 'maria.exemplo@exemplo.invalid' },
    ]);
  });

  it('exige o motivo mesmo com o e-mail preenchido', () => {
    const { fixture, host, digitar, botao } = montar();

    digitar('input[type="email"]', 'betina@uniplus-test.local');
    botao().click();
    fixture.detectChanges();

    expect(fixture.componentInstance.enviados).toEqual([]);
    expect(host.textContent).toContain('Informe o motivo');
  });

  it('mostra no campo de e-mail a recusa do servidor por divergência', () => {
    const { fixture, host } = montar();
    const { email, tentou } = fixture.componentInstance;

    marcarRecusaDoServidor(email, 'x', 'O e-mail informado não é o do beneficiário.');
    email.markAsTouched();
    tentou.set(true);
    fixture.detectChanges();

    expect(host.querySelector('.field__error')?.textContent).toContain('não é o do beneficiário');
    expect(host.querySelector('input[type="email"]')?.getAttribute('aria-invalid')).toBe('true');
  });
});
