import type {
  AmbienteRegressao,
  ConfiguracaoAmbienteRegressao,
  CredenciaisRegressao,
  ModoExecucaoRegressao,
} from './tipos';

const AMBIENTES_PROIBIDOS = ['prd', 'prod', 'producao', 'produção', 'production'];
export const HOST_PROXY_LOCAL = '127.0.0.1';

const HOSTS_PERMITIDOS_POR_AMBIENTE: Readonly<Record<AmbienteRegressao, readonly string[]>> = {
  local: ['localhost', '127.0.0.1', '[::1]'],
  hml: [
    'uniplus-api-hml.unifesspa.edu.br',
    'uniplus-hml.unifesspa.edu.br',
    'uniplus-oidc-hml.unifesspa.edu.br',
    'uniplus-arquivos-hml.unifesspa.edu.br',
    'geo-api-hml.unifesspa.edu.br',
  ],
};

const PADROES_AMBIENTE = {
  local: {
    apiBaseUrl: 'http://localhost:5000',
    portalBaseUrl: 'http://localhost:4202',
    oidcIssuerUrl: 'http://localhost:8080/realms/unifesspa',
    oidcClientId: 'uniplus-instalacao-roteiros',
  },
  hml: {
    apiBaseUrl: 'https://uniplus-api-hml.unifesspa.edu.br',
    portalBaseUrl: 'https://uniplus-hml.unifesspa.edu.br/portal',
    oidcIssuerUrl: 'https://uniplus-oidc-hml.unifesspa.edu.br/auth/realms/unifesspa',
    oidcClientId: 'uniplus-instalacao-roteiros',
  },
} as const;

const CHAVES_CREDENCIAIS = [
  'REGRESSAO_ADMIN_USUARIO',
  'REGRESSAO_ADMIN_SENHA',
  'REGRESSAO_CANDIDATO_USUARIO',
  'REGRESSAO_CANDIDATO_SENHA',
] as const;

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

function exigirCredenciais(env: NodeJS.ProcessEnv): CredenciaisRegressao {
  const faltantes = CHAVES_CREDENCIAIS.filter((chave) => !lerVariavel(env, chave));
  if (faltantes.length > 0) {
    throw new Error(
      `Faltam as credenciais das pessoas de teste nas variáveis de ambiente: ${faltantes.join(', ')}.`,
    );
  }
  return {
    usuarioAdmin: lerVariavel(env, 'REGRESSAO_ADMIN_USUARIO'),
    senhaAdmin: lerVariavel(env, 'REGRESSAO_ADMIN_SENHA'),
    usuarioCandidato: lerVariavel(env, 'REGRESSAO_CANDIDATO_USUARIO'),
    senhaCandidato: lerVariavel(env, 'REGRESSAO_CANDIDATO_SENHA'),
  };
}

function resolverModo(env: NodeJS.ProcessEnv): {
  readonly modo: ModoExecucaoRegressao;
  readonly processoIdPsr?: string;
  readonly processoIdMedicina?: string;
} {
  const processoIdPsr =
    lerVariavel(env, 'PROCESSO_ID_PSR') || lerVariavel(env, 'PROCESSO_ID') || undefined;
  const processoIdMedicina = lerVariavel(env, 'PROCESSO_ID_MEDICINA') || undefined;
  const modo: ModoExecucaoRegressao =
    processoIdPsr || processoIdMedicina ? 'processo-existente' : 'isolado';
  return { modo, processoIdPsr, processoIdMedicina };
}

function resolverUrls(ambiente: AmbienteRegressao, env: NodeJS.ProcessEnv) {
  const padroes = PADROES_AMBIENTE[ambiente];
  const apiBaseUrl = lerVariavel(env, 'REGRESSAO_API_URL') || padroes.apiBaseUrl;
  const portalBaseUrl = lerVariavel(env, 'REGRESSAO_PORTAL_URL') || padroes.portalBaseUrl;
  const oidcIssuerUrl = lerVariavel(env, 'REGRESSAO_OIDC_ISSUER_URL') || padroes.oidcIssuerUrl;
  validarHostPermitido('REGRESSAO_API_URL', apiBaseUrl, ambiente);
  validarHostPermitido('REGRESSAO_PORTAL_URL', portalBaseUrl, ambiente);
  validarHostPermitido('REGRESSAO_OIDC_ISSUER_URL', oidcIssuerUrl, ambiente);
  const oidcClientId = lerVariavel(env, 'REGRESSAO_OIDC_CLIENT_ID') || padroes.oidcClientId;
  return { apiBaseUrl, portalBaseUrl, oidcIssuerUrl, oidcClientId };
}

export function carregarConfiguracaoAmbiente(
  env: NodeJS.ProcessEnv = process.env,
): ConfiguracaoAmbienteRegressao {
  const ambiente = normalizarAmbiente(env['REGRESSAO_AMBIENTE']);
  const urls = resolverUrls(ambiente, env);
  const credenciais = exigirCredenciais(env);
  const modoInfo = resolverModo(env);
  return { ambiente, ...urls, ...modoInfo, credenciais };
}
