import { HttpHeaders } from '@angular/common/http';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiFailure, ProblemI18nService, SignedUploadClient } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ModelosDocumentoApi } from '@uniplus/shared-data/configuracao';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModeloDocumentoDetalhePage } from './modelo-documento-detalhe.page';
import { ModeloDocumentoNovoPage } from './modelo-documento-novo.page';
import { ModelosDocumentoStore } from './modelos-documento.store';
import { EnvioDeArquivoDoModeloService } from './envio-de-arquivo-do-modelo.service';
import { TiposParaModelosService } from './tipos-para-modelos.service';
import {
  ARQUIVO,
  MODELO_COM_ARQUIVO,
  acompanharTipos,
  criarTipos,
  falhaDeRede,
  montar,
  problemaModelo,
  estabilizar,
  ok,
} from './modelos-documento.testing';

const api = {
  obter: vi.fn(),
  ativar: vi.fn(),
  inativar: vi.fn(),
  retirarArquivo: vi.fn(),
  acessoAoArquivo: vi.fn(),
  iniciarEnvio: vi.fn(),
  atualizar: vi.fn(),
  listar: vi.fn(),
  criar: vi.fn(),
};
const notificacoes = { errorFromProblem: vi.fn() };
const semResposta = new ProblemI18nService().semResposta().title;
const casos = [
  {
    nome: '4xx com causas',
    resposta: apiFailure(
      problemaModelo({
        title: 'Título da API',
        errors: [{ code: 'regra', message: 'Causa recusada.' }],
      }),
      422,
      new HttpHeaders(),
    ),
    esperado: 'Título da API',
    envio: 'Causa recusada.',
    avisos: 0,
  },
  {
    nome: '4xx sem causas',
    resposta: apiFailure(
      problemaModelo({ title: 'Título da API', errors: [] }),
      422,
      new HttpHeaders(),
    ),
    esperado: 'Título da API',
    envio: 'Título da API',
    avisos: 0,
  },
  {
    nome: '500',
    resposta: apiFailure(
      problemaModelo({
        title: 'Título da API',
        status: 500,
        errors: [{ code: 'regra', message: 'Causa recusada.' }],
      }),
      500,
      new HttpHeaders(),
    ),
    esperado: 'Título da API',
    envio: 'Título da API',
    avisos: 1,
  },
  {
    nome: 'sem resposta',
    resposta: falhaDeRede(),
    esperado: semResposta,
    envio: semResposta,
    avisos: 0,
  },
];

const PROVEDORES = [
  ModelosDocumentoStore,
  EnvioDeArquivoDoModeloService,
  { provide: ModelosDocumentoApi, useValue: api },
  {
    provide: PermissoesService,
    useValue: { garantir: async () => undefined, temAlguma: () => true },
  },
  { provide: NotificationService, useValue: notificacoes },
  { provide: SignedUploadClient, useValue: {} },
  { provide: TiposParaModelosService, useFactory: () => acompanharTipos(criarTipos()) },
];

describe('avisos das ações do modelo', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.obter.mockReturnValue(of(ok(MODELO_COM_ARQUIVO)));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.overrideComponent(ModeloDocumentoDetalhePage, {
      set: {
        providers: PROVEDORES,
      },
    });
    TestBed.overrideComponent(ModeloDocumentoNovoPage, {
      set: {
        providers: PROVEDORES,
      },
    });
  });

  for (const operacao of ['ativar', 'inativar', 'retirar', 'abrir', 'pedirAtivacao'] as const) {
    it.each(casos)(`${operacao}: mostra aviso em $nome`, async (caso) => {
      const metodo = {
        ativar: api.ativar,
        inativar: api.inativar,
        retirar: api.retirarArquivo,
        abrir: api.acessoAoArquivo,
        pedirAtivacao: api.listar,
      }[operacao];
      metodo.mockReturnValue(of(caso.resposta));
      const aba = { close: vi.fn(), opener: null, location: { href: '' } };
      vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
      const fixture = await montar(ModeloDocumentoDetalhePage);
      await executar(fixture.componentInstance as unknown as Acoes, operacao);
      await estabilizar(fixture);
      const esperado = caso.esperado;
      expect(fixture.nativeElement.textContent).toContain(esperado);
      expect(notificacoes.errorFromProblem).toHaveBeenCalledTimes(caso.avisos);
      vi.restoreAllMocks();
    });
  }

  it.each(casos)('carregar detalhe: mostra aviso em $nome', async (caso) => {
    api.obter.mockReturnValue(of(caso.resposta));
    const fixture = await montar(ModeloDocumentoDetalhePage);
    const esperado = caso.esperado;
    expect(fixture.nativeElement.textContent).toContain(esperado);
    expect(notificacoes.errorFromProblem).toHaveBeenCalledTimes(caso.avisos);
  });

  for (const operacao of ['salvar', 'cadastrar'] as const) {
    it.each(casos)(`${operacao}: mostra aviso em $nome`, async (caso) => {
      const metodo = operacao === 'salvar' ? api.atualizar : api.criar;
      metodo.mockReturnValue(of(caso.resposta));
      const fixture =
        operacao === 'salvar'
          ? await montar(ModeloDocumentoDetalhePage)
          : await montar(ModeloDocumentoNovoPage);
      const pagina = fixture.componentInstance as unknown as Acoes;
      pagina.form.setValue({ nome: 'Modelo', descricao: '', tipoDeDocumentoId: 'tipo-1' });
      if (operacao === 'salvar') await pagina.salvar(MODELO_COM_ARQUIVO);
      else {
        pagina.escolher(new File(['x'], 'arquivo.pdf'));
        await pagina.cadastrar();
      }
      await estabilizar(fixture as ComponentFixture<unknown>);
      const esperado = caso.envio;
      expect(fixture.nativeElement.textContent).toContain(esperado);
      expect(notificacoes.errorFromProblem).toHaveBeenCalledTimes(caso.avisos);
    });
  }

  it.each(casos)('enviar: mostra aviso em $nome', async (caso) => {
    api.iniciarEnvio.mockReturnValue(of(caso.resposta));
    const fixture = await montar(ModeloDocumentoDetalhePage);
    await executar(fixture.componentInstance as unknown as Acoes, 'enviar');
    await estabilizar(fixture);
    const esperado = caso.envio;
    expect(fixture.nativeElement.textContent).toContain(esperado);
    expect(notificacoes.errorFromProblem).toHaveBeenCalledTimes(caso.avisos);
  });
});

type Acoes = {
  ativar: (valor: typeof MODELO_COM_ARQUIVO) => Promise<void>;
  inativar: (valor: typeof MODELO_COM_ARQUIVO) => Promise<void>;
  retirar: (valor: typeof MODELO_COM_ARQUIVO) => Promise<void>;
  abrir: (valor: typeof MODELO_COM_ARQUIVO, arquivo: typeof ARQUIVO) => Promise<void>;
  escolher: (arquivo: File) => void;
  enviarEscolhido: (valor: typeof MODELO_COM_ARQUIVO) => Promise<void>;
  salvar: (valor: typeof MODELO_COM_ARQUIVO) => Promise<void>;
  pedirAtivacao: (valor: typeof MODELO_COM_ARQUIVO) => Promise<void>;
  cadastrar: () => Promise<void>;
  form: {
    setValue: (valor: { nome: string; descricao: string; tipoDeDocumentoId: string }) => void;
  };
  arquivoSelecionado: { set: (arquivo: typeof ARQUIVO) => void };
};

async function executar(
  pagina: Acoes,
  operacao: 'ativar' | 'inativar' | 'retirar' | 'abrir' | 'enviar' | 'pedirAtivacao',
): Promise<void> {
  if (operacao === 'pedirAtivacao') return pagina.pedirAtivacao(MODELO_COM_ARQUIVO);
  if (operacao === 'ativar') return pagina.ativar(MODELO_COM_ARQUIVO);
  if (operacao === 'inativar') return pagina.inativar(MODELO_COM_ARQUIVO);
  if (operacao === 'abrir') return pagina.abrir(MODELO_COM_ARQUIVO, ARQUIVO);
  if (operacao === 'retirar') {
    pagina.arquivoSelecionado.set(ARQUIVO);
    return pagina.retirar(MODELO_COM_ARQUIVO);
  }
  pagina.escolher(new File(['x'], 'arquivo.pdf'));
  return pagina.enviarEscolhido(MODELO_COM_ARQUIVO);
}
