import { TestBed } from '@angular/core/testing';
import { CodigoDoComprovanteComponent } from './codigo-do-comprovante.component';

describe('CodigoDoComprovanteComponent', () => {
  it('apresenta o código informado', () => {
    const fixture = TestBed.createComponent(CodigoDoComprovanteComponent);
    fixture.componentRef.setInput('codigo', 'codigo-de-verificacao');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('codigo-de-verificacao');
  });
});
