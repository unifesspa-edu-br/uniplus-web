import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ModeloDocumentoArquivosComponent } from './modelo-documento-arquivos.component';
import { ARQUIVO, DOCX, MODELO_ATIVO, botao } from './modelos-documento.testing';

describe('ModeloDocumentoArquivosComponent', () => {
  it('não oferece retirar o único arquivo de modelo ativo e explica as alternativas', () => {
    const fixture = TestBed.createComponent(ModeloDocumentoArquivosComponent);
    fixture.componentRef.setInput('modelo', MODELO_ATIVO);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.textContent).toContain('PDF');
    expect(raiz.textContent).toContain('acrescente antes um arquivo');
    expect(raiz.textContent).toContain('Cadastre um modelo novo');
    expect([...raiz.querySelectorAll('button')].map((botao) => botao.textContent?.trim())).toEqual([
      'Abrir',
    ]);
  });

  it('emite a retirada quando há mais de um arquivo no modelo ativo', () => {
    const fixture = TestBed.createComponent(ModeloDocumentoArquivosComponent);
    fixture.componentRef.setInput('modelo', {
      ...MODELO_ATIVO,
      arquivos: [ARQUIVO, DOCX],
    });
    const retirados: string[] = [];
    fixture.componentInstance.retirar.subscribe((arquivo) => retirados.push(arquivo.id));
    fixture.detectChanges();
    botao(fixture, 'Retirar').click();
    expect(retirados).toEqual([ARQUIVO.id]);
  });
});
