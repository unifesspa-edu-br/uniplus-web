import { TestBed } from '@angular/core/testing';
import { ConsequenciaDoDescumprimentoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { ConsequenciaENormasComponent } from './consequencia-e-normas.component';

describe('ConsequenciaENormasComponent', () => {
  it('associa a orientação com o rótulo da opção e a remove quando ela não existe', () => {
    const fixture = TestBed.createComponent(ConsequenciaENormasComponent);
    fixture.componentRef.setInput('idDaConsequencia', 'consequencia');
    fixture.componentRef.setInput('idDasNormas', 'normas');
    fixture.componentRef.setInput('consequencia', '');
    fixture.componentRef.setInput('bases', []);
    fixture.componentRef.setInput('ajudaDocumento', true);
    fixture.componentRef.setInput('opcoes', [
      { valor: '', rotulo: 'Selecione' },
      {
        valor: ConsequenciaDoDescumprimentoCodigo.SEM_EFEITO_NO_RESULTADO,
        rotulo: 'Rótulo recebido da API',
      },
    ]);
    fixture.detectChanges();

    const tela = fixture.nativeElement as HTMLElement;
    const campo = tela.querySelector('select');
    expect(tela.querySelector('#consequencia-orientacao')?.textContent).toContain(
      'Para documento opcional, escolha «Rótulo recebido da API».',
    );
    expect(campo?.getAttribute('aria-describedby')?.split(' ')).toContain(
      'consequencia-orientacao',
    );

    fixture.componentRef.setInput('opcoes', [{ valor: '', rotulo: 'Selecione' }]);
    fixture.detectChanges();
    expect(tela.querySelector('#consequencia-orientacao')).toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBeNull();
  });
});
