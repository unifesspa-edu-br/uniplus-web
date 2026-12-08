import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { CatalogoDosFormatosPermitidos } from '../../cronograma/catalogos/catalogo-dos-formatos-permitidos.service';
import type { FormatosAceitos } from '../../../processo-seletivo.models';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';
import { RecusasDasExigencias } from './recusas-das-exigencias.service';
import { ArquivoAceitoComponent } from './arquivo-aceito.component';
function catalogoDisponivel() {
  return {
    carregar: vi.fn(),
    repetir: vi.fn(),
    erro: signal(null),
    situacao: signal('pronto'),
    formatos: signal([
      { codigo: 'PDF', rotulo: 'PDF' },
      { codigo: 'PNG', rotulo: 'PNG' },
    ]),
  };
}

function montar(formatosForaDoContrato: readonly string[] = []) {
  const catalogo = catalogoDisponivel();
  const estado = signal<{
    formatosPermitidos: FormatosAceitos;
    tamanhoMaximoBytes: number | null;
    formatosHerdados?: boolean;
    tamanhoHerdado?: boolean;
  }>({
    formatosPermitidos: { tipo: 'qualquer' },
    tamanhoMaximoBytes: 5 * 1024 * 1024,
  });
  const escrever = vi.fn((_id: string, mudanca: Partial<ReturnType<typeof estado>>) => {
    estado.update((atual) => ({ ...atual, ...mudanca }));
  });
  TestBed.configureTestingModule({
    providers: [
      RecusasDasExigencias,
      {
        provide: ExigenciasDaFaseStore,
        useValue: {
          exigenciaDoDocumento: estado,
          escreverExigencia: escrever,
          formatosForaDoContrato: () => formatosForaDoContrato,
        },
      },
      { provide: CatalogoDosFormatosPermitidos, useValue: catalogo },
    ],
  });
  const tela = TestBed.createComponent(ArquivoAceitoComponent);
  tela.componentRef.setInput('idBase', 'arquivo');
  tela.componentRef.setInput('documentoId', 'documento');
  tela.detectChanges();
  return { tela, estado, escrever, recusas: TestBed.inject(RecusasDasExigencias) };
}

const FORMATOS_COM_TAMANHO = {
  tipo: 'lista',
  itens: [
    { formato: 'PDF', tamanhoMaximoBytes: 100 },
    { formato: 'PNG', tamanhoMaximoBytes: 100 },
  ],
};
const RECUSA_DO_TAMANHO = [
  {
    identificadorDaRegra: 'documento',
    codigo: 'TAMANHO',
    campo: 'documento.requisitos.formatosPermitidos[0].tamanhoMaximoBytesMax',
    mensagem: 'Corrija o PDF.',
  },
];

function montarComRecusaDoFormato() {
  const resultado = montar();
  resultado.estado.update((atual) => ({
    ...atual,
    formatosPermitidos: FORMATOS_COM_TAMANHO as FormatosAceitos,
  }));
  resultado.recusas.registrar(RECUSA_DO_TAMANHO);
  resultado.tela.detectChanges();
  return resultado;
}

const FORMATO_PDF = { tipo: 'lista', itens: [{ formato: 'PDF', tamanhoMaximoBytes: null }] };

const RECUSA_DOS_FORMATOS = [
  {
    identificadorDaRegra: 'documento',
    codigo: 'FORMATO_INVALIDO',
    campo: 'documento.requisitos.formatosPermitidos',
    mensagem: 'Formato inválido.',
  },
];

const FORMATOS_ARREDONDADOS = {
  tipo: 'lista',
  itens: [
    { formato: 'PDF', tamanhoMaximoBytes: 104858 },
    { formato: 'PNG', tamanhoMaximoBytes: 100 },
  ],
};

describe('ArquivoAceitoComponent', () => {
  it('associa a recusa do servidor aos formatos', () => {
    const { tela, recusas } = montar();
    recusas.registrar(RECUSA_DOS_FORMATOS);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.querySelector('fieldset')?.getAttribute('aria-describedby')).toContain(
      'arquivo-formatos-recusas',
    );
    expect(elemento.querySelector('#arquivo-formatos-recusas')?.textContent).toContain(
      'Formato inválido.',
    );
    tela.componentInstance.escolherLista();
    tela.detectChanges();
    expect(elemento.querySelector('#arquivo-formatos-recusas')?.textContent).not.toContain(
      'Formato inválido.',
    );
  });

  it('mostra limite grande herdado sem marcá-lo como inválido', () => {
    const { tela, estado } = montar();
    estado.update((atual) => ({ ...atual, tamanhoMaximoBytes: 2147483648, tamanhoHerdado: true }));
    tela.detectChanges();
    const campo = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '#arquivo-tamanho',
    );
    expect(campo?.value).toBe('2048');
    expect(campo?.getAttribute('aria-invalid')).toBeNull();
  });

  it('converte fração de megabyte em bytes inteiros', () => {
    const { tela, escrever } = montar();
    const campo = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '#arquivo-tamanho',
    ) as HTMLInputElement;
    campo.value = '0.1';
    campo.dispatchEvent(new Event('input'));
    expect(escrever).toHaveBeenCalledWith('documento', {
      tamanhoMaximoBytes: 104858,
      tamanhoHerdado: false,
    });
  });

  it('confirma os formatos já marcados quando o catálogo tem formato incompatível', () => {
    const { tela, estado, escrever } = montar(['docx']);
    const formatosPermitidos: FormatosAceitos = {
      tipo: 'lista',
      itens: [{ formato: 'PDF', tamanhoMaximoBytes: null }],
    };
    estado.update((atual) => ({ ...atual, formatosPermitidos, formatosHerdados: true }));
    tela.detectChanges();

    const elemento: HTMLElement = tela.nativeElement;
    expect(elemento.textContent).toContain('O envio da Seleção não aceita docx');
    elemento.querySelector<HTMLButtonElement>('button')?.click();
    expect(escrever).toHaveBeenCalledWith('documento', {
      formatosPermitidos,
      formatosHerdados: false,
    });
  });

  it('confirma apenas o PDF marcado quando o tipo também aceita Word', () => {
    const { tela, estado } = montar(['DOCX']);
    estado.update((atual) => ({
      ...atual,
      formatosHerdados: true,
      formatosPermitidos: {
        tipo: 'lista',
        itens: [
          { formato: 'PDF', tamanhoMaximoBytes: 100 },
          { formato: 'DOCX', tamanhoMaximoBytes: null },
        ],
      },
    }));
    tela.detectChanges();
    const elemento: HTMLElement = tela.nativeElement;
    expect(elemento.querySelector<HTMLInputElement>('input[type=checkbox]')?.checked).toBe(true);
    elemento.querySelector<HTMLButtonElement>('button')?.click();
    expect(estado().formatosPermitidos).toEqual({
      tipo: 'lista',
      itens: [{ formato: 'PDF', tamanhoMaximoBytes: 100 }],
    });
    expect(estado().formatosHerdados).toBe(false);
  });

  it('impede confirmação sem caixa marcada quando o tipo aceita apenas Word', () => {
    const { tela, estado, escrever } = montar(['DOCX']);
    estado.update((atual) => ({
      ...atual,
      formatosHerdados: true,
      formatosPermitidos: {
        tipo: 'lista',
        itens: [{ formato: 'DOCX', tamanhoMaximoBytes: null }],
      },
    }));
    tela.detectChanges();
    const elemento: HTMLElement = tela.nativeElement;
    expect(
      [...elemento.querySelectorAll<HTMLInputElement>('input[type=checkbox]')].every(
        (caixa) => !caixa.checked,
      ),
    ).toBe(true);
    elemento.querySelector<HTMLButtonElement>('button')?.click();
    tela.detectChanges();
    expect(escrever).not.toHaveBeenCalled();
    expect(estado().formatosHerdados).toBe(true);
    const erro = elemento.querySelector('#arquivo-formatos-erro');
    expect(erro?.textContent).toContain('Selecione ao menos um formato');
    expect(elemento.querySelector('fieldset')?.getAttribute('aria-describedby')).toContain(
      erro?.id,
    );
  });

  it('converte fração de megabyte para o formato escolhido', () => {
    const { tela, estado } = montarComRecusaDoFormato();
    const campo = (tela.nativeElement as HTMLElement).querySelector(
      '#arquivo-PDF',
    ) as HTMLInputElement;
    campo.value = '0.1';
    campo.dispatchEvent(new Event('input'));
    expect(estado().formatosPermitidos).toEqual(FORMATOS_ARREDONDADOS);
    tela.detectChanges();
    expect(
      (tela.nativeElement as HTMLElement).querySelector('#arquivo-PDF-recusas')?.textContent,
    ).not.toContain('Corrija o PDF.');
  });

  it('associa a recusa ao tamanho do formato indicado', () => {
    const { tela } = montarComRecusaDoFormato();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.querySelector('#arquivo-PDF')?.getAttribute('aria-invalid')).toBe('true');
    expect(elemento.querySelector('#arquivo-PDF')?.getAttribute('aria-describedby')).toContain(
      'arquivo-PDF-recusas',
    );
    expect(elemento.querySelector('#arquivo-PNG')?.getAttribute('aria-invalid')).toBeNull();
    expect(elemento.querySelector('#arquivo-PDF-recusas')?.textContent).toContain('Corrija o PDF.');
  });

  it('oferece os formatos carregados e informa quando a lista está vazia', () => {
    const { tela, estado } = montar();
    estado.update((atual) => ({ ...atual, formatosPermitidos: { tipo: 'lista', itens: [] } }));
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Selecione ao menos um formato');
    expect(elemento.textContent).toContain('PDF');
    expect(elemento.textContent).toContain('PNG');
  });

  it('exibe a seleção recebida e indica tamanho maior que o permitido', () => {
    const { tela, estado } = montar();
    estado.update((atual) => ({
      ...atual,
      formatosPermitidos: {
        tipo: 'lista',
        itens: [{ formato: 'PDF', tamanhoMaximoBytes: 6 * 1024 * 1024 }],
      },
    }));
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.querySelector<HTMLInputElement>('input[type=checkbox]')?.checked).toBe(true);
    expect(elemento.querySelector<HTMLInputElement>('#arquivo-PDF')?.value).toBe('6');
    expect(
      elemento.querySelector<HTMLInputElement>('#arquivo-PDF')?.getAttribute('aria-invalid'),
    ).toBe('true');
  });

  it('grava a lista selecionada e descarta seus itens ao aceitar qualquer formato', () => {
    const { tela, estado } = montar();
    tela.componentInstance.escolherLista();
    expect(estado().formatosPermitidos).toEqual({ tipo: 'lista', itens: [] });
    const caixa = document.createElement('input');
    caixa.checked = true;
    caixa.addEventListener('change', (evento) => tela.componentInstance.alternar('PDF', evento));
    caixa.dispatchEvent(new Event('change'));
    expect(estado().formatosPermitidos).toEqual(FORMATO_PDF);
    tela.componentInstance.escolherQualquer();
    expect(estado().formatosPermitidos).toEqual({ tipo: 'qualquer' });
  });

  it('ao editar o PDF herdado, grava só os formatos visíveis aceitos', () => {
    const { tela, estado, escrever } = montar(['DOCX']);
    estado.update((atual) => ({
      ...atual,
      formatosHerdados: true,
      formatosPermitidos: {
        tipo: 'lista',
        itens: [
          { formato: 'PDF', tamanhoMaximoBytes: null },
          { formato: 'DOCX', tamanhoMaximoBytes: null },
        ],
      },
    }));
    tela.detectChanges();
    const elemento: HTMLElement = tela.nativeElement;
    const campo = elemento.querySelector<HTMLInputElement>('#arquivo-PDF') as HTMLInputElement;
    campo.value = '2';
    campo.dispatchEvent(new Event('input'));
    expect(escrever).toHaveBeenCalledWith('documento', {
      formatosHerdados: false,
      formatosPermitidos: {
        tipo: 'lista',
        itens: [{ formato: 'PDF', tamanhoMaximoBytes: 2 * 1024 * 1024 }],
      },
    });
  });

  it('não torna própria a lista sem formatos visíveis ao escolher lista herdada', () => {
    const { tela, estado, escrever } = montar(['DOCX']);
    estado.update((atual) => ({
      ...atual,
      formatosHerdados: true,
      formatosPermitidos: { tipo: 'lista', itens: [{ formato: 'DOCX', tamanhoMaximoBytes: null }] },
    }));
    tela.detectChanges();
    const elemento: HTMLElement = tela.nativeElement;
    const lista = elemento.querySelectorAll<HTMLInputElement>('input[type=radio]')[1];
    lista.dispatchEvent(new Event('change'));
    expect(escrever).not.toHaveBeenCalled();
    expect(estado().formatosHerdados).toBe(true);
  });

  it('mantém formatos herdados ao editar somente o tamanho geral de tipo Word', () => {
    const { tela, estado, escrever } = montar(['DOCX']);
    estado.update((atual) => ({
      ...atual,
      formatosHerdados: true,
      formatosPermitidos: { tipo: 'lista', itens: [{ formato: 'DOCX', tamanhoMaximoBytes: null }] },
    }));
    tela.detectChanges();
    const campo = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '#arquivo-tamanho',
    ) as HTMLInputElement;
    campo.value = '2';
    campo.dispatchEvent(new Event('input'));
    expect(escrever).toHaveBeenCalledWith('documento', {
      tamanhoMaximoBytes: 2097152,
      tamanhoHerdado: false,
    });
    expect(estado().formatosHerdados).toBe(true);
  });

  it('permite escolher PDF ou qualquer formato quando o tipo só aceita Word', () => {
    const { tela, estado, escrever } = montar(['DOCX']);
    estado.update((atual) => ({
      ...atual,
      formatosHerdados: true,
      formatosPermitidos: { tipo: 'lista', itens: [{ formato: 'DOCX', tamanhoMaximoBytes: null }] },
    }));
    tela.detectChanges();
    const elemento: HTMLElement = tela.nativeElement;
    const caixa = elemento.querySelector<HTMLInputElement>(
      'input[type=checkbox]',
    ) as HTMLInputElement;
    caixa.checked = true;
    caixa.dispatchEvent(new Event('change'));
    expect(escrever).toHaveBeenLastCalledWith('documento', {
      formatosHerdados: false,
      formatosPermitidos: { tipo: 'lista', itens: [{ formato: 'PDF', tamanhoMaximoBytes: null }] },
    });
    tela.detectChanges();
    const qualquer = elemento.querySelector<HTMLInputElement>(
      '#arquivo-qualquer',
    ) as HTMLInputElement;
    qualquer.dispatchEvent(new Event('change'));
    expect(escrever).toHaveBeenLastCalledWith('documento', {
      formatosHerdados: false,
      formatosPermitidos: { tipo: 'qualquer' },
    });
  });

  it('preserva a herança ao desmarcar o único formato visível de tipo PDF e Word', () => {
    const { tela, estado, escrever } = montar(['DOCX']);
    estado.update((atual) => ({
      ...atual,
      formatosHerdados: true,
      formatosPermitidos: {
        tipo: 'lista',
        itens: [
          { formato: 'PDF', tamanhoMaximoBytes: null },
          { formato: 'DOCX', tamanhoMaximoBytes: null },
        ],
      },
    }));
    tela.detectChanges();
    const caixa = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'input[type=checkbox]',
    ) as HTMLInputElement;
    caixa.checked = false;
    caixa.dispatchEvent(new Event('change'));
    tela.detectChanges();
    expect(escrever).not.toHaveBeenCalled();
    expect(estado().formatosHerdados).toBe(true);
    expect(caixa.checked).toBe(true);
    expect((tela.nativeElement as HTMLElement).textContent).toContain(
      'Selecione ao menos um formato',
    );
  });
});
