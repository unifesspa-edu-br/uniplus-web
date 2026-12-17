import { describe, expect, it } from 'vitest';
import { problemasDoCronograma } from './cronograma-do-certame';
import { avisosDosGrupos } from './conferencia-das-exigencias-declaradas';
import {
  exigenciaDeclarada,
  etapaValida,
  faseDeAvaliacao,
  catalogosDeTeste,
} from './cronograma-do-certame.testing';

describe('o que a publicação vai cobrar dos grupos', () => {
  /**
   * Aviso, não impedimento. A norma de um grupo não se edita no wizard — bloquear a gravação
   * por causa dela prenderia o passo sem saída, e a única fuga seria remover os documentos do
   * grupo um a um até ele desaparecer, destruindo a configuração. Quem recusa é a publicação.
   */
  it('avisa sobre o grupo que decide o resultado sem norma, nomeando o que ele reúne', () => {
    const avisos = avisosDosGrupos([
      { decideResultado: true, normaResolvida: false, documentos: ['Contracheque', 'Extrato'] },
    ]);

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain('Contracheque, Extrato');
    expect(avisos[0]).toContain('A publicação vai cobrá-la.');
  });

  it('não avisa sobre grupo com norma resolvida nem sobre grupo transparente', () => {
    expect(
      avisosDosGrupos([
        { decideResultado: true, normaResolvida: true, documentos: ['Contracheque'] },
        { decideResultado: false, normaResolvida: false, documentos: ['Extrato'] },
      ]),
    ).toEqual([]);
  });

  /** Sem documentos nomeáveis a frase não pode terminar em "reúne ." */
  it('avisa mesmo quando não há documento a nomear', () => {
    const avisos = avisosDosGrupos([
      { decideResultado: true, normaResolvida: false, documentos: [] },
    ]);

    expect(avisos[0]).not.toContain('reúne');
    expect(avisos[0]).toContain('A publicação vai cobrá-la.');
  });
});

describe('conferência da ancoragem das exigências declaradas', () => {
  it('exigência que decide o resultado sem norma resolvida é acusada antes de gravar', () => {
    const problemas = problemasDoCronograma({
      fases: [faseDeAvaliacao],
      etapas: [],
      exigencias: [
        exigenciaDeclarada({ nome: 'Histórico do ensino médio', decideResultado: true }),
      ],
      catalogos: catalogosDeTeste(),
    });

    expect(problemas).toContainEqual(expect.stringContaining('Histórico do ensino médio'));
    expect(problemas).toContainEqual(expect.stringContaining('norma'));
  });

  it('acusa a exigência cuja fase saiu do cronograma, nomeando o documento', () => {
    const problemas = problemasDoCronograma({
      fases: [faseDeAvaliacao],
      etapas: [],
      exigencias: [exigenciaDeclarada({ nome: 'Comprovante de renda', faseViva: false })],
      catalogos: catalogosDeTeste(),
    });

    expect(problemas).toContainEqual(expect.stringContaining('saiu do cronograma'));
    expect(problemas).toContainEqual(expect.stringContaining('Comprovante de renda'));
  });

  it('acusa a exigência que não alcança modalidade nenhuma', () => {
    const problemas = problemasDoCronograma({
      fases: [faseDeAvaliacao],
      etapas: [],
      exigencias: [exigenciaDeclarada({ alcancaModalidade: false })],
      catalogos: catalogosDeTeste(),
    });

    expect(problemas).toContainEqual(expect.stringContaining('modalidade'));
  });

  /** Exigência já acusada de órfã não é acusada de novo por não alcançar modalidade. */
  it('não repete a queixa de modalidade sobre exigência de fase morta', () => {
    const problemas = problemasDoCronograma({
      fases: [faseDeAvaliacao],
      etapas: [],
      exigencias: [exigenciaDeclarada({ faseViva: false, alcancaModalidade: false })],
      catalogos: catalogosDeTeste(),
    });

    expect(problemas).not.toContainEqual(expect.stringContaining('modalidade'));
  });

  it('acusa a exigência sem o formulário em que o documento é apresentado, nomeando o documento', () => {
    const problemas = problemasDoCronograma({
      fases: [faseDeAvaliacao],
      etapas: [],
      exigencias: [exigenciaDeclarada({ nome: 'Comprovante de renda', semFormulario: true })],
      catalogos: catalogosDeTeste(),
    });

    expect(problemas).toContainEqual(
      'Há documento exigido sem o formulário em que o candidato o apresenta: Comprovante de renda. Na fase dele, escolha o formulário.',
    );
  });

  it('acusa a condição que cita dado ainda não conhecido na fase, com o que fazer', () => {
    const orientacao =
      '“Laudo” só é conhecido na fase Habilitação. Como resolver: exija o documento na fase Habilitação.';
    const problemas = problemasDoCronograma({
      fases: [faseDeAvaliacao],
      etapas: [],
      exigencias: [exigenciaDeclarada({ nome: 'Laudo médico', problemasDeFase: [orientacao] })],
      catalogos: catalogosDeTeste(),
    });

    expect(problemas).toContain(`Na condição de "Laudo médico": ${orientacao}`);
  });

  /** Controle negativo: cronograma válido com exigência conforme não produz problema nenhum. */
  it('exigência declarada em fase do cronograma e com modalidade não produz problema', () => {
    const problemas = problemasDoCronograma({
      fases: [faseDeAvaliacao],
      etapas: [etapaValida],
      exigencias: [exigenciaDeclarada({ normaResolvida: true })],
      catalogos: catalogosDeTeste(),
    });

    expect(problemas).toEqual([]);
  });

  it('exigência que não decide o resultado segue sem norma', () => {
    const problemas = problemasDoCronograma({
      fases: [faseDeAvaliacao],
      etapas: [],
      exigencias: [exigenciaDeclarada({ nome: 'Foto 3x4', decideResultado: false })],
      catalogos: catalogosDeTeste(),
    });

    expect(problemas).not.toContainEqual(expect.stringContaining('norma'));
  });
});

describe('norma pendente em mais de uma exigência', () => {
  const pendente = (parcial: Parameters<typeof exigenciaDeclarada>[0]) =>
    exigenciaDeclarada({ decideResultado: true, normaResolvida: false, ...parcial });

  const mensagemDe = (exigencias: Parameters<typeof exigenciaDeclarada>[0][]) =>
    problemasDoCronograma({
      fases: [faseDeAvaliacao],
      etapas: [],
      exigencias: exigencias.map(pendente),
      catalogos: catalogosDeTeste(),
    }).find((problema) => problema.includes('norma'));

  it('distingue o mesmo documento em fases diferentes pelo nome da fase', () => {
    const mensagem = mensagemDe([
      { nome: 'RG', faseNome: 'Inscrição' },
      { nome: 'RG', faseNome: 'Habilitação' },
    ]);

    expect(mensagem).toContain('"RG" da fase "Inscrição"; "RG" da fase "Habilitação"');
  });

  it('distingue o mesmo documento na mesma fase pela posição que a lista da fase mostra', () => {
    const mensagem = mensagemDe([
      { nome: 'RG', faseNome: 'Habilitação', posicaoNaFase: ' (1º de 2)' },
      { nome: 'RG', faseNome: 'Habilitação', posicaoNaFase: ' (2º de 2)' },
    ]);

    expect(mensagem).toContain('"RG (1º de 2)" da fase "Habilitação"');
    expect(mensagem).toContain('"RG (2º de 2)" da fase "Habilitação"');
  });

  it('diz a fase também quando só uma exigência está pendente', () => {
    expect(mensagemDe([{ nome: 'RG', faseNome: 'Inscrição' }])).toContain(
      'A exigência "RG" da fase "Inscrição" decide',
    );
  });
});
