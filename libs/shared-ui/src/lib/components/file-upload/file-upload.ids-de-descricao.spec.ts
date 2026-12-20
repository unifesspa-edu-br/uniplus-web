import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FileUploadComponent } from './file-upload';
import { item } from './file-upload.modo-controlado.setup';

describe('descrição do envio de arquivo', () => {
  it('inclui o erro do arquivo após a ajuda e as mensagens', () => {
    const fixture = TestBed.createComponent(FileUploadComponent);
    fixture.componentRef.setInput('descritoPor', 'ajuda');
    fixture.componentRef.setInput('itens', [item({ id: 'a1', fase: 'erro', mensagem: 'Falhou.' })]);
    fixture.componentInstance.errors.set(['Primeira', 'Segunda']);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('input[type="file"]');
    expect(campo).not.toBeNull();
    const id = fixture.componentInstance.errorId;
    expect(campo?.getAttribute('aria-describedby')).toBe(`ajuda ${id} ${id}-1 ${id}-arquivo-a1`);
  });
  it('retira o id vazio e apresenta as mensagens na ordem', () => {
    const fixture = TestBed.createComponent(FileUploadComponent);
    fixture.componentRef.setInput('descritoPor', '');
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('input[type="file"]');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBeNull();
    fixture.componentInstance.errors.set(['Primeira', 'Segunda']);
    fixture.detectChanges();
    const id = fixture.componentInstance.errorId;
    expect(campo?.getAttribute('aria-describedby')).toBe(`${id} ${id}-1`);
    fixture.componentRef.setInput('descritoPor', 'ajuda');
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(`ajuda ${id} ${id}-1`);
  });
});
