import { describe, expect, it } from 'vitest';
import { etapaDoServidor, faseDoServidor } from './cronograma-do-servidor.testing';
import { hidratarDraft } from './hidratacao';
import { COM_CRONOGRAMA, DRAFT, dtoComCronograma } from './hidratacao.testing';

describe('hidratarDraft — cronograma e etapas', () => {
  it('projeta a fase pelo id de origem, não pelo id do snapshot', () => {
    const [fase] = hidratarDraft(DRAFT, COM_CRONOGRAMA).cronograma.fases;

    expect(fase.tipoFaseId).toBe('tipo-fase-homologacao');
    expect(fase.bancasRequeridas).toEqual([
      {
        id: 'snapshot-banca',
        identificadorLocal: 'banca-snapshot-banca',
        posicaoNoTipo: 1,
        copiaDoTipo: expect.objectContaining({ rotulo: 'BANCA_ANALISE_RECURSOS' }),
        tipoBancaId: 'tipo-banca-1',
        categoriasDocumentoIds: ['categoria-renda'],
        regraDeDeliberacao: null,
        consequenciaDaAusencia: null,
      },
    ]);
  });

  /**
   * O código acompanha o id porque as pendências derivadas e as precedências
   * falam em `INSCRICAO`, não em uuid.
   */
  it('projeta a unidade responsável pelo id de origem da cópia gravada', () => {
    const comUnidade = dtoComCronograma({
      cronogramaFases: [
        faseDoServidor({
          cronograma: {
            unidadeResponsavel: { origemId: 'unidade-cga', sigla: 'CGA', nome: 'CGA' },
          },
        }),
      ],
    });

    expect(hidratarDraft(DRAFT, comUnidade).cronograma.fases[0]?.unidadeResponsavelId).toBe(
      'unidade-cga',
    );
  });

  it('deixa a unidade da fase nula quando o processo não a tem', () => {
    const [fase] = hidratarDraft(DRAFT, COM_CRONOGRAMA).cronograma.fases;

    expect(fase.unidadeResponsavelId).toBeNull();
  });

  it('guarda o código do tipo de fase ao lado do identificador da fase', () => {
    const [fase] = hidratarDraft(DRAFT, COM_CRONOGRAMA).cronograma.fases;

    expect(fase.codigo).toBe('HOMOLOGACAO_INSCRICOES');
  });

  /**
   * O que a fase publica volta inteiro, com o papel de cada publicação: é dele
   * que a tela deriva o que a fase produz e se cabe recurso, e é ele que a
   * gravação do cronograma reenvia — a coleção é substituída por inteiro.
   */
  it('projeta os produtos da fase com o papel de cada publicação', () => {
    const [fase] = hidratarDraft(DRAFT, COM_CRONOGRAMA).cronograma.fases;

    expect(fase.produtos).toEqual([
      { atoCodigo: 'RESULTADO_HOMOLOGACAO', papel: 'PRELIMINAR' },
      { atoCodigo: 'COMUNICADO_HOMOLOGACAO', papel: null },
    ]);
  });

  /** Também não editados neste passo, e também reenviados a cada gravação. */
  it('projeta o momento em relação à fase anterior', () => {
    const [fase] = hidratarDraft(DRAFT, COM_CRONOGRAMA).cronograma.fases;

    expect(fase.noMesmoMomentoDaAnterior).toBe(false);
  });

  it.each([true, false])(
    'projeta a marca de acontecer no mesmo momento da anterior como o servidor a devolveu (%s)',
    (marca) => {
      const dto = dtoComCronograma({
        cronogramaFases: [faseDoServidor({ cronograma: { noMesmoMomentoDaAnterior: marca } })],
        etapas: [],
      });

      expect(hidratarDraft(DRAFT, dto).cronograma.fases[0]?.noMesmoMomentoDaAnterior).toBe(marca);
    },
  );

  it('preserva o período como instante, com o deslocamento intacto', () => {
    const [fase] = hidratarDraft(DRAFT, COM_CRONOGRAMA).cronograma.fases;

    expect(fase.inicio).toBe('2026-03-25T08:00:00-03:00');
    expect(fase.fim).toBe('2026-03-25T23:59:59-03:00');
  });

  it('guarda a chave que o servidor deu à etapa', () => {
    const dto = dtoComCronograma({
      cronogramaFases: [],
      etapas: [etapaDoServidor({ chave: 'etapa_prova_objetiva' })],
    });

    const [etapa] = hidratarDraft(DRAFT, dto).cronograma.etapas;

    expect(etapa.chave).toBe('etapa_prova_objetiva');
  });

  /**
   * O `id` da etapa é o único que volta ao rascunho, porque critério de
   * desempate e regra de eliminação o referenciam — perdê-lo ao reordenar
   * deixaria os dois apontando para uma etapa que deixou de existir.
   */
  it('preserva o id da etapa e o id de origem do tipo', () => {
    const [etapa] = hidratarDraft(DRAFT, COM_CRONOGRAMA).cronograma.etapas;

    expect(etapa.id).toBe('etapa-persistida-1');
    expect(etapa.tipoEtapaOrigemId).toBe('tipo-etapa-1');
  });

  it('devolve nota mínima ausente como campo vazio, não como zero', () => {
    const [etapa] = hidratarDraft(DRAFT, COM_CRONOGRAMA).cronograma.etapas;

    expect(etapa.notaMinima).toBe('');
    expect(etapa.peso).toBe('2');
  });

  /**
   * A etapa gravada sem ordem volta como zero. Com uma etapa só não há duplicata
   * que a conferência acuse nem botão de mover que a conserte: a gravação sairia
   * com ordem zero para voltar recusada, sem nada na tela explicando. Renumerar
   * na chegada preserva a sequência que o servidor devolveu.
   */
  it('renumera as etapas na chegada, corrigindo ordem ausente', () => {
    const semOrdem = dtoComCronograma({
      etapas: [
        etapaDoServidor({ id: 'etapa-sem-ordem', identificacao: { ordem: 0 } }),
        etapaDoServidor({ id: 'etapa-com-ordem', identificacao: { ordem: 7 } }),
      ],
    });

    const { etapas } = hidratarDraft(DRAFT, semOrdem).cronograma;

    expect(etapas.map((etapa) => etapa.ordem)).toEqual([1, 2]);
    expect(etapas.map((etapa) => etapa.id)).toEqual(['etapa-sem-ordem', 'etapa-com-ordem']);
  });

  it('projeta a convenção de contagem declarada', () => {
    const { cronograma } = hidratarDraft(DRAFT, COM_CRONOGRAMA);

    expect(cronograma.algoritmoContagemCodigo).toBe('CONTAGEM-PRAZO-EXCLUI-DIA-INICIAL');
    expect(cronograma.algoritmoContagemVersao).toBe('v1');
  });

  it('trata processo sem cronograma, sem etapa e sem convenção', () => {
    const vazio = dtoComCronograma({ cronogramaFases: [], etapas: [] });
    const { cronograma } = hidratarDraft(DRAFT, vazio);

    expect(cronograma.fases).toEqual([]);
    expect(cronograma.etapas).toEqual([]);
    expect(cronograma.algoritmoContagemCodigo).toBe('');
  });
});
