import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ErrorHandler, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiFailure, apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  type FormularioApresentadoDoProcessoDto,
  type InscricaoDto,
  SELECAO_BASE_PATH,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/selecao';
import type { AlteracoesDosArquivos } from '@uniplus/shared-inscricao/formulario';
import { LEITURA_DE_MUNICIPIO_POR_CODIGO, NomesDeMunicipios } from '@uniplus/shared-ui/components';

import { AvaliacaoDaInscricaoEstado } from './avaliacao-da-inscricao.estado';
import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  campoColetado,
  comCampoColetado,
} from './inscricao-do-candidato.testing';
import { inscricao } from './inscricao-do-candidato.page.testing';
import { provedorDaLista } from './minhas-inscricoes.testing';
import { InscricaoDoCandidatoService } from './inscricao-do-candidato.service';
import { LeituraDaInscricao } from './leitura-da-inscricao';

const PROCESSO = '0199e000-0000-7000-8000-0000000000d1';

const oferta = (id: string, cursoNome: string) => ({
  ofertaCursoOrigemId: id,
  nome: cursoNome,
  cidadeDoLocalDeOferta: 'Marabá',
  regimeDeTurno: 'REGULAR',
  cursoNome,
  cursoGrau: 'Bacharelado',
  unidadeOfertanteNome: 'Campus Marabá',
  turnos: [],
});

const COM_NATURALIDADE: FormularioApresentadoDoProcessoDto = {
  ...comCampoColetado(
    comCampoColetado(
      FORMULARIO_DE_INSCRICAO_MOCK,
      campoColetado('NATURALIDADE', 'Naturalidade', TipoDeCampoCodigo.MUNICIPIO, { ordem: 4 }),
    ),
    campoColetado('DESEJA_NOME_SOCIAL', 'Deseja usar nome social', TipoDeCampoCodigo.SIM_OU_NAO, {
      ordem: 5,
    }),
  ),
  dependenciasDaAvaliacao: { dados: ['NOME'], grupos: [] },
};

describe('LeituraDaInscricao: a carga que a tela adota', () => {
  const iniciar = vi.fn();
  const iniciarAAvaliacao = vi.fn();
  const carregarNomes = vi.fn();
  const lerMunicipio = vi.fn();
  const tratarErro = vi.fn();
  const conta = signal<Record<string, string | undefined>>({ cpf: '69959836371' });
  let leitura: LeituraDaInscricao;
  let alteracoesNaPagina: AlteracoesDosArquivos;

  beforeEach(() => {
    vi.resetAllMocks();
    conta.set({ cpf: '69959836371' });
    alteracoesNaPagina = new Map();
    TestBed.configureTestingModule({
      providers: [
        provedorDaLista(() => inscricao()),
        LeituraDaInscricao,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://api.teste' },
        { provide: InscricaoDoCandidatoService, useValue: { iniciar } },
        { provide: UserContextService, useValue: { user: conta } },
        {
          provide: AvaliacaoDaInscricaoEstado,
          useValue: {
            iniciar: iniciarAAvaliacao,
            situacaoNoPedido: () => ({ revisao: 0, alteracoes: alteracoesNaPagina }),
          },
        },
        { provide: NomesDeMunicipios, useValue: { carregar: carregarNomes } },
        { provide: LEITURA_DE_MUNICIPIO_POR_CODIGO, useValue: lerMunicipio },
        { provide: ErrorHandler, useValue: { handleError: tratarErro } },
      ],
    });
    leitura = TestBed.inject(LeituraDaInscricao);
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function carregarCom(
    iniciada: InscricaoDto,
    formularios: readonly FormularioApresentadoDoProcessoDto[] | null = [COM_NATURALIDADE],
  ): Promise<void> {
    iniciar.mockReturnValue(of(apiOk(iniciada, 200, new HttpHeaders())));
    leitura.carregar(PROCESSO);
    TestBed.tick();
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.url.endsWith('/inscricao/formularios'))
      .flush(formularios);
    await Promise.resolve();
    TestBed.tick();
  }

  it('informa à avaliação as alterações de arquivo feitas até a inscrição ser pedida', async () => {
    const noPedido: AlteracoesDosArquivos = new Map([['a1', { tipo: 'CONFIRMADO' }]]);
    alteracoesNaPagina = noPedido;
    iniciar.mockImplementation(() => {
      queueMicrotask(() => (alteracoesNaPagina = new Map()));
      return of(apiOk(inscricao(), 200, new HttpHeaders()));
    });
    leitura.carregar(PROCESSO);
    await Promise.resolve();
    TestBed.tick();
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.url.endsWith('/inscricao/formularios'))
      .flush([COM_NATURALIDADE]);
    await Promise.resolve();
    TestBed.tick();

    const [inicio] = iniciarAAvaliacao.mock.lastCall ?? [];
    expect(inicio?.alteracoesConsideradas).toBe(noPedido);
  });

  it('guarda a inscrição e o formulário como chegaram, com as respostas gravadas como partida', async () => {
    const iniciada = inscricao({ respostas: { NOME: 'Fernanda' } });

    await carregarCom(iniciada);

    const carga = leitura.carregada();
    expect(carga?.inscricao).toEqual(iniciada);
    expect(carga?.formularios.map((f) => f.formulario)).toEqual([COM_NATURALIDADE]);
    expect(carga?.inicial.respostas).toEqual({ NOME: 'Fernanda' });
    expect(leitura.inscricao()).toEqual(iniciada);
    expect(leitura.estado()).toBe('pronto');
  });

  it('atualiza a base após adotar a inscrição sem reiniciar a partida da tela', async () => {
    await carregarCom(inscricao());
    const partida = leitura.carregada()?.formularios[0].inicial;
    const gravada = inscricao({
      respostas: { NOME: 'Gravado' },
      grupos: { FAMILIA: [{ id: 'um', respostas: { RENDA: 2 } }] },
      aceites: [
        { formularioCodigo: 'INSCRICAO', codigo: 'VERACIDADE', versaoId: 'v1', hashVersao: 'h1' },
      ],
      ofertaCursoId: 'curso-gravado',
    });
    leitura.adotar(gravada);
    expect(leitura.carregada()?.formularios[0].inicial).toBe(partida);
    expect(leitura.baseDaComparacao()?.formularios[0].gravado.respostas?.['NOME']).toBe('Gravado');
    expect(leitura.baseDaComparacao()?.formularios[0].termosGravados).toContain('VERACIDADE');
    expect(leitura.baseDaComparacao()?.inscricao.escolhasDeCurso.ofertaCursoId).toBe(
      'curso-gravado',
    );
    expect(leitura.baseDaComparacao()?.inscricao.formulario.grupos).toEqual(
      gravada.formulario.grupos,
    );
  });

  it('as ofertas são as da versão da inscrição, em ordem alfabética, e os aceites vêm por código', async () => {
    const iniciada = inscricao({
      ofertas: [oferta('oferta-2', 'Medicina'), oferta('oferta-1', 'Direito')],
      numeroDeOpcoesDeCurso: 2,
      aceites: [
        { formularioCodigo: 'INSCRICAO', codigo: 'VERACIDADE', versaoId: 'v1', hashVersao: 'h1' },
      ],
    });

    await carregarCom(iniciada);

    const carga = leitura.carregada();
    expect(carga?.ofertas.map((o) => o.id)).toEqual(['oferta-1', 'oferta-2']);
    expect(carga?.numeroDeOpcoes).toBe(2);
    expect(carga?.formularios[0].termosAceitos).toEqual(['VERACIDADE']);
  });

  it('o início recusado com duas causas mostra o título', () => {
    const corpo = { type: 'about:blank', title: 'Inscrição recusada', status: 422 };
    const causas = [
      { code: 'fora_do_periodo', message: 'As inscrições deste processo estão encerradas.' },
      { code: 'ja_inscrito', message: 'Você já tem inscrição neste processo.' },
    ];
    const problema = { ...corpo, code: 'uniplus.validacao', traceId: 't', errors: causas };
    iniciar.mockReturnValue(of(apiFailure(problema, 422, new HttpHeaders())));
    leitura.carregar(PROCESSO);

    expect(leitura.erroAoCarregar()).toBe('Inscrição recusada');
  });

  it('o início que falha no servidor (500) com causas mostra só o título', () => {
    const corpo = { type: 'about:blank', title: 'Falha ao iniciar a inscrição', status: 500 };
    const causas = [{ code: 'interno', message: 'Causa que não vai à tela.' }];
    const problema = { ...corpo, code: 'uniplus.teste', traceId: 't', errors: causas };
    iniciar.mockReturnValue(of(apiFailure(problema, 500, new HttpHeaders())));
    leitura.carregar(PROCESSO);

    expect(leitura.erroAoCarregar()).toBe('Falha ao iniciar a inscrição');
  });

  it('o número de opções de curso nunca passa de duas nem cai abaixo de uma', async () => {
    await carregarCom(inscricao({ numeroDeOpcoesDeCurso: 0 }));

    expect(leitura.carregada()?.numeroDeOpcoes).toBe(1);
  });

  it('o nome gravado do município vai para a carga, e o código sem nome vai buscar o nome', async () => {
    const comNome = { codigo: '1504208', rotulo: 'Marabá' };
    await carregarCom(inscricao({ respostas: { NATURALIDADE: comNome } }));

    expect(leitura.carregada()?.formularios[0].municipiosGravados).toEqual({
      NATURALIDADE: { codigo: '1504208', rotulo: 'Marabá' },
    });
    expect(carregarNomes).toHaveBeenCalledWith([], lerMunicipio);
  });

  it('o código de município sem nome gravado é pedido a quem dá nome aos municípios', async () => {
    await carregarCom(inscricao({ respostas: { NATURALIDADE: '1504208' } }));

    expect(leitura.carregada()?.formularios[0].municipiosGravados).toEqual({});
    expect(carregarNomes).toHaveBeenCalledWith(['1504208'], lerMunicipio);
  });

  it('a conta com nome social abre "deseja usar nome social" como sim; o gravado prevalece', async () => {
    conta.set({ cpf: '69959836371', nomeSocial: 'Fernanda' });
    await carregarCom(inscricao());
    expect(leitura.carregada()?.inicial.respostas).toEqual({ DESEJA_NOME_SOCIAL: true });

    await carregarCom(inscricao({ respostas: { DESEJA_NOME_SOCIAL: false } }));
    expect(leitura.carregada()?.inicial.respostas).toEqual({ DESEJA_NOME_SOCIAL: false });
  });

  it('inicia a avaliação com o que a inscrição traz, as ofertas da escolha inicial e a partida', async () => {
    const iniciada = inscricao({
      ofertas: [oferta('oferta-1', 'Direito'), oferta('oferta-2', 'Medicina')],
      numeroDeOpcoesDeCurso: 2,
      ofertaCursoId: 'oferta-2',
      ofertaCursoSegundaOpcaoId: 'oferta-1',
      respostas: { NOME: 'Fernanda' },
    });

    await carregarCom(iniciada);

    expect(iniciarAAvaliacao).toHaveBeenCalledTimes(1);
    expect(iniciarAAvaliacao).toHaveBeenCalledWith({
      processoId: PROCESSO,
      avaliacao: iniciada.avaliacao,
      dependencias: COM_NATURALIDADE.dependenciasDaAvaliacao,
      simulacao: leitura.carregada()?.inicial,
      oferta: 'oferta-2',
      segundaOferta: 'oferta-1',
      alteracoesConsideradas: new Map(),
    });
  });

  it('a avaliação começa antes de a tela receber a carga', async () => {
    let cargaVistaPelaAvaliacao: unknown = 'não chamada';
    iniciarAAvaliacao.mockImplementation(() => (cargaVistaPelaAvaliacao = leitura.carregada()));

    await carregarCom(inscricao());

    expect(cargaVistaPelaAvaliacao).toBeNull();
    expect(leitura.carregada()).not.toBeNull();
  });

  it('uma nova leitura troca a carga inteira e inicia a avaliação de novo', async () => {
    await carregarCom(inscricao({ respostas: { NOME: 'Fernanda' } }));

    await carregarCom(inscricao({ respostas: { NOME: 'Outra' } }));

    expect(leitura.carregada()?.inicial.respostas).toEqual({ NOME: 'Outra' });
    expect(iniciarAAvaliacao).toHaveBeenCalledTimes(2);
  });

  describe('quando a resposta da API não tem a forma que a tela espera', () => {
    const SEM_O_BLOCO_DO_FORMULARIO = {
      ...inscricao(),
      formulario: undefined,
    } as unknown as InscricaoDto;

    it('mostra o erro da leitura em vez de ficar carregando', async () => {
      await carregarCom(SEM_O_BLOCO_DO_FORMULARIO);

      expect(leitura.estado()).toBe('erro');
      expect(leitura.erroAoCarregar()).toBe(
        'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
      );
      expect(leitura.carregada()).toBeNull();
    });

    it('sai do carregamento quando o formulário chega sem corpo', async () => {
      await carregarCom(inscricao(), null);

      expect(leitura.estado()).toBe('erro');
      expect(leitura.erroAoCarregar()).toBe(
        'Nenhum formulário foi disponibilizado para esta inscrição.',
      );
    });

    it('uma lista sem formulário vira o erro da leitura, não um carregamento sem fim', async () => {
      await carregarCom(inscricao(), []);

      expect(leitura.estado()).toBe('erro');
      expect(leitura.erroAoCarregar()).toBe(
        'Nenhum formulário foi disponibilizado para esta inscrição.',
      );
    });

    it('informa a falha quando o início termina com erro fora da resposta HTTP', () => {
      iniciar.mockReturnValue(throwError(() => new Error('Falha de transporte')));
      leitura.carregar(PROCESSO);

      expect(leitura.estado()).toBe('erro');
      expect(leitura.erroAoCarregar()).toBe(
        'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
      );
    });

    it('registra a falha de montagem sem incluir os dados da inscrição', async () => {
      iniciarAAvaliacao.mockImplementation(() => {
        throw new Error('Valor recebido do formulário');
      });
      await carregarCom(inscricao());

      expect(tratarErro).toHaveBeenCalledExactlyOnceWith(
        new Error('Não foi possível montar a inscrição.'),
      );
      expect(leitura.estado()).toBe('erro');
    });

    it('lê de novo ao recarregar e sai do erro quando a resposta passa a servir', async () => {
      await carregarCom(SEM_O_BLOCO_DO_FORMULARIO);

      await carregarCom(inscricao({ respostas: { NOME: 'Fernanda' } }));

      expect(leitura.estado()).toBe('pronto');
      expect(leitura.erroAoCarregar()).toBeNull();
    });
  });
});
