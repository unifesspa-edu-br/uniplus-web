import {
  ManifestacaoDeInteresseCodigo,
  SituacaoSemChamadaComPrazoCodigo,
} from '@uniplus/shared-data/selecao';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA } from '@uniplus/shared-core/http';
import {
  CURSO,
  CenarioDaManifestacao,
  PROCESSO,
  ROTA_DA_MANIFESTACAO,
  ROTA_DO_PROCESSO,
  chamada,
  comprovante,
  manifestacao,
} from './manifestacao-de-interesse.page.testing';

const PERDA = 'Quem não manifesta no prazo perde o direito de concorrer às vagas remanescentes.';

describe('manifestação de interesse: o que a página mostra', () => {
  it.each([
    ['AINDA_NAO_ABERTO', 'Prazo ainda não abriu', false],
    ['ABERTO', 'Prazo aberto', true],
    ['CONFIRMADA', 'Manifestação registrada', false],
    ['ENCERRADO', 'Prazo encerrado sem manifestação', false],
    ['JA_CONVOCADA', 'Já há convocação para você', false],
  ] as const)(
    'na situação %s escreve «%s» e só oferece a ação com o prazo aberto',
    async (codigo, titulo, comAcao) => {
      const cenario = await CenarioDaManifestacao.com(manifestacao([chamada(codigo)]));

      expect(cenario.texto()).toContain(`Situação: ${titulo}`);
      expect(cenario.botao('Manifestar interesse') !== null).toBe(comAcao);
      expect(cenario.texto()).toContain('até 12/02/2027 às 18:00:59 (horário de Belém)');
    },
  );

  it('explica, antes de qualquer confirmação, que não há garantia de vaga e o que perde quem não manifesta', async () => {
    const cenario = await CenarioDaManifestacao.com(manifestacao([chamada('ABERTO')]));

    expect(cenario.texto()).toContain('Manifestar interesse não garante vaga.');
    expect(cenario.texto()).toContain(PERDA);
    expect(cenario.texto()).toContain(PROCESSO.nome);
  });

  it('com o prazo encerrado explica a consequência', async () => {
    const cenario = await CenarioDaManifestacao.com(manifestacao([chamada('ENCERRADO')]));

    expect(cenario.texto()).toContain('Você perdeu o direito de concorrer às vagas remanescentes.');
  });

  it('à pessoa já convocada diz que não precisa confirmar e leva às inscrições', async () => {
    const cenario = await CenarioDaManifestacao.com(manifestacao([chamada('JA_CONVOCADA')]));

    expect(cenario.texto()).toContain('Você não precisa manifestar interesse.');
    const link = cenario.chamadas()[0].querySelector('a');
    expect(link?.getAttribute('href')).toBe('/inscricao');
  });

  it('com a manifestação prevista e sem prazo diz que ele será divulgado', async () => {
    const semPrazo = {
      codigo: SituacaoSemChamadaComPrazoCodigo.SEM_PRAZO_DEFINIDO,
      rotulo: 'Sem prazo',
    };
    const cenario = await CenarioDaManifestacao.com(
      manifestacao([], { situacaoSemChamada: semPrazo }),
    );

    expect(cenario.texto()).toContain('Ele será divulgado.');
    expect(cenario.botao('Manifestar interesse')).toBeNull();
  });

  it('sem previsão no processo não explica a manifestação nem oferece a ação', async () => {
    const naoPrevista = {
      codigo: SituacaoSemChamadaComPrazoCodigo.NAO_PREVISTA,
      rotulo: 'Não prevista',
    };
    const cenario = await CenarioDaManifestacao.com(
      manifestacao([], { situacaoSemChamada: naoPrevista }),
    );

    expect(cenario.texto().toLowerCase()).not.toContain('manifestação');
    expect(cenario.texto()).not.toContain('vagas remanescentes');
    expect(cenario.botao('Manifestar interesse')).toBeNull();
  });

  it('mostra o comprovante de cada chamada confirmada, com número, data e hora', async () => {
    const primeiraConfirmada = {
      ...chamada('CONFIRMADA', 1),
      inicio: '2026-01-10T11:00:00+00:00',
      fim: '2026-01-12T21:00:59+00:00',
      confirmacao: { ...comprovante(1), confirmadaEm: '2026-01-11T13:30:00+00:00' },
    };
    const segundaConfirmada = {
      ...chamada('CONFIRMADA', 2),
      inicio: '2026-02-10T11:00:00+00:00',
      fim: '2026-02-12T21:00:59+00:00',
      confirmacao: { ...comprovante(2), confirmadaEm: '2026-02-12T15:45:00+00:00' },
    };
    const cenario = await CenarioDaManifestacao.com(
      manifestacao([primeiraConfirmada, segundaConfirmada]),
    );

    const [primeira, segunda] = cenario.chamadas().map((item) => cenario.texto(item));
    expect(primeira).toContain('1ª chamada');
    expect(primeira).toContain('11/01/2026 às 10:30');
    expect(segunda).toContain('2ª chamada');
    expect(segunda).toContain('12/02/2026 às 12:45');
    expect(segunda).toContain('2027-000001');
    expect(segunda).toContain(CURSO);
  });

  it('consulta a página sem marcar a recusa como tratada na chamada', async () => {
    const cenario = await CenarioDaManifestacao.abrir();
    await cenario.responder(ROTA_DO_PROCESSO, PROCESSO);
    const pedido = cenario.api.expectOne(ROTA_DA_MANIFESTACAO);
    expect(pedido.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(false);
    pedido.flush(manifestacao([]));
    await cenario.propagar();
  });

  it('mostra que a confirmação única vale para as chamadas seguintes', async () => {
    const cenario = await CenarioDaManifestacao.com(manifestacao([chamada('CONFIRMADA', 1)]));
    expect(cenario.texto()).toContain('A confirmação vale para as chamadas seguintes.');
    expect(cenario.botao('Manifestar interesse')).toBeNull();
  });

  it('pede outra confirmação quando a chamada seguinte está aberta', async () => {
    const modo = {
      codigo: ManifestacaoDeInteresseCodigo.CONFIRMA_A_CADA_CHAMADA,
      rotulo: 'A cada chamada',
    };
    const cenario = await CenarioDaManifestacao.com(
      manifestacao([
        { ...chamada('CONFIRMADA', 1), manifestacaoDeInteresse: modo },
        { ...chamada('ABERTO', 2), manifestacaoDeInteresse: modo },
      ]),
    );
    expect(cenario.texto(cenario.chamadas()[0])).toContain('Manifestação registrada');
    expect(cenario.texto(cenario.chamadas()[1])).toContain(
      'A confirmação deve ser feita a cada chamada.',
    );
    expect(cenario.botao('Manifestar interesse', cenario.chamadas()[1])).not.toBeNull();
  });

  it('diz «Não informado», antes de confirmar e no comprovante, quando a API não traz o curso', async () => {
    const semCurso = {
      ...chamada('CONFIRMADA', 2),
      confirmacao: { ...comprovante(2), curso: null },
    };
    const cenario = await CenarioDaManifestacao.com(
      manifestacao([chamada('ABERTO'), semCurso], { curso: null }),
    );
    await cenario.clicar('Manifestar interesse', cenario.chamadas()[0]);

    const [primeira, segunda] = cenario.chamadas().map((item) => cenario.texto(item));
    expect(primeira).toContain('Curso: Não informado');
    expect(segunda).toContain('Não informado');
  });

  it.each([
    [401, 'uniplus.auth.unauthorized'],
    [403, 'uniplus.auth.forbidden'],
    [404, 'uniplus.selecao.manifestacao_de_interesse.prazo_nao_encontrado'],
  ])('mostra a recusa %i da consulta sem sugerir nova tentativa', async (status, codigo) => {
    const cenario = await CenarioDaManifestacao.abrir();
    await cenario.responder(ROTA_DO_PROCESSO, PROCESSO);
    const pedido = cenario.api.expectOne(ROTA_DA_MANIFESTACAO);
    await cenario.recusar(pedido, status, codigo, 'Orientação recebida da API.');

    expect(cenario.texto()).toContain('Orientação recebida da API.');
    expect(cenario.botao('Tentar novamente')).toBeNull();
  });

  it('com falha na consulta avisa e permite tentar de novo', async () => {
    const cenario = await CenarioDaManifestacao.abrir();
    await cenario.responder(ROTA_DO_PROCESSO, PROCESSO);
    await cenario.recusar(
      cenario.api.expectOne(ROTA_DA_MANIFESTACAO),
      429,
      'uniplus.selecao.banca.limite_de_consultas_excedido',
      'Aguarde antes de consultar.',
    );

    expect(cenario.texto()).toContain('Aguarde antes de consultar.');

    await cenario.clicar('Tentar novamente');
    await cenario.responder(ROTA_DA_MANIFESTACAO, manifestacao([chamada('ABERTO')]));

    expect(cenario.botao('Manifestar interesse')).not.toBeNull();
  });
});
