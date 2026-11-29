import { describe, expect, it } from 'vitest';
import { regrasDeComprovacaoParaEnvio } from '../../shared/exigencias/gravacao-das-exigencias';
import { fase, ID_AVALIACAO, ID_CPF } from './fase.testing';
import { usarFase, type ContextoDaFase } from './fase-passo.testing';

describe('FasePassoComponent: indeferimento da exigência', () => {
  let store: ContextoDaFase['store'];
  let detectar: ContextoDaFase['detectar'];
  let nativo: ContextoDaFase['nativo'];
  let comCronograma: ContextoDaFase['comCronograma'];
  let documentos: ContextoDaFase['documentos'];

  usarFase((tela) => {
    ({ store, detectar, nativo, comCronograma, documentos } = tela);
  });

  function exigirCpf(): void {
    comCronograma(fase({}));
    documentos().escolherDocumento(ID_CPF);
    documentos().acrescentarDocumento();
    detectar();
  }

  function indeferimentoEnviado(): object | null | undefined {
    const regras = regrasDeComprovacaoParaEnvio(store.draft().documentos, {
      faseIdPorCodigo: new Map([['AVALIACAO', ID_AVALIACAO]]),
      modalidadesOfertadas: [],
      etapaIdPorChave: new Map<string, string>(),
      formulariosPorFase: new Map([['AVALIACAO', ['AVALIACAO']]]),
    }).regras;
    return regras[0].documento?.indeferimento;
  }

  it('mostra a consequência e as normas, sem opção de reenvio de documento', () => {
    exigirCpf();

    expect(
      nativo.querySelector('sel-editor-da-exigencia sel-consequencia-e-normas'),
    ).not.toBeNull();
    expect(nativo.querySelector('sel-editor-da-exigencia')?.textContent).not.toMatch(/reenvi/iu);
  });

  it('envia o indeferimento só com obrigatoriedade, consequência e normas', () => {
    exigirCpf();

    expect(indeferimentoEnviado()).toEqual({
      obrigatorio: true,
      consequenciaDoDescumprimento: null,
      basesLegais: [],
    });
  });
});
