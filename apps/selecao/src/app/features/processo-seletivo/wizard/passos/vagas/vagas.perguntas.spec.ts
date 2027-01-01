import { EscopoDadoCodigo } from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { BlocoSistemaCodigo } from '@uniplus/shared-data/selecao';
import { faseDoServidor } from '../../shared/cronograma-do-servidor.testing';
import { PCD } from '../../shared/gatilho-de-exigencia.testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { ORGANIZACAO_BASE_PATH } from '@uniplus/shared-data/organizacao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import {
  OrigemCandidatosCodigo,
  SELECAO_BASE_PATH,
  TipoDeCampoCodigo,
  type FormularioDto,
} from '@uniplus/shared-data/selecao';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import {
  campoDoServidor,
  paginaDoServidor,
  formularioDoServidor,
} from '../../shared/formulario-do-servidor.testing';
import { GravacaoDosCamposPressupostos } from '../../shared/campos-pressupostos.service';
import { CatalogoDeDados } from '../cronograma/catalogos/catalogo-de-dados.service';
import { CatalogosDeDistribuicao } from './catalogos-de-distribuicao.service';
import { CatalogoDasRegrasDoPreenchimento } from '../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import {
  recusaComReferencia,
  REFERENCIA_DA_RECUSA_DE_TESTE,
} from '../../shared/gravacao/recusa-do-servidor.testing';
import { VagasPassoComponent } from './vagas.component';
import { regrasDoPreenchimento } from './regras-do-preenchimento.testing';
import {
  ACEITA_AS_OPCOES,
  BASE,
  LISTA_DE_CURSOS,
  MODALIDADE,
  MODALIDADES,
  OFERTA,
  OFERTAS,
  PROCESSO_ID,
  ROTA_DISTRIBUICAO,
  ROTA_SIMULACAO,
  SEGUNDA_MODALIDADE,
  ServicosDasVagas,
  declararUmaOpcaoJaGravada,
  distribuicao,
  servicosDe,
} from './vagas.testing';

let servicos: ServicosDasVagas;

describe('VagasPassoComponent — perguntas das modalidades ofertadas', () => {
  const ROTA_PROCESSO = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
  const ROTA_DERIVACAO = `${ROTA_PROCESSO}/regras-derivacao`;

  const QUEM_CONCORRE_PCD = [[{ dado: 'CONCORRER_PCD', operador: 'IGUAL', valor: true }]];

  let componente: VagasPassoComponent;
  let fixture: ComponentFixture<VagasPassoComponent>;
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VagasPassoComponent],
      providers: [
        ProcessoSeletivoStore,
        CadastroInicial,
        ReleituraDoSnapshot,
        GravacaoDoProcesso,
        CatalogoDeDados,
        GravacaoDosCamposPressupostos,
        CatalogosDeDistribuicao,
        CatalogoDasRegrasDoPreenchimento,
        { provide: PUBLICACOES_BASE_PATH, useValue: BASE },
        provideHttpClient(withInterceptors([apiResultInterceptor, ACEITA_AS_OPCOES])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        { provide: ORGANIZACAO_BASE_PATH, useValue: BASE },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VagasPassoComponent);
    componente = fixture.componentInstance;
    servicos = servicosDe(fixture);
    store = TestBed.inject(ProcessoSeletivoStore);
    declararUmaOpcaoJaGravada(store);
    controller = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
    for (const requisicao of controller.match(() => true)) {
      const url = requisicao.request.url;
      if (url.includes('ofertas-curso')) requisicao.flush(OFERTAS);
      else if (url.includes('cursos')) requisicao.flush(LISTA_DE_CURSOS);
      else if (url.includes('modalidades')) requisicao.flush(MODALIDADES);
      else if (url.includes('regras-catalogo')) {
        const oferta = {
          ...distribuicao(OFERTA),
          modalidades: [
            { id: MODALIDADE, codigo: 'AC', nome: '' },
            { id: SEGUNDA_MODALIDADE, codigo: 'AC_PCD', nome: '' },
          ],
        };
        requisicao.flush(
          regrasDoPreenchimento([oferta]).filter(
            (r) => r.tipo.codigo === requisicao.request.params.get('tipo'),
          ),
        );
      } else requisicao.flush([]);
    }
    fixture.detectChanges();

    store.processoSeletivoId.set(PROCESSO_ID);
    store.patchObjectSection('identificacao', {
      origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
    });
    store.patchObjectSection('vagas', {
      ofertas: [
        {
          ...distribuicao(OFERTA),
          modalidades: [
            { id: MODALIDADE, codigo: 'AC', nome: '' },
            { id: SEGUNDA_MODALIDADE, codigo: 'AC_PCD', nome: '' },
          ],
          quadro: [
            { modalidadeId: MODALIDADE, quantidade: '2' },
            { modalidadeId: SEGUNDA_MODALIDADE, quantidade: '1' },
          ],
        },
      ],
    });
    fixture.detectChanges();

    // O catálogo do cronograma já carregado: a seção das regras o pede ao aparecer.
    const catalogos = TestBed.inject(CatalogoDeDados);
    catalogos.carregar();
    for (const requisicao of controller.match(() => true)) requisicao.flush([]);
    catalogos.dados.set([
      {
        ...PCD,
        escopo: codigoComRotulo(EscopoDadoCodigo.CANDIDATO, 'Candidato'),
        codigo: 'CONCORRER_PCD',
        nome: 'Concorrer na reserva para pessoa com deficiência',
        binding: 'CAMPO_FORMULARIO:CONCORRER_PCD',
      },
    ]);
    catalogos.carregando.set(false);

    servicos.simulacao.simular();
    controller.expectOne(ROTA_SIMULACAO).flush([
      {
        ofertaCursoOrigemId: OFERTA,
        quadro: [
          { modalidadeOrigemId: MODALIDADE, modalidadeCodigo: 'AC', quantidade: 2 },
          { modalidadeOrigemId: SEGUNDA_MODALIDADE, modalidadeCodigo: 'AC_PCD', quantidade: 1 },
        ],
        totalDeVagasDoEdital: 43,
        conferenciaDaReservaLegal: null,
        ajusteDoQuadroFixado: null,
      },
    ]);
  });

  afterEach(() => controller.verify());

  const proximoPasso = () => new Promise((resolve) => setTimeout(resolve, 0));

  const FASE_DE_INSCRICAO = faseDoServidor({
    id: 'F-INSCRICAO',
    codigo: 'INSCRICAO',
    tipoFase: { coletaInscricao: true },
  });
  const ROTA_INSCRICAO = `${BASE}/api/selecao/admin/processos-seletivos/${PROCESSO_ID}/formularios/INSCRICAO`;

  /** O formulário de inscrição gravado, com a seção dos dados básicos que a api acrescenta. */
  function formularioDeInscricao(coletados: readonly string[]): FormularioDto {
    return formularioDoServidor({
      faseId: FASE_DE_INSCRICAO.id,
      paginas: [
        paginaDoServidor('DADOS_BASICOS', 0),
        paginaDoServidor('REVISAO_E_ACEITE', 1, BlocoSistemaCodigo.REVISAO_E_ACEITE),
      ],
      coleta: {
        itens: coletados.map((codigo, ordem) =>
          campoDoServidor(codigo, ordem, 'DADOS_BASICOS', TipoDeCampoCodigo.SIM_OU_NAO),
        ),
        grupos: [],
      },
    });
  }

  /** O processo como o servidor o devolve depois de gravar o quadro, com as regras congeladas. */
  function processoGravado(
    inscricao: {
      readonly formularios: readonly FormularioDto[];
      readonly cronogramaFases: readonly unknown[];
    } = {
      formularios: [formularioDeInscricao(['NOME', 'CONCORRER_PCD'])],
      cronogramaFases: [FASE_DE_INSCRICAO],
    },
  ): Record<string, unknown> {
    return {
      id: PROCESSO_ID,
      distribuicaoVagas: [
        {
          modalidades: [
            {
              codigo: 'AC',
              nome: 'Ampla concorrência',
              descricao: null,
              regraDeAplicabilidade: [],
            },
            {
              codigo: 'AC_PCD',
              nome: 'Pessoa com deficiência',
              descricao: null,
              regraDeAplicabilidade: QUEM_CONCORRE_PCD,
            },
          ],
        },
      ],
      regrasDerivacao: [],
      ...inscricao,
    };
  }

  /** Grava o quadro e responde o processo relido; o resto da gravação fica com o teste. */
  async function gravarQuadro(processo: Record<string, unknown> = processoGravado()): Promise<{
    readonly gravacao: Promise<{
      valid: boolean;
      messages?: readonly string[];
      referenciaAoSuporte?: unknown;
    }>;
  }> {
    const gravacao = componente.persistir();
    controller.expectOne(ROTA_DISTRIBUICAO).flush(null, { status: 204, statusText: 'No Content' });
    await proximoPasso();
    controller
      .expectOne(`${ROTA_PROCESSO}/preenchimento-das-vagas`)
      .flush(null, { status: 204, statusText: 'No Content' });
    await proximoPasso();
    controller.expectOne(ROTA_PROCESSO).flush(processo);
    await proximoPasso();
    return { gravacao };
  }

  it('põe no formulário de inscrição a pergunta que a regra congelada cita, sem gravar derivação', async () => {
    const { gravacao } = await gravarQuadro(
      processoGravado({
        formularios: [formularioDeInscricao(['NOME'])],
        cronogramaFases: [FASE_DE_INSCRICAO],
      }),
    );

    // A pergunta entra na seção dos outros dados, que o cabeçalho do formulário cria antes dos itens.
    const cabecalho = controller.expectOne((r) => r.method === 'PUT' && r.url === ROTA_INSCRICAO);
    expect(cabecalho.request.body.paginas.map((e: { codigo: string }) => e.codigo)).toContain(
      'OUTROS_DADOS_EXIGIDOS',
    );
    cabecalho.flush(null, { status: 204, statusText: 'No Content' });
    await proximoPasso();

    const itens = controller.expectOne(
      (r) => r.method === 'PUT' && r.url === `${ROTA_INSCRICAO}/itens`,
    );
    // A seção dos dados básicos é da api e não vai no envio.
    expect(itens.request.body.itens.map((item: { dadoCodigo: string }) => item.dadoCodigo)).toEqual(
      ['CONCORRER_PCD'],
    );
    itens.flush(null, { status: 204, statusText: 'No Content' });
    await proximoPasso();
    controller.match((r) => r.method === 'GET' && r.url === ROTA_PROCESSO);

    await expect(gravacao).resolves.toEqual({ valid: true });
    controller.expectNone((r) => r.url.startsWith(ROTA_DERIVACAO));
  });

  it('não grava nada além do quadro quando o formulário já coleta o que as regras citam', async () => {
    const { gravacao } = await gravarQuadro();

    await expect(gravacao).resolves.toEqual({ valid: true });
    controller.expectNone((r) => r.method === 'PUT');
  });

  it('sem fase de inscrição, aceita a gravação e deixa as perguntas para o cronograma', async () => {
    const { gravacao } = await gravarQuadro(
      processoGravado({ formularios: [], cronogramaFases: [] }),
    );

    await expect(gravacao).resolves.toEqual({ valid: true });
    controller.expectNone((r) => r.method === 'PUT');
  });

  it('recusa e pede o catálogo de dados de novo quando ele falhou', async () => {
    const catalogos = TestBed.inject(CatalogoDeDados);
    catalogos.dados.set([]);
    catalogos.erro.set('Não foi possível carregar os catálogos.');
    const carregar = vi.spyOn(catalogos, 'carregar');

    const { gravacao } = await gravarQuadro(
      processoGravado({
        formularios: [formularioDeInscricao(['NOME'])],
        cronogramaFases: [FASE_DE_INSCRICAO],
      }),
    );

    const resultado = await gravacao;
    expect(resultado.valid).toBe(false);
    expect(resultado.messages?.[0]).toContain('Grave de novo em instantes');
    expect(carregar).toHaveBeenCalled();
    controller.expectNone((r) => r.method === 'PUT');
  });

  it('com a Revisão aberta, pede ao suporte o passo Vagas, que é o que grava', async () => {
    TestBed.inject(CatalogoDeDados).dados.set([]);
    store.passoAtual.set(store.labels.indexOf('Revisão e publicação'));

    const { gravacao } = await gravarQuadro(
      processoGravado({
        formularios: [formularioDeInscricao(['NOME'])],
        cronogramaFases: [FASE_DE_INSCRICAO],
      }),
    );

    const resultado = await gravacao;
    expect(resultado.valid).toBe(false);
    expect(resultado.messages?.[0]).toContain('passo 4 — Vagas, código CONCORRER_PCD');
    controller.expectNone((r) => r.method === 'PUT');
  });

  it('leva ao suporte a referência da recusa do servidor ao pôr as perguntas no formulário', async () => {
    const { gravacao } = await gravarQuadro(
      processoGravado({
        formularios: [formularioDeInscricao(['NOME'])],
        cronogramaFases: [FASE_DE_INSCRICAO],
      }),
    );
    const recusa = recusaComReferencia(422, 'Formulário recusado.');
    controller
      .expectOne((r) => r.method === 'PUT' && r.url === ROTA_INSCRICAO)
      .flush(recusa.corpo, recusa.opcoes);

    const resultado = await gravacao;
    expect(resultado.valid).toBe(false);
    expect(resultado.messages?.[0]).toContain('A distribuição de vagas foi gravada.');
    expect(resultado).toMatchObject({ referenciaAoSuporte: REFERENCIA_DA_RECUSA_DE_TESTE });
  });

  it('no processo que importa o resultado, relê só para mostrar as regras, sem pôr perguntas', async () => {
    store.patchObjectSection('identificacao', {
      origemCandidatos: OrigemCandidatosCodigo.IMPORTACAO_EXTERNA,
    });

    const { gravacao } = await gravarQuadro(
      processoGravado({
        formularios: [formularioDeInscricao(['NOME'])],
        cronogramaFases: [FASE_DE_INSCRICAO],
      }),
    );

    await expect(gravacao).resolves.toEqual({ valid: true });
    controller.expectNone((r) => r.method === 'PUT');
    expect(store.oferta.regrasDasModalidades().map((modalidade) => modalidade.codigo)).toEqual([
      'AC',
      'AC_PCD',
    ]);
  });

  it('mostra, depois de gravar o quadro, quem concorre em cada modalidade pela regra congelada', async () => {
    const { gravacao } = await gravarQuadro();
    await expect(gravacao).resolves.toEqual({ valid: true });
    fixture.detectChanges();

    const secao = fixture.nativeElement.querySelector('sel-regras-das-modalidades') as HTMLElement;
    expect(secao.textContent).toContain('Quem concorre em cada modalidade');
    const linhas = [...secao.querySelectorAll('dl > div')].map((linha) =>
      [...linha.querySelectorAll('dt, dd')]
        .map((parte) => (parte.textContent ?? '').replace(/\s+/g, ' ').trim())
        .join(' | '),
    );
    expect(linhas).toEqual([
      'AC — Ampla concorrência | Todos os candidatos',
      'AC_PCD — Pessoa com deficiência | Concorrer na reserva para pessoa com deficiência é sim',
    ]);
  });
});
