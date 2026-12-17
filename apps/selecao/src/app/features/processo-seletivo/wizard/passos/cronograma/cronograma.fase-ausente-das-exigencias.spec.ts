import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  detalheDaApi,
  exigencia,
  exigenciaDaApi,
  ID_RG,
  rascunho,
} from '../../shared/exigencias/exigencias.testing';
import { exigenciasDe } from '../../shared/exigencias/leitura-das-exigencias';
import { CatalogoDeDocumentos } from './catalogos/catalogo-de-documentos.service';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Documento com fase não encontrada', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function declararDocumentoComFaseAusente(): void {
    tela.comFases(ID_AVALIACAO);
    tela.store.patchSection(
      'documentos',
      rascunho(
        exigencia({ faseCodigo: 'FASE_AUSENTE', tipoDocumentoNome: 'Comprovante de residência' }),
      ),
    );
    TestBed.inject(CatalogoDeDocumentos).tiposDocumento.set([]);
    tela.detectar();
  }

  it('apresenta o aviso no cronograma', () => {
    const documentos = exigenciasDe(detalheDaApi([exigenciaDaApi({ faseId: 'fase-ausente' })]));
    tela.store.patchObjectSection('documentos', documentos);
    tela.detectar();
    const avisos = Array.from(tela.nativo.querySelectorAll('[role="status"]'));
    expect(
      avisos.some((aviso) => aviso.textContent?.includes('Há documentos exigidos ligados')),
    ).toBe(true);
  });

  it('nomeia pelo nome gravado o documento cujo tipo saiu do cadastro', () => {
    declararDocumentoComFaseAusente();

    expect(tela.conferencia.documentosSemFase()).toEqual(['Comprovante de residência']);
    expect(tela.conferencia.validar().messages).toContain(
      'Há documento exigido numa fase que saiu do cronograma: Comprovante de residência. Declare-o em outra fase, ou remova a exigência.',
    );
    expect(tela.nativo.textContent).toContain('Comprovante de residência');
    expect(tela.nativo.textContent).not.toContain(ID_RG);
  });

  it('diz, na linha do documento, que falta escolher a fase em que ele é exigido', () => {
    const documentos = exigenciasDe(detalheDaApi([exigenciaDaApi({ faseId: 'fase-ausente' })]));
    tela.store.patchObjectSection('documentos', documentos);
    tela.detectar();
    const falta = tela.nativo.querySelector('ul[aria-label="Documentos exigidos sem fase"] li');
    expect(falta?.textContent).toContain('Escolha a fase em que o documento é exigido.');
    expect(falta?.querySelector('[role="alert"]')).not.toBeNull();
  });
});
