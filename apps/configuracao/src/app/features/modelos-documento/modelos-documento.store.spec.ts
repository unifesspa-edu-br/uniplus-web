import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { type ApiResult, apiFailure } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN, IDEMPOTENCY_PROBLEM_CODES } from '@uniplus/shared-core/idempotency';
import { ModelosDocumentoApi } from '@uniplus/shared-data/configuracao';
import { EnvioDeArquivoDoModeloService } from './envio-de-arquivo-do-modelo.service';
import type { FalhaDoEnvio } from '../../shared/escrita';
import { ModelosDocumentoStore } from './modelos-documento.store';
import {
  ARQUIVO,
  MODELO,
  MODELO_ATIVO,
  MODELO_COM_ARQUIVO,
  DADOS_MODELO,
  problemaModelo,
  falhaDeRede,
  ok,
} from './modelos-documento.testing';

const problemaSimulado = problemaModelo();
const recusaSimulada = apiFailure(problemaSimulado, 422, new HttpHeaders());
const falhaSemResposta = falhaDeRede();
const api = {
  listar: vi.fn(),
  obter: vi.fn(),
  criar: vi.fn(),
  ativar: vi.fn(),
  inativar: vi.fn(),
  atualizar: vi.fn(),
  retirarArquivo: vi.fn(),
};
const permissoes = { garantir: vi.fn(), temAlguma: vi.fn() };
const envio = {
  enviar: vi.fn(),
  textoDaFalha: (falha: FalhaDoEnvio) =>
    'problema' in falha ? falha.problema.title : falha.mensagem,
};
const ativo = { ...MODELO_ATIVO, id: 'ativo' };

describe('ModelosDocumentoStore', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    permissoes.garantir.mockResolvedValue(undefined);
    permissoes.temAlguma.mockReturnValue(true);
    api.listar.mockReturnValue(of(ok([MODELO])));
    api.obter.mockReturnValue(of(ok(MODELO)));
    TestBed.configureTestingModule({
      providers: [
        ModelosDocumentoStore,
        { provide: ModelosDocumentoApi, useValue: api },
        { provide: PermissoesService, useValue: permissoes },
        { provide: EnvioDeArquivoDoModeloService, useValue: envio },
      ],
    });
  });

  it.each(['atualizar', 'ativar', 'inativar'] as const)(
    'repete %s sem resposta com a mesma chave',
    async (operacao) => {
      api[operacao].mockReturnValueOnce(of(falhaSemResposta)).mockReturnValue(of(ok(null)));
      const store = TestBed.inject(ModelosDocumentoStore);
      await executarOperacao(store, operacao);
      await executarOperacao(store, operacao);
      expect(chaveDa(api[operacao], 0)).toBeTruthy();
      expect(chaveDa(api[operacao], 0)).toBe(chaveDa(api[operacao], 1));
    },
  );

  it.each(['atualizar', 'ativar', 'inativar'] as const)(
    'troca a chave de %s após sucesso',
    async (operacao) => {
      api[operacao].mockReturnValue(of(ok(null)));
      const store = TestBed.inject(ModelosDocumentoStore);
      await executarOperacao(store, operacao);
      await executarOperacao(store, operacao);
      expect(chaveDa(api[operacao], 0)).not.toBe(chaveDa(api[operacao], 1));
    },
  );

  it.each(['atualizar', 'ativar', 'inativar'] as const)(
    'troca a chave de %s após recusa definitiva',
    async (operacao) => {
      api[operacao].mockReturnValueOnce(of(recusaSimulada)).mockReturnValue(of(ok(null)));
      const store = TestBed.inject(ModelosDocumentoStore);
      await executarOperacao(store, operacao);
      await executarOperacao(store, operacao);
      expect(chaveDa(api[operacao], 0)).not.toBe(chaveDa(api[operacao], 1));
    },
  );

  it.each(['atualizar', 'ativar', 'inativar'] as const)(
    'mantém a chave de %s quando a execução anterior continua em processamento',
    async (operacao) => {
      api[operacao].mockReturnValueOnce(of(emProcessamento())).mockReturnValue(of(ok(null)));
      const store = TestBed.inject(ModelosDocumentoStore);
      await executarOperacao(store, operacao);
      await executarOperacao(store, operacao);
      expect(chaveDa(api[operacao], 0)).toBe(chaveDa(api[operacao], 1));
    },
  );

  it('reenvia os dados pendentes quando a tela muda os dados antes de repetir', async () => {
    api.atualizar.mockReturnValue(of(falhaSemResposta));
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.atualizar(MODELO.id, DADOS_MODELO);
    await store.atualizar(MODELO.id, { ...DADOS_MODELO, nome: 'Outro' });
    expect(api.atualizar).toHaveBeenCalledTimes(2);
    expect(api.atualizar.mock.calls[1][1]).toEqual(DADOS_MODELO);
    expect(chaveDa(api.atualizar, 0)).toBe(chaveDa(api.atualizar, 1));
  });

  it('não mistura a ativação de um modelo com a inativação de outro sem resposta', async () => {
    const respostaDaAtivacao = new Subject<ApiResult<void>>();
    api.ativar.mockReturnValue(respostaDaAtivacao);
    api.inativar.mockReturnValue(of(falhaSemResposta));
    const store = TestBed.inject(ModelosDocumentoStore);
    const ativando = store.ativar(MODELO_COM_ARQUIVO);
    await vi.waitFor(() => expect(api.ativar).toHaveBeenCalled());
    await store.inativar('outro-modelo');
    respostaDaAtivacao.next(falhaSemResposta);
    respostaDaAtivacao.complete();
    await ativando;
    api.ativar.mockReturnValue(of(ok(undefined)));
    await store.ativar(MODELO_COM_ARQUIVO);
    await store.inativar('outro-modelo');
    expect(chaveDa(api.ativar, 0)).toBe(chaveDa(api.ativar, 1));
    expect(chaveDa(api.inativar, 0)).toBe(chaveDa(api.inativar, 1));
    expect(chaveDa(api.ativar, 0)).not.toBe(chaveDa(api.inativar, 0));
  });

  it('dá chave própria a cada modelo na mesma ação sem resposta', async () => {
    api.ativar.mockReturnValue(of(falhaSemResposta));
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.ativar(MODELO_COM_ARQUIVO);
    await store.ativar({ ...MODELO_COM_ARQUIVO, id: 'outro-modelo' });
    await store.ativar(MODELO_COM_ARQUIVO);
    expect(chaveDa(api.ativar, 0)).toBe(chaveDa(api.ativar, 2));
    expect(chaveDa(api.ativar, 0)).not.toBe(chaveDa(api.ativar, 1));
  });

  it('encerra a pendência de ativar quando inativar tem sucesso no mesmo modelo', async () => {
    api.ativar.mockReturnValueOnce(of(falhaSemResposta)).mockReturnValue(of(ok(null)));
    api.inativar.mockReturnValue(of(ok(null)));
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.ativar(MODELO_COM_ARQUIVO);
    await store.inativar(MODELO_COM_ARQUIVO.id);
    await store.ativar(MODELO_COM_ARQUIVO);
    expect(api.ativar).toHaveBeenCalledTimes(2);
    expect(chaveDa(api.ativar, 0)).not.toBe(chaveDa(api.ativar, 1));
  });

  it('encerra a pendência de inativar quando ativar tem sucesso no mesmo modelo', async () => {
    api.inativar.mockReturnValueOnce(of(falhaSemResposta)).mockReturnValue(of(ok(null)));
    api.ativar.mockReturnValue(of(ok(null)));
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.inativar(MODELO_COM_ARQUIVO.id);
    await store.ativar(MODELO_COM_ARQUIVO);
    await store.inativar(MODELO_COM_ARQUIVO.id);
    expect(api.inativar).toHaveBeenCalledTimes(2);
    expect(chaveDa(api.inativar, 0)).not.toBe(chaveDa(api.inativar, 1));
  });

  it('preserva a pendência de ativar de outro modelo ao inativar um', async () => {
    api.ativar.mockReturnValue(of(falhaSemResposta));
    api.inativar.mockReturnValue(of(ok(null)));
    const store = TestBed.inject(ModelosDocumentoStore);
    const outro = { ...MODELO_COM_ARQUIVO, id: 'outro-modelo' };
    await store.ativar(MODELO_COM_ARQUIVO);
    await store.ativar(outro);
    await store.inativar(MODELO_COM_ARQUIVO.id);
    await store.ativar(outro);
    expect(chaveDa(api.ativar, 1)).toBe(chaveDa(api.ativar, 2));
  });

  it('inativar sem resposta também encerra a pendência de ativar do mesmo modelo', async () => {
    api.ativar.mockReturnValue(of(falhaSemResposta));
    api.inativar.mockReturnValue(of(falhaSemResposta));
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.ativar(MODELO_COM_ARQUIVO);
    await store.inativar(MODELO_COM_ARQUIVO.id);
    await store.ativar(MODELO_COM_ARQUIVO);
    expect(chaveDa(api.ativar, 0)).not.toBe(chaveDa(api.ativar, 1));
  });

  it('ativar sem resposta também encerra a pendência de inativar do mesmo modelo', async () => {
    api.inativar.mockReturnValue(of(falhaSemResposta));
    api.ativar.mockReturnValue(of(falhaSemResposta));
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.inativar(MODELO_COM_ARQUIVO.id);
    await store.ativar(MODELO_COM_ARQUIVO);
    await store.inativar(MODELO_COM_ARQUIVO.id);
    expect(chaveDa(api.inativar, 0)).not.toBe(chaveDa(api.inativar, 1));
  });

  it('recusa definitiva da ação contrária preserva a pendência de ativar', async () => {
    api.ativar.mockReturnValue(of(falhaSemResposta));
    api.inativar.mockReturnValue(of(recusaSimulada));
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.ativar(MODELO_COM_ARQUIVO);
    await store.inativar(MODELO_COM_ARQUIVO.id);
    await store.ativar(MODELO_COM_ARQUIVO);
    expect(chaveDa(api.ativar, 0)).toBe(chaveDa(api.ativar, 1));
  });

  it('identifica a operação quando a API devolve uma falha desconhecida', async () => {
    api.atualizar.mockReturnValue(of(recusaSimulada));
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.atualizar(MODELO.id, DADOS_MODELO);
    expect(store.tituloDoErro()).toBe(problemaSimulado.title);
  });

  it('carrega a lista quando tem permissão', async () => {
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.carregar();
    expect(store.modelos()).toEqual([MODELO]);
  });

  it('navega pelos cursores da API e reinicia ao filtrar', async () => {
    const primeira = new HttpHeaders({ Link: '</modelos?cursor=ida>; rel="next"' });
    const segunda = new HttpHeaders({ Link: '</modelos?cursor=volta>; rel="prev"' });
    api.listar
      .mockReturnValueOnce(of(ok([MODELO], primeira)))
      .mockReturnValueOnce(of(ok([ativo], segunda)));
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.carregar();
    await store.proximaPagina();
    expect(api.listar).toHaveBeenLastCalledWith({ cursor: 'ida', direction: 'next' });
    expect(store.modelos()).toEqual([ativo]);
    await store.paginaAnterior();
    expect(api.listar).toHaveBeenLastCalledWith({ cursor: 'volta', direction: 'prev' });
    store.filtrar('situacao', 'ATIVO');
    await vi.waitFor(() => expect(api.listar).toHaveBeenLastCalledWith({ situacao: 'ATIVO' }));
  });

  it('atualiza o detalhe sem reler a lista', async () => {
    api.atualizar.mockReturnValue(of(ok(undefined)));
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.atualizar(MODELO.id, DADOS_MODELO);
    expect(api.obter).toHaveBeenCalledWith(MODELO.id);
    expect(api.listar).not.toHaveBeenCalled();
  });

  it('não consulta os dados sem permissão', async () => {
    permissoes.temAlguma.mockReturnValue(false);
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.carregar();
    expect(store.acessoNegado()).toBe(true);
    expect(api.listar).not.toHaveBeenCalled();
  });

  it('cria o modelo e envia dois arquivos, guardando o formato recusado', async () => {
    api.criar.mockReturnValue(
      of(ok('modelo-1', new HttpHeaders({ Location: '/api/modelos/outro' }))),
    );
    envio.enviar.mockResolvedValueOnce({ ok: true, arquivo: ARQUIVO }).mockResolvedValueOnce({
      ok: false,
      mensagem: 'Tente novamente.',
    });
    const store = TestBed.inject(ModelosDocumentoStore);
    const arquivos = [new File(['x'], 'x.pdf'), new File(['x'], 'x.docx')];
    expect(await store.criar(DADOS_MODELO, arquivos, () => undefined)).toBe(true);
    expect(envio.enviar).toHaveBeenCalledTimes(2);
    expect(store.idDoModeloCriado()).toBe('modelo-1');
    expect(envio.enviar.mock.calls[0][0]).toBe('modelo-1');
    expect(store.falhasDeArquivos()).toMatchObject([
      { formato: 'DOCX', mensagem: 'Tente novamente.' },
    ]);
  });

  it.each([
    ['corpo', 'm1', new HttpHeaders()],
    ['Location', null, new HttpHeaders({ Location: '/modelos/m%201' })],
  ])('identifica pelo %s e envia o arquivo', async (_origem, corpo, headers) => {
    api.criar.mockReturnValue(of(ok(corpo, headers)));
    envio.enviar.mockResolvedValue({ ok: true, arquivo: ARQUIVO });
    const store = TestBed.inject(ModelosDocumentoStore);
    const arquivo = new File(['x'], 'x.pdf');
    const outro = new File(['x'], 'x.docx');
    expect(await store.criar(DADOS_MODELO, [arquivo, outro], () => undefined)).toBe(true);
    expect(envio.enviar).toHaveBeenCalledTimes(2);
    expect(envio.enviar).toHaveBeenCalledWith(corpo ?? 'm 1', arquivo, expect.any(Function));
    expect(store.falhasDeArquivos()).toEqual([]);
  });

  it('orienta a consultar a lista quando falta o identificador no corpo e no cabeçalho', async () => {
    api.criar.mockReturnValue(of(ok(null)));
    const store = TestBed.inject(ModelosDocumentoStore);
    expect(await store.criar(DADOS_MODELO, [new File(['x'], 'x.pdf')], () => undefined)).toBe(
      false,
    );
    expect(store.falhaLocal()).toContain('Não foi possível identificar o modelo criado');
    expect(store.falhaLocal()).toContain('na lista');
    expect(envio.enviar).not.toHaveBeenCalled();
  });

  it('consulta o ativo do mesmo tipo antes da confirmação', async () => {
    api.listar.mockReturnValue(of(ok([ativo])));
    const store = TestBed.inject(ModelosDocumentoStore);
    expect(await store.modeloQueSeraInativado(MODELO_COM_ARQUIVO)).toEqual(ativo);
    expect(api.listar).toHaveBeenCalledWith(
      expect.objectContaining({ tipoDeDocumentoId: 'tipo-1', situacao: 'ATIVO' }),
    );
    expect(api.ativar).not.toHaveBeenCalled();
  });

  it('impede a retirada do último arquivo ativo', async () => {
    const store = TestBed.inject(ModelosDocumentoStore);
    expect(await store.retirarArquivo(ativo, ARQUIVO.id)).toBe(false);
    expect(api.retirarArquivo).not.toHaveBeenCalled();
  });
  it('repete chave e dados após falha de rede e envia o arquivo uma vez', async () => {
    api.criar
      .mockReturnValueOnce(of(falhaSemResposta))
      .mockReturnValueOnce(of(ok(null, new HttpHeaders({ Location: '/modelos/m1' }))));
    const store = TestBed.inject(ModelosDocumentoStore);
    const arquivo = new File(['x'], 'x.pdf');
    envio.enviar.mockResolvedValue({ ok: true, arquivo: ARQUIVO });
    await store.criar(DADOS_MODELO, [arquivo], () => undefined);
    expect(store.envioDoCadastro.aguardandoReenvio()).toBe(true);
    expect(envio.enviar).not.toHaveBeenCalled();
    await store.criar({ ...DADOS_MODELO, nome: 'Outro' }, [arquivo], () => undefined);
    expect(api.criar.mock.calls[0][1].get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      api.criar.mock.calls[1][1].get(IDEMPOTENCY_KEY_TOKEN),
    );
    expect(api.criar.mock.calls[1][0]).toEqual(DADOS_MODELO);
    expect(envio.enviar).toHaveBeenCalledTimes(1);
    expect(store.envioDoCadastro.aguardandoReenvio()).toBe(false);
  });

  it('libera o cadastro e troca a chave após recusa 422', async () => {
    api.criar.mockReturnValueOnce(of(recusaSimulada)).mockReturnValue(of(recusaSimulada));
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.criar(DADOS_MODELO, [], () => undefined);
    expect(store.envioDoCadastro.aguardandoReenvio()).toBe(false);
    await store.criar(DADOS_MODELO, [], () => undefined);
    expect(api.criar.mock.calls[0][1].get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      api.criar.mock.calls[1][1].get(IDEMPOTENCY_KEY_TOKEN),
    );
  });

  it('expõe todas as causas de validação do cadastro', async () => {
    api.criar.mockReturnValue(
      of(
        apiFailure(
          problemaModelo({
            title: '',
            code: 'validacao',
            errors: [
              { code: 'nome', field: 'nome', message: 'Informe o nome.' },
              {
                code: 'descricao',
                field: 'descricao',
                message: 'Descrição longa.',
              },
            ],
          }),
          422,
          new HttpHeaders(),
        ),
      ),
    );
    const store = TestBed.inject(ModelosDocumentoStore);
    await store.criar(
      { nome: '', descricao: null, tipoDeDocumentoId: 'tipo-1' },
      [],
      () => undefined,
    );
    expect(store.erro()?.errors?.map((causa) => causa.message)).toEqual([
      'Informe o nome.',
      'Descrição longa.',
    ]);
  });
});

async function executarOperacao(
  store: ModelosDocumentoStore,
  operacao: 'atualizar' | 'ativar' | 'inativar',
) {
  if (operacao === 'ativar') return store.ativar(MODELO_COM_ARQUIVO);
  if (operacao === 'inativar') return store.inativar(MODELO.id);
  return store.atualizar(MODELO.id, DADOS_MODELO);
}

function chaveDa(metodo: (typeof api)['atualizar'], indice: number): string {
  return metodo.mock.calls[indice].at(-1).get(IDEMPOTENCY_KEY_TOKEN);
}

function emProcessamento() {
  return apiFailure(
    problemaModelo({ code: IDEMPOTENCY_PROBLEM_CODES.PROCESSING_CONFLICT, status: 409 }),
    409,
    new HttpHeaders(),
  );
}
