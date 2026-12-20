import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { DadoRevelavelComponent } from './dado-revelavel';

describe('descrição do dado revelável', () => {
  it('descreve o dado mascarado pela leitura e pela ajuda', () => {
    const fixture = TestBed.createComponent(DadoRevelavelComponent);
    fixture.componentRef.setInput('rotulo', 'Identificação');
    fixture.componentRef.setInput('dado', { revelado: 'valor', mascarado: [], visivel: '' });
    fixture.componentRef.setInput('aparencia', 'campo');
    fixture.componentRef.setInput('id', 'valor');
    fixture.componentRef.setInput('descritoPor', 'ajuda');
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('input');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe('valor-leitura ajuda');
  });

  it('descreve o dado revelado somente pela ajuda', () => {
    const fixture = TestBed.createComponent(DadoRevelavelComponent);
    fixture.componentRef.setInput('rotulo', 'Identificação');
    fixture.componentRef.setInput('dado', { revelado: 'valor', mascarado: [], visivel: '' });
    fixture.componentRef.setInput('aparencia', 'campo');
    fixture.componentRef.setInput('id', 'valor');
    fixture.componentRef.setInput('descritoPor', 'ajuda');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const botao = host.querySelector('button');
    expect(botao).not.toBeNull();
    botao?.click();
    fixture.detectChanges();
    const campo = host.querySelector('input');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe('ajuda');
  });
  it('retira o id vazio e remove a descrição quando o valor é revelado', () => {
    const fixture = TestBed.createComponent(DadoRevelavelComponent);
    fixture.componentRef.setInput('rotulo', 'Identificação');
    fixture.componentRef.setInput('dado', { revelado: 'valor', mascarado: [], visivel: '' });
    fixture.componentRef.setInput('aparencia', 'campo');
    fixture.componentRef.setInput('id', 'valor');
    fixture.componentRef.setInput('descritoPor', '');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const campo = host.querySelector('input');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe('valor-leitura');
    const botao = host.querySelector('button');
    expect(botao).not.toBeNull();
    botao?.click();
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBeNull();
  });
});
