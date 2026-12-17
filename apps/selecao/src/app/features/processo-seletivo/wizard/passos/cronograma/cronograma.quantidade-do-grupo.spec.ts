import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import {
  exigencia,
  ID_CONTRACHEQUE,
  ID_RG,
  regraDoRascunho,
} from '../../shared/exigencias/exigencias.testing';
import { CatalogoDeDocumentos } from './catalogos/catalogo-de-documentos.service';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Conferência da quantidade do grupo', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function declararGrupoForaDoCadastro(documentos: ReturnType<typeof exigencia>[]): void {
    const itens = documentos.map((documento) => regraDoRascunho({ forma: 'DOCUMENTO', documento }));
    const grupo = regraDoRascunho({
      forma: 'QUANTIDADE_MINIMA_DE_ITENS',
      quantidadeMinima: 1,
      consequencia: 'ELIMINA',
      itens,
    });
    TestBed.inject(CatalogoDeDocumentos).tiposDocumento.set([]);
    tela.store.patchSection('documentos', { emTodasAsFases: [], regrasDeComprovacao: [grupo] });
    tela.detectar();
  }

  it('impede a gravação quando a quantidade supera os documentos', () => {
    const documento = regraDoRascunho({ forma: 'DOCUMENTO', documento: exigencia() });
    const grupo = regraDoRascunho({
      forma: 'QUANTIDADE_MINIMA_DE_ITENS',
      quantidadeMinima: 3,
      itens: [documento, documento],
    });
    tela.store.patchSection('documentos', { emTodasAsFases: [], regrasDeComprovacao: [grupo] });
    const resultado = tela.conferencia.validar();
    expect(resultado.valid).toBe(false);
    expect(resultado.messages).toContain('Corrija a quantidade mínima dos documentos combinados.');
  });

  it('nomeia sem o código o tipo do grupo que saiu do cadastro e não tem nome gravado', () => {
    declararGrupoForaDoCadastro([
      exigencia({ tipoDocumentoNome: 'Documento de identidade' }),
      exigencia({ tipoDocumentoId: ID_CONTRACHEQUE }),
    ]);

    const aviso = tela.conferencia.avisosDeGrupo().join(' ');
    expect(aviso).toContain('Documento de identidade, Documento fora do cadastro ativo');
    expect(tela.nativo.textContent).toContain('Documento fora do cadastro ativo');
    expect(aviso).not.toContain(ID_CONTRACHEQUE);
    expect(aviso).not.toContain(ID_RG);
  });

  it('usa o nome gravado na segunda exigência do mesmo tipo', () => {
    declararGrupoForaDoCadastro([
      exigencia({ tipoDocumentoNome: undefined }),
      exigencia({ tipoDocumentoNome: 'Documento de identidade' }),
    ]);
    expect(tela.conferencia.avisosDeGrupo().join(' ')).toContain('Documento de identidade');
  });
  it('preserva o primeiro nome gravado para o mesmo tipo', () => {
    declararGrupoForaDoCadastro([
      exigencia({ tipoDocumentoNome: 'Primeiro nome' }),
      exigencia({ tipoDocumentoNome: 'Outro nome' }),
      exigencia({ tipoDocumentoNome: undefined }),
    ]);
    const aviso = tela.conferencia.avisosDeGrupo().join(' ');
    expect(aviso).toContain('Primeiro nome');
    expect(aviso).not.toContain('Outro nome');
  });
});
