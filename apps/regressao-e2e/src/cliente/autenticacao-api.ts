import type { APIRequestContext } from '@playwright/test';
import type { ConfiguracaoAmbienteRegressao } from '../config/tipos';

interface RespostaTokenOidc {
  readonly access_token?: string;
}

function dadosLogin(config: ConfiguracaoAmbienteRegressao, papel: 'admin' | 'candidato') {
  const { credenciais } = config;
  return papel === 'admin'
    ? { username: credenciais.usuarioAdmin, password: credenciais.senhaAdmin }
    : { username: credenciais.usuarioCandidato, password: credenciais.senhaCandidato };
}

async function extrairToken(
  resposta: { ok(): boolean; status(): number; json(): Promise<unknown> },
  papel: 'admin' | 'candidato',
): Promise<string> {
  if (!resposta.ok()) {
    throw new Error(`Falha ao autenticar (${papel}): HTTP ${resposta.status()}.`);
  }
  const corpo = (await resposta.json()) as RespostaTokenOidc;
  if (!corpo.access_token) {
    throw new Error(`Resposta de autenticação (${papel}) veio sem token de acesso.`);
  }
  return corpo.access_token;
}

export async function obterTokenAcesso(
  request: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  papel: 'admin' | 'candidato',
): Promise<string> {
  const login = dadosLogin(config, papel);
  const resposta = await request.post(config.oidcTokenUrl, {
    form: { grant_type: 'password', client_id: config.oidcClientId, ...login },
  });
  return extrairToken(resposta, papel);
}
