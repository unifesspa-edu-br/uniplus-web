import { TestBed } from '@angular/core/testing';
import {
  AVISO_DO_ENVIO_PENDENTE,
  MENSAGEM_SEM_RESPOSTA,
  TITULO_ENVIO_SEM_CONFIRMACAO,
  TITULO_SEM_RESPOSTA,
} from '@uniplus/shared-core/http';

import { BaseLegalDoFadaFormularioComponent } from './features/bases-legais-fada/base-legal-do-fada-formulario.component';
import { BaseLegalDoFadaStore } from './features/bases-legais-fada/base-legal-do-fada.store';
import { CampiStore } from './features/campi/campi.store';
import { CampusFormularioComponent } from './features/campi/campus-formulario.component';
import { CatalogoDeTiposDeInstrumento } from './features/bases-legais-fada/catalogo-de-tipos-de-instrumento';
import { CondicaoAtendimentoFormularioComponent } from './features/condicoes-atendimento/condicao-atendimento-formulario.component';
import { CondicoesAtendimentoStore } from './features/condicoes-atendimento/condicoes-atendimento.store';
import { CriacaoDeResolucao } from './features/pesos-enem/criacao-de-resolucao';
import { CursoFormularioComponent } from './features/cursos/curso-formulario.component';
import { CursosStore } from './features/cursos/cursos.store';
import { DetalheDaUnidade } from './features/unidades/detalhe-da-unidade';
import { EdicaoDaInstituicao } from './features/instituicao/edicao-da-instituicao';
import { EdicaoDasBasesLegais } from './features/bases-legais-fada/edicao-das-bases-legais';
import { EdicaoDasCondicoesAtendimento } from './features/condicoes-atendimento/edicao-das-condicoes-atendimento';
import { EdicaoDasOfertasCurso } from './features/ofertas-curso/edicao-das-ofertas-curso';
import { EdicaoDasPrecedencias } from './features/precedencias-fase/edicao-das-precedencias';
import { EdicaoDasReservasDemograficas } from './features/reserva-demografica/edicao-das-reservas-demograficas';
import { EdicaoDasTurmas } from './features/ofertas-curso/turmas-de-ingresso/edicao-das-turmas';
import { EdicaoDasUnidades } from './features/unidades/edicao-das-unidades';
import { EdicaoDosCampi } from './features/campi/edicao-dos-campi';
import { EdicaoDosCursos } from './features/cursos/edicao-dos-cursos';
import { EdicaoDosLocaisOferta } from './features/locais-oferta/edicao-dos-locais-oferta';
import { EdicaoDosMotivosDeDecisao } from './features/motivos-de-decisao/edicao-dos-motivos-de-decisao';
import { EdicaoDosRecursosAcessibilidade } from './features/recursos-acessibilidade/edicao-dos-recursos-acessibilidade';
import { EdicaoDosTiposAto } from './features/tipos-ato/edicao-dos-tipos-ato';
import { EdicaoDosTiposBanca } from './features/tipos-banca/edicao-dos-tipos-banca';
import { EdicaoDosTiposDeFase } from './features/tipos-de-fase/edicao-dos-tipos-de-fase';
import { EdicaoDosTiposDeficiencia } from './features/tipos-deficiencia/edicao-dos-tipos-deficiencia';
import { EdicaoDosTiposEtapa } from './features/tipos-etapa/edicao-dos-tipos-etapa';
import { EdicaoDosTiposProcesso } from './features/tipos-processo/edicao-dos-tipos-processo';
import { FasesDasPrecedenciasStore } from './features/precedencias-fase/fases-das-precedencias.store';
import { GravacaoDosPesosEnem } from './features/pesos-enem/gravacao-dos-pesos-enem';
import { GruposDoCurso } from './features/cursos/grupos-do-curso';
import { InstituicaoFormularioComponent } from './features/instituicao/instituicao-formulario.component';
import { InstituicaoStore } from './features/instituicao/instituicao.store';
import { LocaisOfertaStore } from './features/locais-oferta/locais-oferta.store';
import { LocalOfertaFormularioComponent } from './features/locais-oferta/local-oferta-formulario.component';
import { ModalidadeFormularioComponent } from './features/modalidades/modalidade-formulario.component';
import { MotivoDeDecisaoFormularioComponent } from './features/motivos-de-decisao/motivo-de-decisao-formulario.component';
import { MotivosDeDecisaoStore } from './features/motivos-de-decisao/motivos-de-decisao.store';
import { MunicipiosDaBaseLegal } from './features/bases-legais-fada/municipios-da-base-legal';
import { OfertaCursoFormularioComponent } from './features/ofertas-curso/oferta-curso-formulario.component';
import { OfertasCursoStore } from './features/ofertas-curso/ofertas-curso.store';
import { OfertasDoCursoStore } from './features/cursos/ofertas-do-curso.store';
import { OpcoesDaUnidadeSuperior } from './features/unidades/opcoes-da-unidade-superior';
import { PesosEnemFormularioComponent } from './features/pesos-enem/pesos-enem-formulario.component';
import { PesosEnemStore } from './features/pesos-enem/pesos-enem.store';
import { PrecedenciaFormularioComponent } from './features/precedencias-fase/precedencia-formulario.component';
import { PrecedenciasFaseStore } from './features/precedencias-fase/precedencias-fase.store';
import { RecursoAcessibilidadeFormularioComponent } from './features/recursos-acessibilidade/recurso-acessibilidade-formulario.component';
import { RecursosAcessibilidadeStore } from './features/recursos-acessibilidade/recursos-acessibilidade.store';
import { ReservaDemograficaFormularioComponent } from './features/reserva-demografica/reserva-demografica-formulario.component';
import { ReservaDemograficaStore } from './features/reserva-demografica/reserva-demografica.store';
import { TipoAtoFormularioComponent } from './features/tipos-ato/tipo-ato-formulario.component';
import { TipoBancaFormularioComponent } from './features/tipos-banca/tipo-banca-formulario.component';
import { TipoDeficienciaFormularioComponent } from './features/tipos-deficiencia/tipo-deficiencia-formulario.component';
import { TipoDocumentoFormularioComponent } from './features/tipos-documento/tipo-documento-formulario.component';
import { TipoEtapaFormularioComponent } from './features/tipos-etapa/tipo-etapa-formulario.component';
import { TipoFaseFormularioComponent } from './features/tipos-de-fase/tipo-fase-formulario.component';
import { TipoProcessoFormularioComponent } from './features/tipos-processo/tipo-processo-formulario.component';
import { TiposAtoStore } from './features/tipos-ato/tipos-ato.store';
import { TiposBancaStore } from './features/tipos-banca/tipos-banca.store';
import { TiposDeFaseStore } from './features/tipos-de-fase/tipos-de-fase.store';
import { TiposDeInstrumento } from './features/bases-legais-fada/tipos-de-instrumento';
import { TiposDeficienciaStore } from './features/tipos-deficiencia/tipos-deficiencia.store';
import { TiposEtapaStore } from './features/tipos-etapa/tipos-etapa.store';
import { TiposProcessoStore } from './features/tipos-processo/tipos-processo.store';
import { TurmaDeIngressoFormularioComponent } from './features/ofertas-curso/turmas-de-ingresso/turma-de-ingresso-formulario.component';
import { TurmasDeIngressoStore } from './features/ofertas-curso/turmas-de-ingresso/turmas-de-ingresso.store';
import { UnidadeFormularioComponent } from './features/unidades/unidade-formulario.component';
import { UnidadesStore } from './features/unidades/unidades.store';
import { VinculosDaOferta } from './features/ofertas-curso/vinculos-da-oferta';
import { criarFormularioDeModalidade } from './features/modalidades/modalidade-form';
import { criarFormularioDeTipoDocumento } from './features/tipos-documento/tipo-documento-form';
import { type Aviso, leitura, titulosDoAviso } from './titulo-do-aviso-do-envio.testing';

const RECUSA = 'Já existe um cadastro com este código.';
const SALVAR = 'Não foi possível salvar';

const AVISOS: readonly Aviso[] = [
  {
    componente: BaseLegalDoFadaFormularioComponent,
    titulo: SALVAR,
    servicos: [
      EdicaoDasBasesLegais,
      BaseLegalDoFadaStore,
      TiposDeInstrumento,
      CatalogoDeTiposDeInstrumento,
      MunicipiosDaBaseLegal,
    ],
    entradas: () => ({
      form: TestBed.inject(EdicaoDasBasesLegais).form,
      tipos: TestBed.inject(TiposDeInstrumento).formulario(),
      municipios: TestBed.inject(MunicipiosDaBaseLegal).campo(),
    }),
  },
  {
    componente: CampusFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDosCampi, CampiStore],
    entradas: () => ({ form: TestBed.inject(EdicaoDosCampi).form }),
  },
  {
    componente: CondicaoAtendimentoFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDasCondicoesAtendimento, CondicoesAtendimentoStore],
    entradas: () => ({ form: TestBed.inject(EdicaoDasCondicoesAtendimento).form }),
  },
  {
    componente: CursoFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDosCursos, CursosStore, OfertasDoCursoStore, GruposDoCurso],
    entradas: () => ({
      form: TestBed.inject(EdicaoDosCursos).form,
      grupos: TestBed.inject(GruposDoCurso).formulario(),
    }),
  },
  {
    componente: InstituicaoFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDaInstituicao, InstituicaoStore],
    entradas: () => ({
      form: TestBed.inject(EdicaoDaInstituicao).form,
      reitorias: [],
      leituraDasReitorias: leitura(),
    }),
  },
  {
    componente: LocalOfertaFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDosLocaisOferta, LocaisOfertaStore],
    entradas: () => ({
      form: TestBed.inject(EdicaoDosLocaisOferta).form,
      campi: [],
      leituraDosCampi: leitura(),
    }),
  },
  {
    componente: ModalidadeFormularioComponent,
    titulo: SALVAR,
    entradas: () => ({ form: criarFormularioDeModalidade(), conferencias: null }),
  },
  {
    componente: MotivoDeDecisaoFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDosMotivosDeDecisao, MotivosDeDecisaoStore],
    entradas: () => ({
      form: TestBed.inject(EdicaoDosMotivosDeDecisao).form,
      controleDoTipo: TestBed.inject(EdicaoDosMotivosDeDecisao).controleDoTipo,
      tipo: null,
      tipos: [],
      aguardandoReenvio: false,
      regra: TestBed.inject(EdicaoDosMotivosDeDecisao).regra(),
      opcoesDeSubclassificacao: [],
      vocabularioDaSubclassificacao: null,
      avisoDaSubclassificacao: null,
    }),
  },
  {
    componente: OfertaCursoFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDasOfertasCurso, OfertasCursoStore, VinculosDaOferta],
    entradas: () => ({
      form: TestBed.inject(EdicaoDasOfertasCurso).form,
      vinculos: TestBed.inject(EdicaoDasOfertasCurso).vinculosDoFormulario(),
      regras: TestBed.inject(EdicaoDasOfertasCurso).regras(),
    }),
  },
  {
    componente: TurmaDeIngressoFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDasTurmas, TurmasDeIngressoStore],
    entradas: () => ({ form: TestBed.inject(EdicaoDasTurmas).form, vagasAnuais: null }),
  },
  {
    componente: PesosEnemFormularioComponent,
    titulo: SALVAR,
    servicos: [CriacaoDeResolucao, PesosEnemStore, GravacaoDosPesosEnem],
    entradas: () => ({
      form: TestBed.inject(CriacaoDeResolucao).form,
      areas: [],
      estadoGrupos: new Map(),
    }),
  },
  {
    componente: PrecedenciaFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDasPrecedencias, PrecedenciasFaseStore, FasesDasPrecedenciasStore],
    entradas: () => ({
      form: TestBed.inject(EdicaoDasPrecedencias).form,
      opcoesDeFase: [],
      leituraDasFases: leitura(),
    }),
  },
  {
    componente: RecursoAcessibilidadeFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDosRecursosAcessibilidade, RecursosAcessibilidadeStore],
    entradas: () => ({ form: TestBed.inject(EdicaoDosRecursosAcessibilidade).form }),
  },
  {
    componente: ReservaDemograficaFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDasReservasDemograficas, ReservaDemograficaStore],
    entradas: () => ({ form: TestBed.inject(EdicaoDasReservasDemograficas).form }),
  },
  {
    componente: TipoAtoFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDosTiposAto, TiposAtoStore],
    entradas: () => ({ form: TestBed.inject(EdicaoDosTiposAto).form }),
  },
  {
    componente: TipoBancaFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDosTiposBanca, TiposBancaStore],
    entradas: () => ({ form: TestBed.inject(EdicaoDosTiposBanca).form, sugestoesFaseTipica: [] }),
  },
  {
    componente: TipoFaseFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDosTiposDeFase, TiposDeFaseStore],
    entradas: () => ({
      form: TestBed.inject(EdicaoDosTiposDeFase).form,
      leituraDasUnidades: leitura(),
      showGrupoAgrupa: false,
      ehFaseDeIsencao: false,
      unidadesParaEscolha: [],
    }),
  },
  {
    componente: TipoDeficienciaFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDosTiposDeficiencia, TiposDeficienciaStore],
    entradas: () => ({ form: TestBed.inject(EdicaoDosTiposDeficiencia).form }),
  },
  {
    componente: TipoDocumentoFormularioComponent,
    titulo: SALVAR,
    entradas: () => ({
      form: criarFormularioDeTipoDocumento(),
      leituraDasCategorias: leitura(),
      categorias: [],
      hipoteses: [],
      decisao: null,
      avisaNovaAprovacao: false,
    }),
  },
  {
    componente: TipoEtapaFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDosTiposEtapa, TiposEtapaStore],
    entradas: () => ({
      form: TestBed.inject(EdicaoDosTiposEtapa).form,
      conceitos: TestBed.inject(EdicaoDosTiposEtapa).conceitos,
    }),
  },
  {
    componente: TipoProcessoFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDosTiposProcesso, TiposProcessoStore],
    entradas: () => ({ form: TestBed.inject(EdicaoDosTiposProcesso).form }),
  },
  {
    componente: UnidadeFormularioComponent,
    titulo: SALVAR,
    servicos: [EdicaoDasUnidades, UnidadesStore, DetalheDaUnidade, OpcoesDaUnidadeSuperior],
    entradas: () => ({ form: TestBed.inject(EdicaoDasUnidades).form, tipoNaoReconhecido: null }),
  },
];

describe('título do aviso de um envio nos cadastros', () => {
  it.each(AVISOS)('$componente.name: sem resposta, não afirma a falha', (caso) => {
    expect(titulosDoAviso(caso, MENSAGEM_SEM_RESPOSTA)).toEqual([TITULO_SEM_RESPOSTA]);
  });

  it.each(AVISOS)('$componente.name: com recusa, mantém "$titulo"', (caso) => {
    expect(titulosDoAviso(caso, RECUSA)).toEqual([caso.titulo]);
  });

  it.each(AVISOS)('$componente.name: só o aviso, não afirma a recusa', (caso) => {
    expect(titulosDoAviso(caso, AVISO_DO_ENVIO_PENDENTE)).toEqual([TITULO_ENVIO_SEM_CONFIRMACAO]);
  });
});
