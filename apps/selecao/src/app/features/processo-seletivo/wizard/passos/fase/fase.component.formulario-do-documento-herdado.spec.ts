import { describe, expect, it } from 'vitest';
import { conteudoInicial } from '@uniplus/shared-inscricao/formulario';
import { exigenciasDaFase } from '../../shared/exigencias/consulta-das-exigencias';
import { regrasDeComprovacaoParaEnvio } from '../../shared/exigencias/gravacao-das-exigencias';
import { fase, ID_AVALIACAO, ID_CPF, ID_HOMOLOGACAO } from './fase.testing';
import { formularioDoRascunho } from '../formulario/formulario-de-inscricao.testing';
import { identificadorDaRegra, usarFase, type ContextoDaFase } from './fase-passo.testing';

/**
 * Documento exigido em "Todas as fases do edital": a fase acrescentada depois só o herda, e quando
 * responde dois formulários quem configura escolhe em qual deles o documento é apresentado.
 */
describe('Formulário do documento herdado de todas as fases', () => {
  let tela: ContextoDaFase;
  usarFase((contexto) => {
    tela = contexto;
  });

  const HOMOLOGACAO = 'HOMOLOGACAO_INSCRICOES';
  const seletor = (faseCodigo: string, id: string) =>
    tela.nativo.querySelector<HTMLSelectElement>(`#fase-${faseCodigo}-doc-formulario-${id}`);

  function formulario(codigo: string, faseCodigo: string, obrigatorio = false) {
    return formularioDoRascunho(
      { ...conteudoInicial(), titulo: codigo },
      { codigo, faseCodigo, gravado: true, obrigatorio },
    );
  }

  /** Avaliação declara o CPF em todas as fases; a Homologação, que responde dois formulários, vem depois. */
  function herdarNaFaseDividida(): void {
    const avaliacao = fase({});
    tela.comCronograma(avaliacao);
    tela.store.patchObjectSection('formulario', {
      formularios: [
        formulario('INSCRICAO', 'AVALIACAO', true),
        formulario('INSCRICAO', HOMOLOGACAO, true),
        formulario('ISENCAO_TAXA', HOMOLOGACAO),
      ],
    });
    tela.documentos().escolherDocumento(ID_CPF);
    tela.documentos().acrescentarDocumento();
    tela
      .eixoFormulario()
      .escolherFormulario(identificadorDaRegra(tela.exigencias(), ID_CPF), 'INSCRICAO');
    tela.exigencias().valerEmTodasAsFases(ID_CPF);
    tela.comCronograma(
      avaliacao,
      fase({ tipoFaseId: ID_HOMOLOGACAO, codigo: HOMOLOGACAO, ordem: 2 }),
    );
    tela.abrirFase(ID_HOMOLOGACAO);
    tela.documentos().alternarEdicao(ID_CPF, true);
    tela.detectar();
  }

  function escolherNaTela(valor: string): void {
    const campo = seletor(HOMOLOGACAO, ID_CPF) as HTMLSelectElement;
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    tela.detectar();
  }

  it('a fase herdada ainda não tem exigência própria e pede a escolha', () => {
    herdarNaFaseDividida();

    expect(exigenciasDaFase(tela.store.draft().documentos, HOMOLOGACAO)).toEqual([]);
    expect(seletor(HOMOLOGACAO, ID_CPF)?.value).toBe('');
    expect(tela.eixoFormulario().faltaFormulario(ID_CPF)).not.toBeNull();
  });

  it('registra a escolha na primeira vez, mostra o formulário e deixa de pedi-la', () => {
    herdarNaFaseDividida();

    escolherNaTela('ISENCAO_TAXA');

    expect(
      exigenciasDaFase(tela.store.draft().documentos, HOMOLOGACAO).map(
        (exigencia) => exigencia.formularioCodigo,
      ),
    ).toEqual(['ISENCAO_TAXA']);
    expect(tela.eixoFormulario().faltaFormulario(ID_CPF)).toBeNull();
    const id = identificadorDaRegra(tela.exigencias(), ID_CPF);
    tela.documentos().alternarEdicao(id, true);
    tela.detectar();
    expect(seletor(HOMOLOGACAO, id)?.value).toBe('ISENCAO_TAXA');
    expect(seletor(HOMOLOGACAO, id)?.getAttribute('aria-invalid')).toBeNull();
    expect(tela.nativo.textContent).not.toContain('Escolha em que formulário');
  });

  it('mantém o formulário que a outra fase já declarava', () => {
    herdarNaFaseDividida();

    escolherNaTela('ISENCAO_TAXA');

    expect(
      exigenciasDaFase(tela.store.draft().documentos, 'AVALIACAO').map(
        (exigencia) => exigencia.formularioCodigo,
      ),
    ).toEqual(['INSCRICAO']);
  });

  it('grava a escolha na regra da fase, que é o que o processo reaberto lê', () => {
    herdarNaFaseDividida();

    escolherNaTela('ISENCAO_TAXA');

    const { regras } = regrasDeComprovacaoParaEnvio(tela.store.draft().documentos, {
      faseIdPorCodigo: new Map([
        ['AVALIACAO', ID_AVALIACAO],
        [HOMOLOGACAO, ID_HOMOLOGACAO],
      ]),
      modalidadesOfertadas: [],
      etapaIdPorChave: new Map<string, string>(),
      formulariosPorFase: new Map([
        ['AVALIACAO', ['INSCRICAO']],
        [HOMOLOGACAO, ['INSCRICAO', 'ISENCAO_TAXA']],
      ]),
    });
    expect(regras.map((regra) => regra.documento?.momento?.formularioCodigo)).toEqual([
      'INSCRICAO',
      'ISENCAO_TAXA',
    ]);
  });
});
