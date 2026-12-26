import { TestBed } from '@angular/core/testing';
import { DocumentosDoComprovanteComponent } from './documentos-do-comprovante.component';

describe('DocumentosDoComprovanteComponent', () => {
  it('apresenta os dados e o código dos arquivos', () => {
    const fixture = TestBed.createComponent(DocumentosDoComprovanteComponent);
    fixture.componentRef.setInput('documentos', [
      {
        nome: 'Documento',
        integrante: null,
        obrigatoriedade: 'Obrigatório',
        situacao: 'Enviado',
        consequenciaDoDescumprimento: null,
        arquivos: [
          { formato: 'PDF', tamanho: '1 kB', codigo: 'codigo-completo', codigoAbreviado: 'codigo' },
        ],
      },
    ]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Documento');
    expect(tela.textContent).toContain('Enviado');
    expect(tela.querySelector('.u-print-only')?.textContent).toContain('codigo-completo');
  });
  it('não apresenta seção sem documentos', () => {
    const fixture = TestBed.createComponent(DocumentosDoComprovanteComponent);
    fixture.componentRef.setInput('documentos', []);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('h2')).toBeNull();
  });
});
