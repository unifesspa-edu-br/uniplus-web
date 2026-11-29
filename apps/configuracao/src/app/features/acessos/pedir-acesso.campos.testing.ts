import { HttpHeaders } from '@angular/common/http';
import { expect } from 'vitest';
import { apiFailure, type ProblemValidationError } from '@uniplus/shared-core/http';

/** Apoio dos specs dos campos do pedido de acesso: a recusa 422 por campo e a conferência da tela. */

export function recusaComCausas(status: number, errors: readonly ProblemValidationError[]) {
  return apiFailure(
    { type: 'x', title: 'Dados inválidos', status, code: 'validacao', traceId: '', errors },
    status,
    new HttpHeaders(),
  );
}

const ID_DA_MENSAGEM = {
  perfilId: 'cfg-pedir-perfilId-erro',
  unidadeId: 'cfg-pedir-unidadeId-erro',
  justificativa: 'cfg-pedir-justificativa-erro',
  beneficiarioEmail: 'cfg-pedir-beneficiarioEmail-erro',
} as const;

export const SELETOR_DO_CONTROLE = {
  perfilId: 'select[formcontrolname="perfilId"]',
  unidadeId: 'select[formcontrolname="unidadeId"]',
  justificativa: 'textarea',
  beneficiarioEmail: 'input[formcontrolname="beneficiarioEmail"]',
} as const;

type Campo = keyof typeof ID_DA_MENSAGEM;

/** Confere que a mensagem da recusa está no elemento que o controle do campo aponta, como alerta. */
export function conferirRecusaDoCampo(host: HTMLElement, campo: Campo, mensagem: string): void {
  const controle = host.querySelector(SELETOR_DO_CONTROLE[campo]) as HTMLElement;
  const descrito = host.querySelector(`#${controle.getAttribute('aria-describedby')}`);
  expect(controle.getAttribute('aria-invalid')).toBe('true');
  expect(descrito?.id).toBe(ID_DA_MENSAGEM[campo]);
  expect(descrito?.getAttribute('role')).toBe('alert');
  expect(descrito?.textContent).toContain(mensagem);
}
