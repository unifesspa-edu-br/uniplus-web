import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { CatalogoDosFormatosPermitidos } from '../../cronograma/catalogos/catalogo-dos-formatos-permitidos.service';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';
import { ArquivoAceitoComponent } from './arquivo-aceito.component';
import { RecusasDasExigencias } from './recusas-das-exigencias.service';

it('mostra juntas as recusas independentes dos limites geral e por formato', () => {
  const estado = signal({
    formatosPermitidos: {
      tipo: 'lista',
      itens: [{ formato: 'PDF', tamanhoMaximoBytes: 26 * 1048576 }],
    },
    tamanhoMaximoBytes: 25 * 1048576,
    tamanhoHerdado: false,
  });
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ExigenciasDaFaseStore,
        useValue: { exigenciaDoDocumento: estado, formatosForaDoContrato: () => [] },
      },
      {
        provide: CatalogoDosFormatosPermitidos,
        useValue: {
          carregar: vi.fn(),
          repetir: vi.fn(),
          erro: signal(null),
          situacao: signal('pronto'),
          formatos: signal([{ codigo: 'PDF', rotulo: 'PDF' }]),
        },
      },
    ],
  });
  const tela = TestBed.createComponent(ArquivoAceitoComponent);
  tela.componentRef.setInput('idBase', 'arquivo');
  tela.componentRef.setInput('documentoId', 'documento');
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  expect(elemento.querySelector('#arquivo-tamanho-erro')?.textContent).toContain(
    'O tamanho máximo informado (25 MB) passa do limite de 20 MB que o sistema aceita.',
  );
  expect(elemento.querySelector('#arquivo-PDF-erro')?.textContent).toContain(
    'O tamanho máximo informado (26 MB) passa do limite de 20 MB que o sistema aceita.',
  );
  expect(elemento.querySelector('#arquivo-PDF-erro')?.textContent).toContain(
    'não ultrapasse o tamanho máximo da exigência',
  );
});

it('exibe a recusa da API no limite herdado e no formato correspondente', () => {
  const estado = signal({
    formatosPermitidos: {
      tipo: 'lista',
      itens: [{ formato: 'PDF', tamanhoMaximoBytes: 25 * 1048576 }],
    },
    tamanhoMaximoBytes: 25 * 1048576,
    tamanhoHerdado: true,
  });
  TestBed.configureTestingModule({
    providers: [
      RecusasDasExigencias,
      {
        provide: ExigenciasDaFaseStore,
        useValue: { exigenciaDoDocumento: estado, formatosForaDoContrato: () => [] },
      },
      {
        provide: CatalogoDosFormatosPermitidos,
        useValue: {
          carregar: vi.fn(),
          repetir: vi.fn(),
          erro: signal(null),
          situacao: signal('pronto'),
          formatos: signal([{ codigo: 'PDF', rotulo: 'PDF' }]),
        },
      },
    ],
  });
  const mensagem =
    'O tamanho máximo informado (25 MB) passa do limite de 20 MB que o sistema aceita.';
  TestBed.inject(RecusasDasExigencias).registrar([
    {
      identificadorDaRegra: 'documento',
      codigo: 'LIMITE',
      campo: 'documento.requisitos.tamanhoMaximoBytes',
      mensagem,
    },
    {
      identificadorDaRegra: 'documento',
      codigo: 'LIMITE_FORMATO',
      campo: 'documento.requisitos.formatosPermitidos[0].tamanhoMaximoBytesMax',
      mensagem,
    },
  ]);
  const tela = TestBed.createComponent(ArquivoAceitoComponent);
  tela.componentRef.setInput('idBase', 'arquivo');
  tela.componentRef.setInput('documentoId', 'documento');
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  expect(elemento.querySelector('#arquivo-tamanho-recusas')?.textContent).toContain(mensagem);
  expect(elemento.querySelector('#arquivo-PDF-recusas')?.textContent).toContain(mensagem);
});
