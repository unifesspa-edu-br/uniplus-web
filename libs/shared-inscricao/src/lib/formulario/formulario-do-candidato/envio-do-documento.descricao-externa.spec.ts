import { TestBed } from '@angular/core/testing';
import { CenarioDoEnvio } from './envio-do-documento.testing';

it('associa a descrição externa e mantém a mensagem de recusa no campo', () => {
  TestBed.configureTestingModule({});
  const cenario = new CenarioDoEnvio();
  const tela = cenario.montar({ descritoPor: 'parecer', erroDoServidor: 'Documento recusado.' });
  const campo = tela.querySelector<HTMLInputElement>('input[type="file"]');
  if (!campo) throw new Error('O campo de envio não apareceu.');
  const ids = campo.getAttribute('aria-describedby')?.split(' ') ?? [];
  const recusa = tela.querySelector<HTMLElement>('[role="alert"]');
  expect(ids).toContain('parecer');
  expect(recusa?.textContent).toContain('Documento recusado.');
  expect(ids).toContain(recusa?.id);
});
