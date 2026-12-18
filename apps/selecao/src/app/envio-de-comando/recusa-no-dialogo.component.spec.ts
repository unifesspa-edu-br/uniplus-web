import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TEXTO_PADRAO_DA_RESPOSTA_INCERTA } from './causas-da-recusa';
import { RecusaNoDialogoComponent } from './recusa-no-dialogo.component';

describe('RecusaNoDialogoComponent', () => {
  it('usa o texto padrão ou o texto informado para resultado incerto e oculta o aviso sem recusa', () => {
    const fixture = TestBed.createComponent(RecusaNoDialogoComponent);
    fixture.componentRef.setInput('recusa', { campos: {}, gerais: [], incerta: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(TEXTO_PADRAO_DA_RESPOSTA_INCERTA);

    fixture.componentRef.setInput('textoIncerto', 'Texto específico');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Texto específico');
    expect(fixture.nativeElement.textContent).not.toContain(TEXTO_PADRAO_DA_RESPOSTA_INCERTA);

    fixture.componentRef.setInput('recusa', { campos: {}, gerais: [], incerta: false });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent.trim()).toBe('');
  });
});
