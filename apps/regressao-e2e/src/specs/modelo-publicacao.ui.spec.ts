import * as crypto from 'node:crypto';
import type { APIRequestContext, Browser, Page } from '@playwright/test';
import { test, protegerRequisicao } from '../config/requisicoes-seguras';
import { carregarConfiguracaoAmbiente } from '../config/ambiente';
import { obterTokenAcesso } from '../cliente/autenticacao-api';
import { provisionarProcesso } from '../cliente/processo-isolado';
import {
  escolherTipo,
  esperarNaListaPublica,
  inativarCriado,
  type TipoModelo,
} from '../cliente/modelo-publicacao-dados';
import {
  ativarModelo,
  conferirModelo,
  entrar,
  preencherModelo,
} from '../cliente/modelo-publicacao-tela';
import { ErroMensagemSegura, executarComMotivoSeguro } from '../relatorio/erro-mensagem-segura';
import type { ConfiguracaoAmbienteRegressao } from '../config/tipos';

type Config = ConfiguracaoAmbienteRegressao;
type Execucao = { page: Page; browser: Browser; request: APIRequestContext };

function credenciaisDeCadastro(config: Config): Config {
  const usuario = process.env['REGRESSAO_CADASTROS_USUARIO']?.trim();
  const senha = process.env['REGRESSAO_CADASTROS_SENHA']?.trim();
  if (!!usuario !== !!senha)
    throw new ErroMensagemSegura(
      'Informe juntas REGRESSAO_CADASTROS_USUARIO e REGRESSAO_CADASTROS_SENHA.',
    );
  const credenciais = {
    ...config.credenciais,
    usuarioAdmin: usuario || config.credenciais.usuarioAdmin,
    senhaAdmin: senha || config.credenciais.senhaAdmin,
  };
  return { ...config, credenciais };
}

async function cadastrar(
  page: Page,
  config: Config,
  tipo: TipoModelo,
  nome: string,
): Promise<void> {
  const url = new URL('/configuracao/modelos-documento/novo', config.portalBaseUrl).href;
  await entrar(page, url, config.credenciais.usuarioAdmin, config.credenciais.senhaAdmin);
  await preencherModelo(page, tipo, nome);
  await page.getByRole('button', { name: 'Cadastrar modelo', exact: true }).click();
  await ativarModelo(page);
}

async function consultarPublicado(
  exec: Execucao,
  config: Config,
  tipo: TipoModelo,
  nome: string,
): Promise<void> {
  const id = await novoPsr(exec.request, config);
  const contexto = await exec.browser.newContext({ acceptDownloads: true });
  try {
    await contexto.route('**/*', (rota) => protegerRequisicao(rota, config.ambiente));
    await verificarNaGestao(await contexto.newPage(), config, id, { tipo, nome });
  } finally {
    await contexto.close();
  }
}

async function novoPsr(request: APIRequestContext, config: Config): Promise<string> {
  return provisionarProcesso(request, { ...config, processoIdPsr: undefined }, 'PSR_2027');
}

async function verificarNaGestao(
  page: Page,
  config: Config,
  id: string,
  { tipo, nome }: { tipo: TipoModelo; nome: string },
) {
  const url = new URL(`/selecao/processo-seletivo/${id}`, config.portalBaseUrl).href;
  await entrar(page, url, config.credenciais.usuarioAdmin, config.credenciais.senhaAdmin);
  await conferirModelo(page, tipo, nome);
}

async function executar(exec: Execucao): Promise<void> {
  const config = carregarConfiguracaoAmbiente();
  const cadastro = credenciaisDeCadastro(config);
  const token = await obterTokenAcesso(exec.request, cadastro, 'admin');
  const tipo = await escolherTipo(exec.request, config, token);
  const nome = `Teste de regressão ${crypto.randomUUID()}`;
  try {
    await cadastrar(exec.page, cadastro, tipo, nome);
    await esperarNaListaPublica(exec.request, config, token, nome);
    await consultarPublicado(exec, config, tipo, nome);
  } finally {
    await limpar(exec.request, cadastro, { tipoId: tipo.id, nome });
  }
}

async function limpar(
  request: APIRequestContext,
  config: Config,
  criado: { tipoId: string; nome: string },
) {
  const token = await obterTokenAcesso(request, config, 'admin');
  await inativarCriado(request, config, token, criado);
}

test('TELA-03 — modelo de documento guardado na publicação', async ({
  page,
  browser,
  request,
}, info) => {
  test.skip(
    process.env['REGRESSAO_AMBIENTE']?.trim().toLowerCase() !== 'hml',
    'Cenário exclusivo de homologação.',
  );
  test.setTimeout(600000);
  await executarComMotivoSeguro(info, () => executar({ page, browser, request }));
});
