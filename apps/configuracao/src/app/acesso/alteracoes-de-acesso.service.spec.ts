import { TestBed } from '@angular/core/testing';
import { AlteracoesDeAcesso } from './alteracoes-de-acesso.service';

describe('AlteracoesDeAcesso', () => {
  it('começa sem alterações e conta cada uma que é registrada', () => {
    const alteracoes = TestBed.inject(AlteracoesDeAcesso);
    expect(alteracoes.alteracoesConfirmadas()).toBe(0);

    alteracoes.registrar();
    alteracoes.registrar();

    expect(alteracoes.alteracoesConfirmadas()).toBe(2);
  });
});
