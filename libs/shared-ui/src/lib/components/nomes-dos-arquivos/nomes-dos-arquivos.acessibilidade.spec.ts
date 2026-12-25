import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { beforeEach, describe, expect, it } from 'vitest';

import { NomesDosArquivosComponent, type NomeDeArquivo } from './nomes-dos-arquivos';

const PLANILHA: NomeDeArquivo = {
  id: 'a1',
  nomeArquivo: 'planilha.docx',
  nome: 'planilha',
  nomeBaixado: 'planilha.docx',
  erro: null,
  recusas: [],
};

describe('NomesDosArquivosComponent: acessibilidade', () => {
  let fixture: ComponentFixture<NomesDosArquivosComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(NomesDosArquivosComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.componentRef.setInput('prefixoDosIds', 'ato-anexo');
    fixture.componentRef.setInput('nomeDaLista', 'Nomes dos anexos');
    fixture.componentRef.setInput('rotuloDoNome', 'Nome do anexo');
  });

  it.each([
    ['o nome aceito', PLANILHA],
    [
      'o nome com erro e recusa',
      {
        ...PLANILHA,
        erro: 'Informe o nome do anexo.',
        recusas: [{ codigo: 'x', mensagem: 'O servidor recusou este arquivo.', pagina: null }],
      },
    ],
  ])('não tem violações com %s', async (_caso, arquivo) => {
    fixture.componentRef.setInput('arquivos', [arquivo]);
    fixture.detectChanges();

    const resultado = await axe.run(fixture.nativeElement, {
      rules: { region: { enabled: false } },
    });

    expect(resultado.violations).toEqual([]);
  });
});
