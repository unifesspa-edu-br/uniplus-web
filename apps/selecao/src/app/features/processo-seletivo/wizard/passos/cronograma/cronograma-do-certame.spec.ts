import { describe, expect, it } from 'vitest';
import { recurso } from '../fase/configuracao-da-fase.testing';
import { type EtapaPontuada, type FaseDoCronograma } from '../../processo-seletivo.models';
import {
  problemasDe,
  tipoFase,
  fase,
  etapa,
  PRELIMINAR,
  DEFINITIVO,
  AVALIACAO,
  RESULTADO,
  catalogoDeFases,
  etapaValida,
  faseDeAvaliacao,
  aresta,
  ORIGEM_NA_EXECUCAO,
} from './cronograma-do-certame.testing';

describe('o que impede gravar o cronograma', () => {
  it('cronograma sem nenhuma fase é o único problema relatado', () => {
    expect(problemasDe([], [], catalogoDeFases, [])).toEqual([
      'O cronograma precisa de ao menos uma fase.',
    ]);
  });

  /**
   * A fase que agrupa etapas é recusada na hora se o processo não tiver etapa
   * alguma. Deixar o operador escolhê-la e descobrir isso na gravação é o
   * estado que este passo existe para evitar.
   */

  /**
   * O caminho oposto só seria recusado na publicação — tarde demais para quem
   * já saiu deste passo.
   */

  it('fase de data definida na execução que coleta inscrição exige a janela', () => {
    const inscricao = tipoFase({
      id: 'id-inscricao',
      codigo: 'COLETA_INSCRICAO',
      nome: 'Inscrição',
      origemData: {
        codigo: 'NA_EXECUCAO' as ReturnType<typeof tipoFase>['origemData']['codigo'],
        rotulo: 'Na execução',
      },
      coletaInscricao: true,
    });
    const semJanela = fase({ tipoFaseId: inscricao.id, codigo: 'COLETA_INSCRICAO' });

    const problemas = problemasDe([semJanela], [], new Map([[inscricao.id, inscricao]]), []);

    expect(problemas).toContainEqual('A fase Inscrição precisa de data e hora de início.');
  });

  it('fase com janela própria e sem definitivo exige o início, e o Fim só na publicação', () => {
    const semJanela = fase({ tipoFaseId: AVALIACAO.id, codigo: 'AVALIACAO' });

    const problemas = problemasDe([semJanela], [etapaValida], catalogoDeFases, []);

    expect(problemas).toContainEqual('A fase Avaliação precisa de data e hora de início.');
  });

  it('grava como rascunho a fase com período obrigatório, início preenchido e Fim vazio', () => {
    const semFim = { ...faseDeAvaliacao, fim: null };

    expect(problemasDe([semFim], [etapaValida], catalogoDeFases, [])).toEqual([]);
  });

  it('fase com janela própria e definitivo exige data e hora de início e de fim', () => {
    const semJanela = fase({
      tipoFaseId: AVALIACAO.id,
      codigo: 'AVALIACAO',
      produtos: [DEFINITIVO],
    });

    const problemas = problemasDe([semJanela], [etapaValida], catalogoDeFases, []);

    expect(problemas).toContainEqual('A fase Avaliação precisa de data e hora de início e de fim.');
  });

  it('deixa a API recusar o fim anterior ao início', () => {
    const invertida = fase({
      tipoFaseId: AVALIACAO.id,
      codigo: 'AVALIACAO',
      inicio: '2026-03-10T08:00:00-03:00',
      fim: '2026-03-01T08:00:00-03:00',
    });

    const problemas = problemasDe([invertida], [etapaValida], catalogoDeFases, []);

    expect(problemas).toEqual([]);
  });

  /**
   * Sem nenhuma etapa compondo a nota, o divisor da média seria zero — e a
   * recusa do servidor fala de nota final, não da etapa que ficou sem peso.
   */

  /**
   * O servidor confere o caráter declarado contra o que o tipo admite no cadastro. Sem espelhar
   * isso, a tela deixaria gravar para receber uma recusa que a pessoa não pediu — e o caso
   * acontece sem ninguém errar nada: basta o cadastro estreitar o tipo depois.
   */

  /**
   * A publicação recusa exigência que decide o resultado sem norma resolvida. Descobrir isso
   * só no último passo custa o certame inteiro montado.
   */

  /**
   * O cronograma confere cada exigência declarada: a fase dela precisa estar no cronograma e ela
   * precisa alcançar ao menos uma modalidade ofertada.
   */

  /**
   * Texto que não converte vira `null` no comando, e `null` é o valor legítimo
   * de "não declarado": sem conferir, o campo malformado grava com sucesso e
   * apaga o que estava lá, sem nada dizer.
   */

  /**
   * Zero converte, então nem a conferência de forma nem a agregada o pegam: com
   * outra etapa compondo a nota, a gravação sairia para o domínio recusar por
   * causa da que ficou zerada.
   */

  it('recusa tipo de fase repetido com a mensagem exata', () => {
    expect(
      problemasDe([faseDeAvaliacao, faseDeAvaliacao], [etapaValida], catalogoDeFases, []),
    ).toContain('Cada tipo de fase entra uma vez só no cronograma.');
  });

  it('cronograma coerente não relata problema', () => {
    expect(problemasDe([faseDeAvaliacao], [etapaValida], catalogoDeFases, [])).toEqual([]);
  });

  it('cobra a pergunta da instância superior em aberto de fase fora do catálogo', () => {
    const foraDoCatalogo = fase({
      tipoFaseId: 'id-fora-do-catalogo',
      codigo: 'FASE_DO_FUTURO',
      regraRecurso: recurso({ admiteInstanciaSuperior: null }),
    });

    const problemas = problemasDe([foraDoCatalogo], [etapaValida], catalogoDeFases, []);

    expect(problemas).toContain(
      'Na fase FASE_DO_FUTURO: Responda se o recurso admite instância superior. Corrija em Configuração por fase.',
    );
  });

  /**
   * A âncora não é editada neste passo, mas atravessa o formulário até a
   * gravação. Sem cobrá-la aqui, mexer numa data enviaria o cronograma inteiro
   * para ser recusado por um campo que a tela nem mostra.
   */
  it('cobra a publicação que ancora o prazo antes de deixar gravar', () => {
    const semAncora = fase({
      tipoFaseId: RESULTADO.id,
      codigo: 'RESULTADO_PRELIMINAR',
      produtos: [PRELIMINAR],
      regraRecurso: recurso({ atoAncoraCodigo: '' }),
    });

    const problemas = problemasDe([faseDeAvaliacao, semAncora], [etapaValida], catalogoDeFases, []);

    expect(problemas).toContain(
      'Na fase Resultado preliminar: Escolha a publicação preliminar de cuja divulgação corre o prazo de recurso. Corrija em Configuração por fase.',
    );
  });

  /**
   * A janela recursal da etapa. O prazo é obrigatório no comando e o mapeador converte o que
   * não casa para 0 — janela de prazo zero fecha no instante em que abre, e o servidor aceita.
   */
});

describe('o texto dos avisos de precedência', () => {
  const tipo = (id: string, codigo: string, nome: string) =>
    tipoFase({ id, codigo, nome, origemData: ORIGEM_NA_EXECUCAO });
  const catalogo = new Map([
    ['id-1', tipo('id-1', 'INSCRICAO', 'Inscrição')],
    ['id-2', tipo('id-2', 'HOMOLOGACAO_INSCRICOES', 'Homologação das inscrições')],
    ['id-3', tipo('id-3', 'RESULTADO', 'Resultado final')],
  ]);
  const inscricao = fase({ codigo: 'INSCRICAO', tipoFaseId: 'id-1', ordem: 1 });
  const homologacao = (parcial: Partial<FaseDoCronograma>) =>
    fase({ codigo: 'HOMOLOGACAO_INSCRICOES', tipoFaseId: 'id-2', ordem: 2, ...parcial });
  const resultado = fase({
    codigo: 'RESULTADO',
    tipoFaseId: 'id-3',
    ordem: 3,
    noMesmoMomentoDaAnterior: true,
  });

  it('diz que as duas fases estão no mesmo momento, pelo nome e sem falar de períodos', () => {
    const fases = [inscricao, homologacao({ noMesmoMomentoDaAnterior: true })];

    expect(problemasDe(fases, [], catalogo, [aresta({})])).toEqual([
      'A fase Inscrição vem antes da fase Homologação das inscrições no cadastro de precedência, e as duas estão marcadas para acontecer no mesmo momento. Retire a marca "No mesmo momento da anterior" que junta as duas ou separe-as na ordem do cronograma.',
    ]);
  });

  it('diz o mesmo quando as marcas em sequência juntam as duas fases com outra no meio', () => {
    const fases = [inscricao, homologacao({ noMesmoMomentoDaAnterior: true }), resultado];
    const ligacao = aresta({ antecessoraCodigo: 'INSCRICAO', sucessoraCodigo: 'RESULTADO' });

    expect(problemasDe(fases, [], catalogo, [ligacao])).toEqual([
      'A fase Inscrição vem antes da fase Resultado final no cadastro de precedência, e as duas estão marcadas para acontecer no mesmo momento. Retire a marca "No mesmo momento da anterior" que junta as duas ou separe-as na ordem do cronograma.',
    ]);
  });

  it('deixa de avisar quando a marca é retirada', () => {
    expect(problemasDe([inscricao, homologacao({})], [], catalogo, [aresta({})])).toEqual([]);
  });

  it('cita as fases pelo nome quando a ordem está trocada', () => {
    const fases = [homologacao({ ordem: 1 }), { ...inscricao, ordem: 2 }];

    expect(problemasDe(fases, [], catalogo, [aresta({})])).toEqual([
      'Inscrição precisa vir antes de Homologação das inscrições na linha do tempo.',
    ]);
  });

  it('cita as fases pelo nome quando os períodos se sobrepõem', () => {
    const fases = [
      { ...inscricao, inicio: '2026-03-01T00:00:00Z', fim: '2026-03-10T00:00:00Z' },
      homologacao({ inicio: '2026-03-05T00:00:00Z', fim: '2026-03-12T00:00:00Z' }),
    ];

    expect(problemasDe(fases, [], catalogo, [aresta({})])).toEqual([
      'Inscrição não pode se sobrepor a Homologação das inscrições: o cadastro exige que uma termine antes da outra começar.',
    ]);
  });

  it('não avisa de sobreposição quando o cadastro a permite', () => {
    const fases = [
      { ...inscricao, inicio: '2026-03-01T00:00:00Z', fim: '2026-03-10T00:00:00Z' },
      homologacao({ inicio: '2026-03-05T00:00:00Z', fim: '2026-03-12T00:00:00Z' }),
    ];

    expect(problemasDe(fases, [], catalogo, [aresta({ permiteSobreposicao: true })])).toEqual([]);
  });
});

describe('a janela própria da etapa', () => {
  const CATALOGO = new Map([
    [
      'id-aval',
      tipoFase({ id: 'id-aval', codigo: 'AVALIACAO', nome: 'Avaliação', agrupaEtapas: true }),
    ],
  ]);

  /** Fase de 10 a 20 de março, a janela contra a qual a etapa é conferida. */
  const avaliacao = fase({
    tipoFaseId: 'id-aval',
    codigo: 'AVALIACAO',
    inicio: '2027-03-10T08:00',
    fim: '2027-03-20T18:00',
  });

  const naAvaliacao = (inicio: string, fim: string, nome = 'Prova') =>
    etapa({ nome, faseCodigo: 'AVALIACAO', inicio, fim });

  const conferir = (e: EtapaPontuada, f: FaseDoCronograma = avaliacao) =>
    problemasDe([f], [e], CATALOGO, []);

  it('aceita a etapa inteiramente dentro da fase', () => {
    const problemas = conferir(naAvaliacao('2027-03-12T09:00', '2027-03-14T17:00'));

    expect(problemas.filter((p) => p.includes('Prova'))).toEqual([]);
  });

  /** Refinar não obriga a encolher: a etapa pode ocupar a fase inteira. */
  it('aceita a etapa que coincide com as bordas da fase', () => {
    const problemas = conferir(naAvaliacao('2027-03-10T08:00', '2027-03-20T18:00'));

    expect(problemas.filter((p) => p.includes('Prova'))).toEqual([]);
  });

  it('acusa a etapa cujo fim vem antes do próprio início', () => {
    const problemas = conferir(naAvaliacao('2027-03-14T17:00', '2027-03-12T09:00'));

    expect(problemas).toContain('Na etapa "Prova", o fim não pode vir antes do início.');
  });

  /** Com a janela invertida, comparar com a fase só somaria ruído ao mesmo defeito. */
  it('não soma a queixa de contenção quando a própria janela está invertida', () => {
    const problemas = conferir(naAvaliacao('2027-03-30T17:00', '2027-03-01T09:00'));

    expect(problemas.filter((p) => p.includes('Prova'))).toHaveLength(1);
  });

  it('acusa a etapa que começa antes da fase', () => {
    const problemas = conferir(naAvaliacao('2027-03-09T08:00', '2027-03-14T17:00'));

    expect(problemas).toContain(
      'A etapa "Prova" começa antes da fase Avaliação. A janela da etapa precisa caber na da fase.',
    );
  });

  it('acusa a etapa que termina depois da fase', () => {
    const problemas = conferir(naAvaliacao('2027-03-12T09:00', '2027-03-21T09:00'));

    expect(problemas).toContain(
      'A etapa "Prova" termina depois da fase Avaliação. A janela da etapa precisa caber na da fase.',
    );
  });

  it('acusa as duas pontas quando a etapa transborda dos dois lados', () => {
    const problemas = conferir(naAvaliacao('2027-03-09T08:00', '2027-03-21T09:00'));

    expect(problemas.filter((p) => p.includes('Prova'))).toHaveLength(2);
  });

  /** Em branco, a etapa acontece na janela da fase — é o que a dica do campo promete. */
  it('não confere nada quando a etapa não declara janela', () => {
    const problemas = conferir(naAvaliacao('', ''));

    expect(problemas.filter((p) => p.includes('Prova'))).toEqual([]);
  });

  it('confere a ponta declarada quando só uma das duas datas existe', () => {
    expect(conferir(naAvaliacao('2027-03-09T08:00', ''))).toContain(
      'A etapa "Prova" começa antes da fase Avaliação. A janela da etapa precisa caber na da fase.',
    );
    expect(conferir(naAvaliacao('', '2027-03-21T09:00'))).toContain(
      'A etapa "Prova" termina depois da fase Avaliação. A janela da etapa precisa caber na da fase.',
    );
  });

  /**
   * Fase sem janela não tem o que conter, e exigir data dela por causa da etapa inventaria uma
   * obrigação que o cadastro não faz. A coerência interna da etapa continua valendo.
   */
  it('tolera a etapa com janela própria quando a fase não declara a dela', () => {
    const semJanela = fase({
      tipoFaseId: 'id-aval',
      codigo: 'AVALIACAO',
      inicio: null,
      fim: null,
    });

    const problemas = conferir(naAvaliacao('2027-03-12T09:00', '2027-03-14T17:00'), semJanela);

    expect(problemas.filter((p) => p.includes('Prova'))).toEqual([]);
  });

  it('nomeia a etapa sem nome em vez de deixar a mensagem sem sujeito', () => {
    const problemas = conferir(naAvaliacao('2027-03-09T08:00', '2027-03-14T17:00', ''));

    expect(problemas).toContain(
      'A etapa sem nome começa antes da fase Avaliação. A janela da etapa precisa caber na da fase.',
    );
  });
});
