import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import type { FormatosAceitos } from '../../../processo-seletivo.models';
import { CatalogoDosFormatosPermitidos } from '../../cronograma/catalogos/catalogo-dos-formatos-permitidos.service';
import { ArquivoAceitoComponent } from './arquivo-aceito.component';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';
import { RecusasDasExigencias } from './recusas-das-exigencias.service';

interface EstadoDaExigencia {
  formatosPermitidos: FormatosAceitos;
  tamanhoMaximoBytes: number | null;
}

const FORMATOS_NA_LISTA: FormatosAceitos = {
  tipo: 'lista',
  itens: [{ formato: 'PDF', tamanhoMaximoBytes: 100 }],
};
const LISTA_VAZIA: FormatosAceitos = { tipo: 'lista', itens: [] };
const RECUSA_DA_LISTA = {
  identificadorDaRegra: 'documento',
  codigo: 'FORMATO_INVALIDO',
  campo: 'documento.requisitos.formatosPermitidos',
  mensagem: 'Formato inválido.',
};
const RECUSA_DO_TAMANHO_DO_FORMATO = {
  identificadorDaRegra: 'documento',
  codigo: 'TAMANHO',
  campo: 'documento.requisitos.formatosPermitidos[0].tamanhoMaximoBytesMax',
  mensagem: 'Corrija o PDF.',
};
const RECUSA_DO_TAMANHO_DA_EXIGENCIA = {
  identificadorDaRegra: 'documento',
  codigo: 'TAMANHO',
  campo: 'documento.requisitos.tamanhoMaximoBytes',
  mensagem: 'Corrija o tamanho.',
};

function montar(estadoInicial: EstadoDaExigencia) {
  const estado = signal(estadoInicial);
  TestBed.configureTestingModule({
    providers: [
      RecusasDasExigencias,
      {
        provide: ExigenciasDaFaseStore,
        useValue: {
          exigenciaDoDocumento: estado,
          escreverExigencia: vi.fn(),
          formatosForaDoContrato: () => [],
        },
      },
      {
        provide: CatalogoDosFormatosPermitidos,
        useValue: {
          carregar: vi.fn(),
          repetir: vi.fn(),
          erro: signal(null),
          situacao: signal('pronto'),
          formatos: signal([
            { codigo: 'PDF', rotulo: 'PDF' },
            { codigo: 'PNG', rotulo: 'PNG' },
          ]),
        },
      },
    ],
  });
  const tela = TestBed.createComponent(ArquivoAceitoComponent);
  tela.componentRef.setInput('idBase', 'arquivo');
  tela.componentRef.setInput('documentoId', 'documento');
  tela.detectChanges();
  return { tela, recusas: TestBed.inject(RecusasDasExigencias) };
}

function descricaoDe(tela: { nativeElement: unknown }, seletor: string): string | null {
  const alvo = (tela.nativeElement as HTMLElement).querySelector(seletor);
  expect(alvo).not.toBeNull();
  return alvo?.getAttribute('aria-describedby') ?? null;
}

describe('ArquivoAceitoComponent: ids que descrevem os campos', () => {
  describe('o grupo dos formatos', () => {
    it('não cita nada enquanto não há falta nem recusa', () => {
      const { tela } = montar({ formatosPermitidos: FORMATOS_NA_LISTA, tamanhoMaximoBytes: null });
      expect(descricaoDe(tela, 'fieldset')).toBeNull();
    });

    it('cita só o aviso de falta quando a lista está vazia', () => {
      const { tela } = montar({ formatosPermitidos: LISTA_VAZIA, tamanhoMaximoBytes: null });
      expect(descricaoDe(tela, 'fieldset')).toBe('arquivo-formatos-erro');
    });

    it('cita só as recusas da lista quando não falta formato', () => {
      const { tela, recusas } = montar({
        formatosPermitidos: FORMATOS_NA_LISTA,
        tamanhoMaximoBytes: null,
      });
      recusas.registrar([RECUSA_DA_LISTA]);
      tela.detectChanges();
      expect(descricaoDe(tela, 'fieldset')).toBe('arquivo-formatos-recusas');
    });

    it('cita o aviso de falta e depois as recusas da lista', () => {
      const { tela, recusas } = montar({
        formatosPermitidos: LISTA_VAZIA,
        tamanhoMaximoBytes: null,
      });
      recusas.registrar([RECUSA_DA_LISTA]);
      tela.detectChanges();
      expect(descricaoDe(tela, 'fieldset')).toBe('arquivo-formatos-erro arquivo-formatos-recusas');
    });
  });

  describe('o tamanho máximo de um formato', () => {
    it('cita só a ajuda quando o tamanho serve e não há recusa', () => {
      const { tela } = montar({ formatosPermitidos: FORMATOS_NA_LISTA, tamanhoMaximoBytes: null });
      expect(descricaoDe(tela, '#arquivo-PDF')).toBe('arquivo-ajuda');
    });

    it('cita a ajuda e depois o erro quando o tamanho não serve', () => {
      const { tela } = montar({
        formatosPermitidos: { tipo: 'lista', itens: [{ formato: 'PDF', tamanhoMaximoBytes: 0 }] },
        tamanhoMaximoBytes: null,
      });
      expect(descricaoDe(tela, '#arquivo-PDF')).toBe('arquivo-ajuda arquivo-PDF-erro');
    });

    it('cita a ajuda e depois a recusa do formato', () => {
      const { tela, recusas } = montar({
        formatosPermitidos: FORMATOS_NA_LISTA,
        tamanhoMaximoBytes: null,
      });
      recusas.registrar([RECUSA_DO_TAMANHO_DO_FORMATO]);
      tela.detectChanges();
      expect(descricaoDe(tela, '#arquivo-PDF')).toBe('arquivo-ajuda arquivo-PDF-recusas');
    });

    it('cita a ajuda, o erro e a recusa, nessa ordem', () => {
      const { tela, recusas } = montar({
        formatosPermitidos: { tipo: 'lista', itens: [{ formato: 'PDF', tamanhoMaximoBytes: 0 }] },
        tamanhoMaximoBytes: null,
      });
      recusas.registrar([RECUSA_DO_TAMANHO_DO_FORMATO]);
      tela.detectChanges();
      expect(descricaoDe(tela, '#arquivo-PDF')).toBe(
        'arquivo-ajuda arquivo-PDF-erro arquivo-PDF-recusas',
      );
    });
  });

  describe('o tamanho máximo da exigência', () => {
    it('cita só a ajuda quando o tamanho serve e não há recusa', () => {
      const { tela } = montar({
        formatosPermitidos: { tipo: 'qualquer' },
        tamanhoMaximoBytes: 1024,
      });
      expect(descricaoDe(tela, '#arquivo-tamanho')).toBe('arquivo-ajuda');
    });

    it('cita a ajuda e depois o erro quando o tamanho não serve', () => {
      const { tela } = montar({ formatosPermitidos: { tipo: 'qualquer' }, tamanhoMaximoBytes: 0 });
      expect(descricaoDe(tela, '#arquivo-tamanho')).toBe('arquivo-ajuda arquivo-tamanho-erro');
    });

    it('cita a ajuda e depois a recusa do tamanho', () => {
      const { tela, recusas } = montar({
        formatosPermitidos: { tipo: 'qualquer' },
        tamanhoMaximoBytes: 1024,
      });
      recusas.registrar([RECUSA_DO_TAMANHO_DA_EXIGENCIA]);
      tela.detectChanges();
      expect(descricaoDe(tela, '#arquivo-tamanho')).toBe('arquivo-ajuda arquivo-tamanho-recusas');
    });

    it('cita a ajuda, o erro e a recusa, nessa ordem', () => {
      const { tela, recusas } = montar({
        formatosPermitidos: { tipo: 'qualquer' },
        tamanhoMaximoBytes: 0,
      });
      recusas.registrar([RECUSA_DO_TAMANHO_DA_EXIGENCIA]);
      tela.detectChanges();
      expect(descricaoDe(tela, '#arquivo-tamanho')).toBe(
        'arquivo-ajuda arquivo-tamanho-erro arquivo-tamanho-recusas',
      );
    });
  });
});
