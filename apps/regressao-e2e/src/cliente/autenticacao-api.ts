import { ErroMensagemSegura } from '../relatorio/erro-mensagem-segura';
import { registrarToken } from '../relatorio/mascarar-pii';
import { request as requisicoes, type APIRequestContext, type APIResponse } from '@playwright/test';
import { validarHostPermitido } from '../config/ambiente';
import type { ConfiguracaoAmbienteRegressao } from '../config/tipos';

type Papel = 'admin' | 'candidato';
const tokens = new Map<string, { token: string; expira: number }>();

function dadosLogin(config: ConfiguracaoAmbienteRegressao, papel: Papel) {
  const { credenciais } = config;
  return papel === 'admin'
    ? { username: credenciais.usuarioAdmin, password: credenciais.senhaAdmin }
    : { username: credenciais.usuarioCandidato, password: credenciais.senhaCandidato };
}

function conferirUrl(url: string, config: ConfiguracaoAmbienteRegressao): string {
  validarHostPermitido('Endereço de autenticação', url, config.ambiente);
  return url;
}

async function seguirRedirecionamentos(
  resposta: APIResponse,
  contexto: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
): Promise<APIResponse> {
  let atual = resposta;
  for (let contador = 0; contador < 10; contador++) {
    const destino = atual.headers()['location'];
    if (atual.status() < 300 || atual.status() >= 400 || !destino) return atual;
    atual = await contexto.get(conferirUrl(new URL(destino, atual.url()).href, config), {
      maxRedirects: 0,
    });
  }
  throw new ErroMensagemSegura('Limite de redirecionamentos da autenticação excedido.');
}

function actionFormulario(
  pagina: string,
  origem: string,
  config: ConfiguracaoAmbienteRegressao,
): string {
  const action = pagina.match(/<form\b[^>]*\baction\s*=\s*["']([^"']+)["']/i)?.[1];
  if (!action) throw new ErroMensagemSegura('Formulário de autenticação não encontrado.');
  return conferirUrl(new URL(action.replace(/&amp;/gi, '&'), origem).href, config);
}

async function enviarFormulario(
  contexto: APIRequestContext,
  resposta: APIResponse,
  config: ConfiguracaoAmbienteRegressao,
  dados: Record<string, string>,
): Promise<APIResponse> {
  const action = actionFormulario(await resposta.text(), resposta.url(), config);
  const envio = await contexto.post(action, { form: dados, maxRedirects: 0 });
  return seguirRedirecionamentos(envio, contexto, config);
}

interface AutorizacaoDispositivo {
  device_code: string;
  verification_uri_complete: string;
}

async function iniciarAutorizacao(
  contexto: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
): Promise<AutorizacaoDispositivo> {
  const url = `${config.oidcIssuerUrl}/protocol/openid-connect/auth/device`;
  const resposta = await contexto.post(url, {
    form: { client_id: config.oidcClientId, scope: 'openid' },
    maxRedirects: 0,
  });
  if (!resposta.ok())
    throw new ErroMensagemSegura(`Falha ao iniciar autenticação: HTTP ${resposta.status()}.`);
  return (await resposta.json()) as AutorizacaoDispositivo;
}

async function confirmarAutorizacao(
  contexto: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  papel: Papel,
  dispositivo: AutorizacaoDispositivo,
): Promise<void> {
  const url = conferirUrl(dispositivo.verification_uri_complete, config);
  const visita = await contexto.get(url, { maxRedirects: 0 });
  let pagina = await seguirRedirecionamentos(visita, contexto, config);
  pagina = await enviarFormulario(contexto, pagina, config, dadosLogin(config, papel));
  if ((await pagina.text()).includes('login-actions/consent')) {
    await enviarFormulario(contexto, pagina, config, { accept: 'Yes' });
  }
}

async function guardarToken(
  resposta: APIResponse,
  config: ConfiguracaoAmbienteRegressao,
  papel: Papel,
): Promise<string> {
  const corpo = (await resposta.json()) as { access_token?: string; expires_in?: number };
  if (!corpo.access_token)
    throw new ErroMensagemSegura(`Resposta de autenticação (${papel}) sem token.`);
  const expira = Date.now() + Math.min(200, corpo.expires_in ?? 200) * 1000;
  registrarToken(corpo.access_token, papel === 'candidato');
  tokens.set(chaveToken(config, papel), { token: corpo.access_token, expira });
  return corpo.access_token;
}

function formularioToken(
  config: ConfiguracaoAmbienteRegressao,
  dispositivo: AutorizacaoDispositivo,
) {
  return {
    grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    client_id: config.oidcClientId,
    device_code: dispositivo.device_code,
  };
}

async function trocarToken(
  contexto: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  papel: Papel,
  dispositivo: AutorizacaoDispositivo,
): Promise<string> {
  const url = `${config.oidcIssuerUrl}/protocol/openid-connect/token`;
  const form = formularioToken(config, dispositivo);
  const resposta = await contexto.post(url, { form, maxRedirects: 0 });
  if (!resposta.ok())
    throw new ErroMensagemSegura(`Falha ao autenticar (${papel}): HTTP ${resposta.status()}.`);
  return guardarToken(resposta, config, papel);
}

async function autorizarDispositivo(
  contexto: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  papel: Papel,
): Promise<string> {
  const dispositivo = await iniciarAutorizacao(contexto, config);
  await confirmarAutorizacao(contexto, config, papel, dispositivo);
  return trocarToken(contexto, config, papel, dispositivo);
}

function chaveToken(config: ConfiguracaoAmbienteRegressao, papel: Papel): string {
  const login = dadosLogin(config, papel);
  return JSON.stringify([
    config.oidcIssuerUrl,
    config.oidcClientId,
    papel,
    login.username,
    login.password,
  ]);
}

function tokenValido(config: ConfiguracaoAmbienteRegressao, papel: Papel): string | undefined {
  const token = tokens.get(chaveToken(config, papel));
  return token && token.expira > Date.now() ? token.token : undefined;
}

function erroAutenticacao(): never {
  throw new ErroMensagemSegura('Falha ao autenticar. Confira o acesso e a configuração.');
}

export async function obterTokenAcesso(
  _request: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  papel: Papel,
): Promise<string> {
  const token = tokenValido(config, papel);
  if (token) return token;
  const contexto = await requisicoes.newContext({ maxRedirects: 0 });
  try {
    return await autorizarDispositivo(contexto, config, papel).catch(erroAutenticacao);
  } finally {
    await contexto.dispose();
  }
}
