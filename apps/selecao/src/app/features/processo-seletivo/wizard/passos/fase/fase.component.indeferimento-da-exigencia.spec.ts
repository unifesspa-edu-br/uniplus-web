import { describe, expect, it } from 'vitest';
import { regrasDeComprovacaoParaEnvio } from '../../shared/exigencias/gravacao-das-exigencias';
import { CONSEQUENCIA_SEM_EFEITO, fase, ID_AVALIACAO, ID_CPF } from './fase.testing';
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

  it('associa as ajudas e preserva a consequência selecionada no envio', () => {
    exigirCpf();
    const entrega = nativo.querySelector<HTMLSelectElement>('select[id*="doc-obrigatorio-"]');
    const consequencia = nativo.querySelector<HTMLSelectElement>('select[id*="doc-consequencia-"]');
    expect(entrega).not.toBeNull();
    expect(consequencia).not.toBeNull();
    const textoAssociado = (campo: HTMLSelectElement | null) =>
      (campo?.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => nativo.querySelector(`[id="${id}"]`)?.textContent ?? '')
        .join(' ');
    if (entrega === null) throw new Error('Select de entrega ausente');
    const escolherEntrega = (valor: 'sim' | 'nao') => {
      entrega.value = valor;
      entrega.dispatchEvent(new Event('change'));
      detectar();
    };
    escolherEntrega('nao');
    expect(entrega.getAttribute('aria-describedby')).toBeNull();
    expect(nativo.textContent).not.toContain('A falta impede o envio da inscrição.');
    escolherEntrega('sim');
    expect(textoAssociado(entrega)).toContain('A falta impede o envio da inscrição.');
    expect(textoAssociado(consequencia)).toContain(
      'Para documento opcional, escolha «Sem efeito no resultado».',
    );
    if (consequencia === null) throw new Error('Select de consequência ausente');
    expect(
      Array.from(consequencia.options).some(
        (opcao) =>
          opcao.value === CONSEQUENCIA_SEM_EFEITO.codigo &&
          opcao.textContent?.includes(CONSEQUENCIA_SEM_EFEITO.rotulo),
      ),
    ).toBe(true);
    consequencia.value = CONSEQUENCIA_SEM_EFEITO.codigo;
    consequencia.dispatchEvent(new Event('change'));
    detectar();
    expect(textoAssociado(consequencia)).toContain(CONSEQUENCIA_SEM_EFEITO.descricao);
    expect(textoAssociado(consequencia)).toContain(
      'Para documento opcional, escolha «Sem efeito no resultado».',
    );
    expect(indeferimentoEnviado()).toMatchObject({
      consequenciaDoDescumprimento: CONSEQUENCIA_SEM_EFEITO.codigo,
    });
    expect(consequencia.value).toBe(CONSEQUENCIA_SEM_EFEITO.codigo);
    consequencia.value = 'ELIMINA_DO_PROCESSO';
    consequencia.dispatchEvent(new Event('change'));
    detectar();
    expect(textoAssociado(consequencia)).not.toContain(CONSEQUENCIA_SEM_EFEITO.descricao);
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
