import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { exigencia, rascunho } from '../../shared/exigencias/exigencias.testing';
import { CatalogoDasConsequenciasDeIndeferimento } from '../cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { ContextoDaFase } from './fase-passo.testing';
import {
  CONSEQUENCIA_ELIMINA,
  fase,
  ID_CPF,
  montarFase,
  responderConsequenciasDeIndeferimento,
} from './fase.testing';

describe('documentos da fase em consulta', () => {
  it('carrega o catálogo e mostra a consequência de indeferimento', async () => {
    const tela = new ContextoDaFase(await montarFase('atendidos', true));
    const catalogo = TestBed.inject(CatalogoDasConsequenciasDeIndeferimento);
    expect(catalogo.consequencias()).toEqual([]);
    const publicado = tela.store.remoteSnapshot();
    tela.store.remoteSnapshot.set(null);
    tela.store.patchObjectSection(
      'documentos',
      rascunho(
        exigencia({
          tipoDocumentoId: ID_CPF,
          faseCodigo: 'AVALIACAO',
          obrigatorio: true,
          consequenciaIndeferimento: CONSEQUENCIA_ELIMINA.codigo,
        }),
      ),
    );
    tela.comCronograma(fase({}));
    tela.store.remoteSnapshot.set(publicado);
    responderConsequenciasDeIndeferimento(tela.controller);
    tela.detectar();

    expect(catalogo.consequencias()).toContainEqual(CONSEQUENCIA_ELIMINA);
    expect(tela.nativo.textContent).toContain(CONSEQUENCIA_ELIMINA.rotulo);
  });
});
