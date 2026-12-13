import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { retirarExigencia } from './alteracoes-das-exigencias';
import { ResumoDasExigenciasAlteradasComponent } from './resumo-das-exigencias-alteradas.component';

const exigencia = {
  chave: 'CHAVE_INTERNA',
  tipoDocumentoCodigo: 'CODIGO_INTERNO',
  obrigatorio: true,
};

function prepararEdicao(): void {
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = baseDaRetificacao();
  edicao.abrir({
    ...base,
    documento: { ...base.documento, documentosExigidos: { exigencias: [exigencia] } },
  });
  edicao.alterarExigencias((atuais) => retirarExigencia(atuais, exigencia.chave));
  vi.spyOn(edicao, 'contextoDoNomeDasExigencias').mockReturnValue({ fases: [], exigencias: [] });
}

function prepararResumo(): HTMLElement {
  TestBed.configureTestingModule({
    imports: [ResumoDasExigenciasAlteradasComponent],
    providers: [
      RetificacaoEmEdicao,
      { provide: CatalogoDeDocumentos, useValue: { tiposDocumento: signal([]) } },
    ],
  });
  prepararEdicao();
  const tela = TestBed.createComponent(ResumoDasExigenciasAlteradasComponent);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

it('não mostra identificadores quando não encontra a exigência no contexto', () => {
  expect(prepararResumo().querySelector('li')?.textContent).toBe(
    'Retirado: Documento sem nome informado',
  );
});
