import { TestBed } from '@angular/core/testing';
import { TextoFormatadoComponent } from './texto-formatado';

describe('segurança da exibição', () => {
  it('mostra marcação recusada como texto e não cria elementos ou links perigosos', () => {
    const fixture = TestBed.createComponent(TextoFormatadoComponent);
    fixture.componentRef.setInput(
      'texto',
      '<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1)) [y](JaVaScRiPt:alert(1)) [z](data:text/html,teste) ![imagem](https://example.org/a.png)',
    );
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector('script, img, a')).toBeNull();
    expect(tela.textContent).toContain('<script>alert(1)</script>');
    expect(tela.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(tela.textContent).toContain('imagem');
    expect(tela.textContent).toContain('javascript:');
  });
});
