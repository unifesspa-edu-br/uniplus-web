import { signal } from '@angular/core';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { TestBed } from '@angular/core/testing';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { expect, it } from 'vitest';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { retirarExigencia } from './alteracoes-das-exigencias';
import { ResumoDasExigenciasAlteradasComponent } from './resumo-das-exigencias-alteradas.component';

it('anuncia a retirada com o nome, a fase e o aviso sobre o arquivo', () => {
  TestBed.configureTestingModule({
    imports: [ResumoDasExigenciasAlteradasComponent],
    providers: [
      RetificacaoEmEdicao,
      { provide: CatalogoDeDocumentos, useValue: { tiposDocumento: signal([]) } },
    ],
  });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = baseDaRetificacao();
  const documento = {
    ...base.documento,
    cronograma: {
      fases: [
        {
          chave: 'fase',
          tipoFaseNome: 'Inscrição',
          tipoFaseCodigo: 'INSCRICAO',
          noMesmoMomentoDaAnterior: false,
        },
      ],
    },
    documentosExigidos: {
      exigencias: [
        {
          chave: 'documento',
          faseChave: 'fase',
          tipoDocumentoNome: 'Comprovante fictício',
          obrigatorio: true,
        },
      ],
    },
  } as DocumentoDaConfiguracao;
  edicao.abrir({ ...base, documento });
  const tela = TestBed.createComponent(ResumoDasExigenciasAlteradasComponent);
  edicao.alterarExigencias((atuais) => retirarExigencia(atuais, 'documento'));
  tela.detectChanges();
  const regiao = (tela.nativeElement as HTMLElement).querySelector('[aria-live="polite"]');
  expect(regiao?.querySelector('li')?.textContent).toBe(
    'Retirado: Comprovante fictício — fase Inscrição',
  );
  expect(regiao?.textContent).toContain('deixa de contar, mas não é apagado');
});
