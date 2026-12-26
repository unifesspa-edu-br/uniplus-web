import { TestBed } from '@angular/core/testing';
import { TermosDoComprovanteComponent } from './termos-do-comprovante.component';

describe('TermosDoComprovanteComponent', () => {
  it('apresenta os termos e a data de aceite', () => {
    const fixture = TestBed.createComponent(TermosDoComprovanteComponent);
    fixture.componentRef.setInput('termos', [
      { formularioCodigo: 'F', codigo: 'T', nome: 'Termo de aceite' },
    ]);
    fixture.componentRef.setInput('aceitosEm', '01/01/2026');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Termo de aceite');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('01/01/2026');
  });
  it('não apresenta seção sem termos', () => {
    const fixture = TestBed.createComponent(TermosDoComprovanteComponent);
    fixture.componentRef.setInput('termos', []);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('h2')).toBeNull();
  });
});
