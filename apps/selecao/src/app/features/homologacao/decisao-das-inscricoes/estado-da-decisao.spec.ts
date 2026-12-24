import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  SituacaoDoParecerNaApuracaoCodigo,
  SugestaoNaApuracaoCodigo,
} from '@uniplus/shared-data/selecao';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import { AcessoPelaBanca } from '../../parecer-da-banca/acesso-pela-banca';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';
import { EstadoDaDecisao } from './estado-da-decisao';
import { FILTRO_PADRAO_DAS_DECISOES } from './filtro-das-decisoes';
import { contagem, ehContagem, lista } from './decisao-das-inscricoes.testing';

const local = { processoId: 'processo', faseId: 'fase', bancaId: 'banca' };
const rota =
  '/api/selecao/processos-seletivos/processo/fases/fase/bancas/banca/apuracao-da-homologacao';
const capacidades = {
  ...SEM_CAPACIDADES,
  decidirHomologacao: true,
  bancasDeHomologacao: [{ faseId: 'fase', bancaId: 'banca', nome: 'Banca' }],
};

describe('EstadoDaDecisao', () => {
  let estado: EstadoDaDecisao;
  let http: HttpTestingController;
  const ler = vi.fn();
  const propagar = async () => {
    TestBed.tick();
    await Promise.resolve();
    TestBed.tick();
  };
  const pedido = () => lista(http, rota);
  const iniciar = async () => {
    estado.iniciar(local);
    await propagar();
  };
  beforeEach(() => {
    ler.mockReset().mockResolvedValue({ estado: 'lida', capacidades });
    TestBed.configureTestingModule({
      providers: [
        ATO_DA_HOMOLOGACAO,
        AcessoPelaBanca,
        EstadoDaDecisao,
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: CapacidadesNaBancaDoProcesso, useValue: { ler } },
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    estado = TestBed.inject(EstadoDaDecisao);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it.each(['true', 'false', 'TRUE', ''])(
    'interpreta o cabeçalho de publicação %s',
    async (valor) => {
      await iniciar();
      contagem(http, rota).flush([]);
      pedido().flush([], { headers: { 'X-Resultado-Publicado': valor } });
      await propagar();
      expect(estado.resultadoPublicado()).toBe(valor === 'true');
      expect(estado.podeAgir()).toBe(valor !== 'true');
    },
  );

  it('mantém escolhas consecutivas no filtro', () => {
    estado.aplicarFiltro({ sugestao: SugestaoNaApuracaoCodigo.DEFERIR });
    estado.aplicarFiltro({ situacaoDoParecer: SituacaoDoParecerNaApuracaoCodigo.COM_PARECER });
    expect(estado.filtro()).toEqual({
      sugestao: SugestaoNaApuracaoCodigo.DEFERIR,
      situacaoDoParecer: SituacaoDoParecerNaApuracaoCodigo.COM_PARECER,
      numeroDaInscricao: null,
    });
  });

  it('nega acesso sem banca e não consulta a lista', async () => {
    ler.mockResolvedValue({ estado: 'lida', capacidades: SEM_CAPACIDADES });
    await iniciar();
    expect(estado.acesso()).toBe('negado');
    http.expectNone((req) => req.url === rota);
  });

  it('aguarda acesso permitido antes de consultar a contagem', async () => {
    let liberar!: (valor: { estado: 'lida'; capacidades: typeof capacidades }) => void;
    ler.mockReturnValue(new Promise((resolve) => (liberar = resolve)));
    estado.iniciar(local);
    await propagar();
    http.expectNone((req) => req.url === rota);
    liberar({ estado: 'lida', capacidades });
    await propagar();
    contagem(http, rota).flush([], { headers: { 'X-Total-Count': '0' } });
    pedido().flush([]);
    expect(estado.acesso()).toBe('permitido');
  });

  it.each([0, 3])('calcula apuração incompleta com contagem %s', async (total) => {
    await iniciar();
    contagem(http, rota).flush([], { headers: { 'X-Total-Count': String(total) } });
    pedido().flush([]);
    await propagar();
    expect(estado.quantidadeSemSugestao()).toBe(total);
    expect(estado.temApuracaoNaoConcluida()).toBe(total > 0);
  });

  it('usa as linhas quando a contagem falha', async () => {
    await iniciar();
    contagem(http, rota).flush({}, { status: 500, statusText: 'Erro' });
    pedido().flush([{ inscricaoId: 'i', apuracaoRecusada: { codigo: 'X', rotulo: 'Falha' } }]);
    await propagar();
    expect(estado.acesso()).toBe('permitido');
    expect(estado.temApuracaoNaoConcluida()).toBe(true);
  });

  it('não solicita contagem adicional no filtro sem sugestão', async () => {
    await iniciar();
    pedido().flush([]);
    estado.aplicarFiltro({
      ...FILTRO_PADRAO_DAS_DECISOES,
      sugestao: SugestaoNaApuracaoCodigo.SEM_SUGESTAO,
    });
    await propagar();
    http.expectNone((req) => ehContagem(req, rota));
    pedido().flush([], { headers: { 'X-Total-Count': '3' } });
    await propagar();
    expect(estado.quantidadeSemSugestao()).toBe(3);
  });

  it('repete a contagem ao atualizar', async () => {
    await iniciar();
    contagem(http, rota).flush([], { headers: { 'X-Total-Count': '0' } });
    pedido().flush([]);
    await propagar();
    estado.atualizar();
    await propagar();
    contagem(http, rota).flush([], { headers: { 'X-Total-Count': '3' } });
    pedido().flush([]);
    await propagar();
    expect(estado.quantidadeSemSugestao()).toBe(3);
  });

  it('consulta a lista e monta linhas e escopo', async () => {
    await iniciar();
    const req = pedido();
    expect(req.request.params.get('limit')).toBe('50');
    expect(req.request.params.get('situacaoDoParecer')).toBe('SEM_PARECER');
    req.flush(
      [
        {
          inscricaoId: 'i',
          numeroInscricao: '123',
          sugestao: { codigo: 'DEFERIR', rotulo: 'Deferir' },
        },
      ],
      { headers: { 'X-Total-Count': '1' } },
    );
    await propagar();
    expect(estado.nomeDaBanca()).toBe('Banca');
    expect(estado.linhas()).toHaveLength(1);
    expect(estado.escopoDaPagina()).toEqual({
      tipo: 'pagina',
      ids: ['i'],
      numeroPorId: { i: '123' },
    });
    expect(estado.total()).toBe(1);
  });

  it('aplica filtro na primeira página e reconhece o filtro de deferimento', async () => {
    await iniciar();
    pedido().flush([], {
      headers: { Link: `<${rota}?cursor=proximo&direction=next>; rel="next"` },
    });
    await propagar();
    estado.lista.proximaPagina();
    await propagar();
    pedido().flush([]);
    await propagar();
    expect(estado.filtroPermiteTodas()).toBe(false);
    estado.aplicarFiltro({
      ...FILTRO_PADRAO_DAS_DECISOES,
      sugestao: SugestaoNaApuracaoCodigo.DEFERIR,
    });
    await propagar();
    const req = pedido();
    expect(req.request.params.get('cursor')).toBeNull();
    expect(req.request.params.get('sugestao')).toBe('DEFERIR');
    expect(estado.filtroPermiteTodas()).toBe(true);
    req.flush([]);
  });

  it('apresenta erro do número e o limpa ao mudar filtro', async () => {
    await iniciar();
    pedido().flush(
      {
        status: 422,
        title: 'Erro',
        code: 'uniplus.validacao',
        errors: [
          {
            field: 'numeroDaInscricao',
            code: 'uniplus.validacao.formato_invalido',
            message: 'Inválido',
          },
        ],
      },
      { status: 422, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await propagar();
    expect(estado.erroDoNumero()).toBe('Confira o número de inscrição informado.');
    estado.aplicarFiltro({ ...FILTRO_PADRAO_DAS_DECISOES, numeroDaInscricao: '123' });
    await propagar();
    expect(estado.erroDoNumero()).toBeNull();
    pedido().flush([]);
  });

  it('mantém lista vazia sem erro para número não encontrado', async () => {
    await iniciar();
    pedido().flush([]);
    estado.aplicarFiltro({ ...FILTRO_PADRAO_DAS_DECISOES, numeroDaInscricao: '123' });
    await propagar();
    const req = pedido();
    expect(req.request.params.get('numeroDaInscricao')).toBe('123');
    // A resposta vazia também cobre inscrições fora do alcance da banca.
    req.flush([]);
    await propagar();
    expect(estado.linhas()).toEqual([]);
    expect(estado.erroDoNumero()).toBeNull();
  });

  it('atualiza capacidades e lista após mudança de configuração', async () => {
    await iniciar();
    pedido().flush(
      { status: 409, title: 'Erro', code: 'uniplus.selecao.ato_da_banca.configuracao_mudou' },
      { status: 409, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await propagar();
    expect(estado.configuracaoMudou()).toBe(true);
    estado.atualizar();
    await propagar();
    expect(ler).toHaveBeenCalledTimes(2);
    expect(estado.configuracaoMudou()).toBe(false);
    pedido().flush([]);
  });

  it('impede ações quando a configuração muda em página posterior', async () => {
    await iniciar();
    pedido().flush([], {
      headers: { Link: `<${rota}?cursor=proximo&direction=next>; rel="next"` },
    });
    await propagar();
    expect(estado.podeAgir()).toBe(true);
    estado.lista.proximaPagina();
    await propagar();
    pedido().flush(
      { status: 409, title: 'Erro', code: 'uniplus.selecao.ato_da_banca.configuracao_mudou' },
      { status: 409, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await propagar();
    expect(estado.configuracaoMudou()).toBe(true);
    expect(estado.podeAgir()).toBe(false);
  });

  it('nega acesso quando a lista responde 403', async () => {
    await iniciar();
    pedido().flush({ status: 403 }, { status: 403, statusText: 'Erro' });
    await propagar();
    expect(estado.acesso()).toBe('negado');
  });
});
