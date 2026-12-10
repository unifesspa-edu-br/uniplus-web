import type {
  AmbienteRegressao,
  ConfiguracaoAmbienteRegressao,
  CredenciaisRegressao,
  ModoExecucaoRegressao,
  ModoEProcessos,
} from './tipos';

const AMBIENTES_PROIBIDOS = ['prd', 'prod', 'producao', 'produção', 'production'];
export const HOST_PROXY_LOCAL = '127.0.0.1';

const ORIGENS_PADRAO = {
  local: {
    api: 'http://localhost:5000',
    portal: 'http://localhost:4202',
    oidc: 'http://localhost:8080',
    arquivos: 'http://localhost:9000',
  },
  hml: {
    api: 'https://uniplus-api-hml.unifesspa.edu.br',
    portal: 'https://uniplus-hml.unifesspa.edu.br',
    oidc: 'https://uniplus-oidc-hml.unifesspa.edu.br',
    arquivos: 'https://uniplus-arquivos-hml.unifesspa.edu.br',
    geo: 'https://geo-api-hml.unifesspa.edu.br',
  },
} as const;

const HOSTS_PERMITIDOS_POR_AMBIENTE: Readonly<Record<AmbienteRegressao, readonly string[]>> = {
  local: ['localhost', '127.0.0.1', '[::1]'],
  hml: Object.values(ORIGENS_PADRAO.hml).map((origem) => new URL(origem).hostname),
};

const PADROES_AMBIENTE = {
  local: {
    apiBaseUrl: ORIGENS_PADRAO.local.api,
    portalBaseUrl: ORIGENS_PADRAO.local.portal,
    oidcIssuerUrl: `${ORIGENS_PADRAO.local.oidc}/realms/unifesspa`,
  },
  hml: {
    apiBaseUrl: ORIGENS_PADRAO.hml.api,
    portalBaseUrl: `${ORIGENS_PADRAO.hml.portal}/portal`,
    oidcIssuerUrl: `${ORIGENS_PADRAO.hml.oidc}/auth/realms/unifesspa`,
  },
} as const;

const VARIAVEL_DO_SERVICO: Record<keyof typeof ORIGENS_PADRAO.local, string> = {
  api: 'REGRESSAO_API_URL',
  portal: 'REGRESSAO_PORTAL_URL',
  oidc: 'REGRESSAO_OIDC_ISSUER_URL',
  arquivos: 'REGRESSAO_ARQUIVOS_URL',
};

const CHAVES_CREDENCIAIS = {
  usuarioAdmin: 'REGRESSAO_ADMIN_USUARIO',
  senhaAdmin: 'REGRESSAO_ADMIN_SENHA',
  usuarioCandidato: 'REGRESSAO_CANDIDATO_USUARIO',
  senhaCandidato: 'REGRESSAO_CANDIDATO_SENHA',
} as const;

function lerVariavel(env: NodeJS.ProcessEnv, chave: string): string {
  return (env[chave] ?? '').trim();
}

export function normalizarAmbiente(valorBruto: string | undefined): AmbienteRegressao {
  const valor = (valorBruto ?? 'local').trim().toLowerCase();
  if (AMBIENTES_PROIBIDOS.includes(valor)) {
    throw new Error(
      'Execução contra produção não é permitida. Escolha REGRESSAO_AMBIENTE=local ou REGRESSAO_AMBIENTE=hml.',
    );
  }
  if (valor === 'local' || valor === 'hml') {
    return valor;
  }
  throw new Error(
    `Ambiente inválido "${valorBruto ?? ''}". Use REGRESSAO_AMBIENTE=local ou REGRESSAO_AMBIENTE=hml.`,
  );
}

export function lerAmbiente(env: NodeJS.ProcessEnv = process.env): AmbienteRegressao {
  return normalizarAmbiente(env['REGRESSAO_AMBIENTE']);
}

export function capturarMidiaEmSucesso(env: NodeJS.ProcessEnv = process.env): boolean {
  return env['REGRESSAO_CAPTURAR_MIDIA_SUCESSO'] === 'true';
}

export function argumentoResolucaoHosts(ambiente: AmbienteRegressao): string {
  const hosts = new Set([...HOSTS_PERMITIDOS_POR_AMBIENTE[ambiente], HOST_PROXY_LOCAL]);
  const excecoes = [...hosts].map((host) => `EXCLUDE ${host}`);
  return `--host-resolver-rules=${['MAP * ~NOTFOUND', ...excecoes].join(', ')}`;
}

function exigirProtocoloSeguro(nome: string, url: URL, ambiente: AmbienteRegressao): void {
  if (ambiente === 'hml' && url.protocol !== 'https:')
    throw new Error(`${nome} deve usar HTTPS em homologação.`);
}

export function validarHostPermitido(
  nomeVariavel: string,
  url: string,
  ambiente: AmbienteRegressao,
): void {
  const parsed = new URL(url.trim());
  exigirProtocoloSeguro(nomeVariavel, parsed, ambiente);
  const permitido = HOSTS_PERMITIDOS_POR_AMBIENTE[ambiente].includes(parsed.hostname);
  if (!permitido) {
    throw new Error(
      `Execução contra produção ou host não autorizado não é permitida: ${nomeVariavel} (${parsed.hostname}) não pertence à lista permitida de ${ambiente}.`,
    );
  }
}

function enderecoConfigurado(
  env: NodeJS.ProcessEnv,
  servico: keyof typeof VARIAVEL_DO_SERVICO,
  padrao: string,
): string {
  return lerVariavel(env, VARIAVEL_DO_SERVICO[servico]) || padrao;
}

function origemLocal(servico: keyof typeof VARIAVEL_DO_SERVICO, env: NodeJS.ProcessEnv): string {
  const endereco = enderecoConfigurado(env, servico, ORIGENS_PADRAO.local[servico]);
  return urlConferida('Origem', VARIAVEL_DO_SERVICO[servico], endereco, 'local').origin;
}

function exigirUrlValida(nome: string, url: URL): void {
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    throw new Error(`${nome}: destino inválido.`);
}

function urlConferida(
  nome: string,
  nomeHost: string,
  endereco: string,
  ambiente: AmbienteRegressao,
): URL {
  const url = new URL(endereco.trim());
  exigirUrlValida(nome, url);
  validarHostPermitido(nomeHost, url.href, ambiente);
  return url;
}

export function origensPermitidas(
  ambiente: AmbienteRegressao,
  env: NodeJS.ProcessEnv = process.env,
): Set<string> {
  if (ambiente === 'hml') return new Set(Object.values(ORIGENS_PADRAO.hml));
  const servicos = Object.keys(ORIGENS_PADRAO.local) as (keyof typeof ORIGENS_PADRAO.local)[];
  return new Set(servicos.map((servico) => origemLocal(servico, env)));
}

function montarDestino(origem: string, destino: URL): URL {
  const resultado = new URL(origem);
  resultado.pathname = destino.pathname;
  resultado.search = destino.search;
  return resultado;
}

export function validarDestino(
  nome: string,
  url: string,
  ambiente: AmbienteRegressao,
  origens: ReadonlySet<string> = origensPermitidas(ambiente),
): URL {
  const destino = urlConferida(nome, nome, url, ambiente);
  const origem = [...origens].find((permitida) => permitida === destino.origin);
  if (!origem) throw new Error(`${nome}: origem não autorizada.`);
  return montarDestino(origem, destino);
}

export function validarDestinoDaTela(
  url: string,
  ambiente: AmbienteRegressao,
  origens?: ReadonlySet<string>,
): URL {
  return validarDestino('Destino da tela', url, ambiente, origens);
}

function exigirCredenciais(env: NodeJS.ProcessEnv): CredenciaisRegressao {
  const faltantes = Object.values(CHAVES_CREDENCIAIS).filter((chave) => !lerVariavel(env, chave));
  if (faltantes.length > 0) {
    throw new Error(
      `Faltam as credenciais das pessoas de teste nas variáveis de ambiente: ${faltantes.join(', ')}.`,
    );
  }
  return {
    usuarioAdmin: lerVariavel(env, CHAVES_CREDENCIAIS.usuarioAdmin),
    senhaAdmin: lerVariavel(env, CHAVES_CREDENCIAIS.senhaAdmin),
    usuarioCandidato: lerVariavel(env, CHAVES_CREDENCIAIS.usuarioCandidato),
    senhaCandidato: lerVariavel(env, CHAVES_CREDENCIAIS.senhaCandidato),
  };
}

function resolverModo(env: NodeJS.ProcessEnv): ModoEProcessos {
  const processoIdPsr =
    lerVariavel(env, 'PROCESSO_ID_PSR') || lerVariavel(env, 'PROCESSO_ID') || undefined;
  const processoIdMedicina = lerVariavel(env, 'PROCESSO_ID_MEDICINA') || undefined;
  const modo: ModoExecucaoRegressao =
    processoIdPsr || processoIdMedicina ? 'processo-existente' : 'isolado';
  return { modo, processoIdPsr, processoIdMedicina };
}

function resolverUrls(ambiente: AmbienteRegressao, env: NodeJS.ProcessEnv) {
  const padroes = PADROES_AMBIENTE[ambiente];
  const apiBaseUrl = enderecoConfigurado(env, 'api', padroes.apiBaseUrl);
  const portalBaseUrl = enderecoConfigurado(env, 'portal', padroes.portalBaseUrl);
  const oidcIssuerUrl = enderecoConfigurado(env, 'oidc', padroes.oidcIssuerUrl);
  const origens = origensPermitidas(ambiente, env);
  validarDestino(VARIAVEL_DO_SERVICO.api, apiBaseUrl, ambiente, origens);
  validarDestino(VARIAVEL_DO_SERVICO.portal, portalBaseUrl, ambiente, origens);
  validarDestino(VARIAVEL_DO_SERVICO.oidc, oidcIssuerUrl, ambiente, origens);
  const oidcClientId =
    lerVariavel(env, 'REGRESSAO_OIDC_CLIENT_ID') || 'uniplus-instalacao-roteiros';
  return { apiBaseUrl, portalBaseUrl, oidcIssuerUrl, oidcClientId };
}

export function carregarConfiguracaoAmbiente(
  env: NodeJS.ProcessEnv = process.env,
): ConfiguracaoAmbienteRegressao {
  const ambiente = lerAmbiente(env);
  const urls = resolverUrls(ambiente, env);
  const credenciais = exigirCredenciais(env);
  const modoInfo = resolverModo(env);
  return { ambiente, ...urls, ...modoInfo, credenciais };
}
