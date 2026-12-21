import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { describe, expect, it, vi } from 'vitest';
import { EscritaDoPerfil } from './escrita-do-perfil';
import { RemocaoDePermissoes } from './remocao-de-permissoes';
import { RemocaoDialogComponent } from './remocao-dialog.component';

function servico() {
  return {
    aberto: signal(true),
    erro: signal(null),
    erroDasPermissoes: signal(null),
    conferencias: signal(0),
    selecionadas: signal(new Set<string>()),
    form: new FormGroup({ motivo: new FormControl(''), categoria: new FormControl('') }),
    confirmar: vi.fn(),
    alternar: vi.fn(),
  };
}

function configurar(
  remocao: ReturnType<typeof servico>,
  removendo: ReturnType<typeof signal<boolean>>,
) {
  TestBed.configureTestingModule({
    providers: [
      { provide: RemocaoDePermissoes, useValue: remocao },
      { provide: EscritaDoPerfil, useValue: { removendo } },
    ],
  });
}

const perfil = { id: 'p1', composicaoEmVigor: null, versaoPendente: null };

function montar(enviando = false) {
  const remocao = servico();
  const removendo = signal(enviando);
  configurar(remocao, removendo);
  const fixture = TestBed.createComponent(RemocaoDialogComponent);
  fixture.componentRef.setInput('perfil', perfil);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const fechar = host.querySelector('[aria-label=Fechar]') as HTMLButtonElement;
  const cancelar = host.querySelector('.uni-dialog__footer .btn--tertiary') as HTMLButtonElement;
  const confirmar = host.querySelector('.uni-dialog__footer .btn--danger') as HTMLButtonElement;
  return { fixture, host, fechar, cancelar, confirmar, remocao, removendo };
}

describe('RemocaoDialogComponent — operação em curso', () => {
  it('associa os botões à descrição da operação', () => {
    const { host, fechar, cancelar, confirmar } = montar(true);
    esperarOperacaoEmCurso(host, 'Aguarde a remoção das permissões terminar.');
    expect(cancelar.hasAttribute('disabled')).toBe(false);
    expect(cancelar.getAttribute('aria-disabled')).toBe('true');
    expect(confirmar.getAttribute('aria-disabled')).toBe('true');
    expect(confirmar.getAttribute('aria-busy')).toBe('true');
    expect(cancelar.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
    expect(confirmar.getAttribute('aria-describedby')).toBe(
      fechar.getAttribute('aria-describedby'),
    );
  });

  it('impede o cancelamento e a repetição durante o envio', () => {
    const { fixture, host, cancelar, confirmar, remocao, removendo } = montar();
    confirmar.click();
    removendo.set(true);
    fixture.detectChanges();
    cancelar.click();
    confirmar.click();
    host.querySelector('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(remocao.aberto()).toBe(true);
    expect(remocao.confirmar).toHaveBeenCalledOnce();
  });

  it('permite cancelar fora do envio sem atributos de operação', () => {
    const { fechar, cancelar, confirmar, remocao } = montar();
    for (const botao of [fechar, cancelar, confirmar]) {
      expect(botao.hasAttribute('aria-disabled')).toBe(false);
      expect(botao.hasAttribute('aria-busy')).toBe(false);
      expect(botao.hasAttribute('aria-describedby')).toBe(false);
    }
    cancelar.click();
    expect(remocao.aberto()).toBe(false);
  });
});
