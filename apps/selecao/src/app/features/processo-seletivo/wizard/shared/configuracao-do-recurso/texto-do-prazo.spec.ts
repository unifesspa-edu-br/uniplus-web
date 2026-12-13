import { expect, it } from 'vitest';
import { campoDoValor, montarPrazo } from './prazo-do-recurso.testing';

it('explica o formato aceito para o prazo', () => {
  const tela = montarPrazo({ avisarValorNaoAceito: true });
  const campo = campoDoValor(tela);
  campo.value = 'inválido';
  campo.dispatchEvent(new Event('input'));
  tela.detectChanges();
  expect((tela.nativeElement as HTMLElement).textContent).toContain(
    'Informe um número com até quatro casas decimais.',
  );
});
