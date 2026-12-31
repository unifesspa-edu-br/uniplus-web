import { type Signal, type Type, type WritableSignal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MENSAGEM_SEM_RESPOSTA, TITULO_SEM_RESPOSTA } from '@uniplus/shared-core/http';

import { provedoresDosCadastros } from './provedores-dos-cadastros.testing';
import { CatalogoDeTiposDeInstrumento } from './features/bases-legais-fada/catalogo-de-tipos-de-instrumento';
import { EdicaoDasBasesLegais } from './features/bases-legais-fada/edicao-das-bases-legais';
import { BaseLegalDoFadaStore } from './features/bases-legais-fada/base-legal-do-fada.store';
import { MunicipiosDaBaseLegal } from './features/bases-legais-fada/municipios-da-base-legal';
import { TiposDeInstrumento } from './features/bases-legais-fada/tipos-de-instrumento';
import { CalendariosStore } from './features/calendario-dias-uteis/calendarios.store';
import { EdicaoDosCalendarios } from './features/calendario-dias-uteis/edicao-dos-calendarios';
import { CampiStore } from './features/campi/campi.store';
import { EdicaoDosCampi } from './features/campi/edicao-dos-campi';
import { CondicoesAtendimentoStore } from './features/condicoes-atendimento/condicoes-atendimento.store';
import { EdicaoDasCondicoesAtendimento } from './features/condicoes-atendimento/edicao-das-condicoes-atendimento';
import { CursosStore } from './features/cursos/cursos.store';
import { EdicaoDosCursos } from './features/cursos/edicao-dos-cursos';
import { GruposDoCurso } from './features/cursos/grupos-do-curso';
import { OfertasDoCursoStore } from './features/cursos/ofertas-do-curso.store';
import { DadoEmEdicaoStore } from './features/dados-candidato/dado-em-edicao.store';
import { DadosCandidatoStore } from './features/dados-candidato/dados-candidato.store';
import { EdicaoDoDado } from './features/dados-candidato/edicao-do-dado';
import { EdicaoDosDados } from './features/dados-candidato/edicao-dos-dados';
import { EdicaoDaInstituicao } from './features/instituicao/edicao-da-instituicao';
import { InstituicaoStore } from './features/instituicao/instituicao.store';
import { ListasDeConferenciaStore } from './features/listas-de-conferencia/listas-de-conferencia.store';
import { SituacaoDasListas } from './features/listas-de-conferencia/situacao-das-listas';
import { EdicaoDosLocaisOferta } from './features/locais-oferta/edicao-dos-locais-oferta';
import { LocaisOfertaStore } from './features/locais-oferta/locais-oferta.store';
import { EdicaoDosMotivosDeDecisao } from './features/motivos-de-decisao/edicao-dos-motivos-de-decisao';
import { MotivosDeDecisaoStore } from './features/motivos-de-decisao/motivos-de-decisao.store';
import { EdicaoDasOfertasCurso } from './features/ofertas-curso/edicao-das-ofertas-curso';
import { OfertasCursoStore } from './features/ofertas-curso/ofertas-curso.store';
import { EdicaoDasTurmas } from './features/ofertas-curso/turmas-de-ingresso/edicao-das-turmas';
import { TurmasDeIngressoStore } from './features/ofertas-curso/turmas-de-ingresso/turmas-de-ingresso.store';
import { VinculosDaOferta } from './features/ofertas-curso/vinculos-da-oferta';
import { CriacaoDeResolucao } from './features/pesos-enem/criacao-de-resolucao';
import { EdicaoDosParametros } from './features/pesos-enem/edicao-dos-parametros';
import { GravacaoDosPesosEnem } from './features/pesos-enem/gravacao-dos-pesos-enem';
import { PesosEnemStore } from './features/pesos-enem/pesos-enem.store';
import { RemocaoDeResolucao } from './features/pesos-enem/remocao-de-resolucao';
import { EdicaoDasPrecedencias } from './features/precedencias-fase/edicao-das-precedencias';
import { FasesDasPrecedenciasStore } from './features/precedencias-fase/fases-das-precedencias.store';
import { PrecedenciasFaseStore } from './features/precedencias-fase/precedencias-fase.store';
import { AprovacaoDoCatalogo } from './shared/protecao-do-catalogo/aprovacao-do-catalogo';
import { EdicaoDosRecursosAcessibilidade } from './features/recursos-acessibilidade/edicao-dos-recursos-acessibilidade';
import { RecursosAcessibilidadeStore } from './features/recursos-acessibilidade/recursos-acessibilidade.store';
import { EdicaoDasReservasDemograficas } from './features/reserva-demografica/edicao-das-reservas-demograficas';
import { ReservaDemograficaStore } from './features/reserva-demografica/reserva-demografica.store';
import { EdicaoDosTermosConsentimento } from './features/termos-consentimento/edicao-dos-termos-consentimento';
import { TermoConsentimentoStore } from './features/termos-consentimento/termo-consentimento.store';
import { EdicaoDosTiposAto } from './features/tipos-ato/edicao-dos-tipos-ato';
import { TiposAtoStore } from './features/tipos-ato/tipos-ato.store';
import { EdicaoDosTiposBanca } from './features/tipos-banca/edicao-dos-tipos-banca';
import { TiposBancaStore } from './features/tipos-banca/tipos-banca.store';
import { EdicaoDosTiposDeFase } from './features/tipos-de-fase/edicao-dos-tipos-de-fase';
import { TiposDeFaseStore } from './features/tipos-de-fase/tipos-de-fase.store';
import { EdicaoDosTiposDeficiencia } from './features/tipos-deficiencia/edicao-dos-tipos-deficiencia';
import { TiposDeficienciaStore } from './features/tipos-deficiencia/tipos-deficiencia.store';
import { anuncioDaConfirmacao } from './features/tipos-documento/tipos-documento.mensagens';
import { EdicaoDosTiposEtapa } from './features/tipos-etapa/edicao-dos-tipos-etapa';
import { TiposEtapaStore } from './features/tipos-etapa/tipos-etapa.store';
import { EdicaoDosTiposProcesso } from './features/tipos-processo/edicao-dos-tipos-processo';
import { TiposProcessoStore } from './features/tipos-processo/tipos-processo.store';
import { DetalheDaUnidade } from './features/unidades/detalhe-da-unidade';
import { EdicaoDasUnidades } from './features/unidades/edicao-das-unidades';
import { OpcoesDaUnidadeSuperior } from './features/unidades/opcoes-da-unidade-superior';
import { UnidadesStore } from './features/unidades/unidades.store';

const RECUSA = 'O item está em uso.';

/** Uma confirmação em aberto, com a recusa dela, e o anúncio que a tela faz ao leitor. */
interface Anuncio {
  readonly nome: string;
  readonly servico: Type<object>;
  readonly dependencias: readonly Type<object>[];
  /** Os sinais que põem a confirmação em aberto. */
  readonly aberta: Readonly<Record<string, unknown>>;
  readonly erro: string;
  readonly anuncio: string;
  /** A frase de quando a API recusa. */
  readonly recusa: string;
  /** De que item se trata, mantido quando falta a resposta. */
  readonly assunto: string;
}

const linha = (
  servico: Type<object>,
  dependencias: readonly Type<object>[],
  [aberta, erro, anuncio]: readonly [Readonly<Record<string, unknown>>, string, string],
  [recusa, assunto]: readonly [string, string],
): Anuncio => ({
  nome: `${servico.name}.${anuncio}`,
  servico,
  dependencias,
  aberta,
  erro,
  anuncio,
  recusa,
  assunto,
});

const ANUNCIOS: readonly Anuncio[] = [
  linha(
    EdicaoDosCampi,
    [CampiStore],
    [{ campusParaRemover: { sigla: 'MAR' } }, 'erroDaRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover o campus MAR', 'campus MAR'],
  ),
  linha(
    EdicaoDasBasesLegais,
    [BaseLegalDoFadaStore, TiposDeInstrumento, CatalogoDeTiposDeInstrumento, MunicipiosDaBaseLegal],
    [{ baseParaRemover: { identificacao: 'Lei 1' } }, 'erroRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover a base legal Lei 1', 'base legal Lei 1'],
  ),
  linha(
    EdicaoDosCalendarios,
    [CalendariosStore],
    [{ paraRemover: { versaoDoCalendario: '2027' } }, 'erroRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover o calendário 2027', 'calendário 2027'],
  ),
  linha(
    EdicaoDasCondicoesAtendimento,
    [CondicoesAtendimentoStore],
    [{ condicaoParaRemover: { nome: 'Libras' } }, 'erroDaRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover a condição de atendimento Libras', 'condição de atendimento Libras'],
  ),
  linha(
    EdicaoDosCursos,
    [CursosStore, OfertasDoCursoStore, GruposDoCurso],
    [{ cursoParaRemover: { codigo: 'MED' } }, 'erroDaRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover o curso MED', 'curso MED'],
  ),
  linha(
    EdicaoDosDados,
    [DadosCandidatoStore, EdicaoDoDado, DadoEmEdicaoStore, AprovacaoDoCatalogo],
    [{ pedido: { dado: { codigo: 'RENDA' } } }, 'erroDaAtivacao', 'anuncioDaAtivacao'],
    ['Não foi possível concluir a ação sobre o dado RENDA', 'o dado RENDA'],
  ),
  linha(
    EdicaoDaInstituicao,
    [InstituicaoStore],
    [{ instituicaoParaRemover: { sigla: 'UFX' } }, 'erroDaRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover a instituição UFX', 'instituição UFX'],
  ),
  linha(
    SituacaoDasListas,
    [ListasDeConferenciaStore],
    [{ mudanca: { lista: { codigo: 'L1' } } }, 'erro', 'anuncioDaConfirmacao'],
    ['Não foi possível alterar a lista L1', 'lista L1'],
  ),
  linha(
    EdicaoDosLocaisOferta,
    [LocaisOfertaStore],
    [{ localParaRemover: { id: '1' } }, 'erroDaRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover o local de oferta', 'local de oferta'],
  ),
  linha(
    EdicaoDosMotivosDeDecisao,
    [MotivosDeDecisaoStore],
    [{ mudanca: { motivo: { codigo: 'M1' } } }, 'erroDaConfirmacao', 'anuncioDaConfirmacao'],
    ['Não foi possível alterar o motivo M1', 'motivo M1'],
  ),
  linha(
    EdicaoDasOfertasCurso,
    [OfertasCursoStore, VinculosDaOferta],
    [{ ofertaParaRemover: { id: '1' } }, 'erroDaRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover a oferta de curso', 'oferta de curso'],
  ),
  linha(
    EdicaoDasTurmas,
    [TurmasDeIngressoStore],
    [{ turmaParaRemover: { ordem: 1 } }, 'erroDaRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover a turma', 'turma'],
  ),
  linha(
    RemocaoDeResolucao,
    [PesosEnemStore, GravacaoDosPesosEnem, EdicaoDosParametros, CriacaoDeResolucao],
    [{ alvo: 'R1' }, 'erro', 'anuncio'],
    ['Não foi possível remover a resolução R1', 'resolução R1'],
  ),
  linha(
    EdicaoDasPrecedencias,
    [PrecedenciasFaseStore, FasesDasPrecedenciasStore],
    [{ precedenciaParaRemover: {} }, 'erroRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover a precedência', 'precedência'],
  ),
  linha(
    EdicaoDosRecursosAcessibilidade,
    [RecursosAcessibilidadeStore],
    [{ recursoParaRemover: { nome: 'Lupa' } }, 'erroDaRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover o recurso de acessibilidade Lupa', 'recurso de acessibilidade Lupa'],
  ),
  linha(
    EdicaoDasReservasDemograficas,
    [ReservaDemograficaStore],
    [{ referenciaParaRemover: { censoReferencia: '2022' } }, 'erroDaRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover a referência do Censo 2022', 'referência do Censo 2022'],
  ),
  linha(
    EdicaoDosTiposAto,
    [TiposAtoStore],
    [
      { atoParaRemover: { codigo: 'EDITAL', vigenciaInicio: '2027-01-01' } },
      'erroRemocao',
      'anuncioDaRemocao',
    ],
    [
      'Não foi possível remover a vigência EDITAL iniciada em 01/01/2027',
      'vigência EDITAL iniciada em 01/01/2027',
    ],
  ),
  linha(
    EdicaoDosTiposBanca,
    [TiposBancaStore],
    [{ bancaParaRemover: { codigo: { codigo: 'B1' } } }, 'erroRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover o tipo de banca B1', 'tipo de banca B1'],
  ),
  linha(
    EdicaoDosTiposDeFase,
    [TiposDeFaseStore],
    [{ faseParaRemover: { codigo: 'F1' } }, 'erroRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover o tipo de fase F1', 'tipo de fase F1'],
  ),
  linha(
    EdicaoDosTiposDeficiencia,
    [TiposDeficienciaStore],
    [{ tipoParaRemover: { nome: 'Visual' } }, 'erroDaRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover o tipo de deficiência Visual', 'tipo de deficiência Visual'],
  ),
  linha(
    EdicaoDosTiposEtapa,
    [TiposEtapaStore],
    [{ tipoParaRemover: { codigo: 'E1' } }, 'erroRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover o tipo de etapa E1', 'tipo de etapa E1'],
  ),
  linha(
    EdicaoDosTiposProcesso,
    [TiposProcessoStore],
    [{ tipoParaRemover: { codigo: 'PS' } }, 'erroRemocao', 'anuncioDaRemocao'],
    ['Não foi possível desativar o tipo de processo PS', 'tipo de processo PS'],
  ),
  linha(
    EdicaoDasUnidades,
    [UnidadesStore, DetalheDaUnidade, OpcoesDaUnidadeSuperior],
    [{ unidadeParaRemover: { sigla: 'ICE' } }, 'erroDaRemocao', 'anuncioDaRemocao'],
    ['Não foi possível remover a unidade ICE', 'unidade ICE'],
  ),
];

type Sinais = Record<string, WritableSignal<unknown>>;

function anunciar(caso: Anuncio, texto: string): string {
  TestBed.configureTestingModule({
    providers: [...provedoresDosCadastros(), caso.servico, ...caso.dependencias],
  });
  const servico = TestBed.inject(caso.servico) as unknown as Sinais;
  for (const [nome, valor] of Object.entries(caso.aberta)) servico[nome].set(valor);
  servico[caso.erro].set(texto);
  return (servico[caso.anuncio] as Signal<string>)();
}

/** A turma, a precedência, a vigência e a oferta têm o nome montado de vários campos. */
const semNome = (frase: string, anunciado: string): boolean => anunciado.startsWith(frase);

describe('anúncio da falha de um envio', () => {
  it.each(ANUNCIOS)('$nome: sem resposta, não afirma a falha', (caso) => {
    const anunciado = anunciar(caso, MENSAGEM_SEM_RESPOSTA);

    expect(semNome(`${TITULO_SEM_RESPOSTA} (${caso.assunto}`, anunciado)).toBe(true);
    expect(anunciado.endsWith(`). ${MENSAGEM_SEM_RESPOSTA}`)).toBe(true);
  });

  it.each(ANUNCIOS)('$nome: com recusa, diz o que não foi feito', (caso) => {
    const anunciado = anunciar(caso, RECUSA);

    expect(semNome(caso.recusa, anunciado)).toBe(true);
    expect(anunciado.endsWith(`. ${RECUSA}`)).toBe(true);
  });

  it.each([
    [MENSAGEM_SEM_RESPOSTA, `${TITULO_SEM_RESPOSTA} (`],
    [RECUSA, 'Não foi possível remover '],
  ])('tipos de documento: "%s"', (texto, abertura) => {
    const tipo = { codigo: 'RG', nome: 'RG' } as Parameters<typeof anuncioDaConfirmacao>[0];

    expect(anuncioDaConfirmacao(tipo, texto, 'remover').startsWith(abertura)).toBe(true);
  });

  it('termos de consentimento: sem resposta não afirma a falha, e a recusa mantém a frase', () => {
    const termo = signal({ nome: 'Uso', versoes: [] });
    TestBed.configureTestingModule({
      providers: [
        ...provedoresDosCadastros(),
        EdicaoDosTermosConsentimento,
        { provide: TermoConsentimentoStore, useValue: { termo, carregando: signal(false) } },
      ],
    });
    const servico = TestBed.inject(EdicaoDosTermosConsentimento);
    servico.confirmRemoverAberto.set(true);

    servico.acaoErro.set(MENSAGEM_SEM_RESPOSTA);
    expect(servico.anuncioDaRemocao()).toBe(
      `${TITULO_SEM_RESPOSTA} (termo Uso). ${MENSAGEM_SEM_RESPOSTA}`,
    );
    servico.acaoErro.set(RECUSA);
    expect(servico.anuncioDaRemocao()).toBe(`Não foi possível remover o termo Uso. ${RECUSA}`);
  });
});
