import cenarios from '../../dados/cenarios-inscricao.json';

const PADRAO_CPF_FORMATADO = /\b\d{3}\.(\d{3})\.(\d{3})-\d{2}\b/g;
const PADRAO_CPF_DIGITOS = /\b(\d{3})(\d{3})(\d{3})(\d{2})\b/g;
const PADRAO_BEARER = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const PADRAO_JWT = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;
const PADRAO_SEGREDO = /("(?:password|senha|access_token|client_secret)"\s*:\s*")[^"]*(")/gi;

export function mascararCpf(texto: string): string {
  return texto
    .replace(PADRAO_CPF_FORMATADO, '***.$1.$2-**')
    .replace(PADRAO_CPF_DIGITOS, '***.$2.$3-**');
}

const valoresSensiveis = new Set<string>();
const partesDeNome = new Set<string>();
const codigosDeTermos = new Set(
  Object.values(cenarios.editais).flatMap((edital) => edital.termosInscricao),
);

export function registrarValorSensivel(valor: string | undefined): void {
  if (valor) valoresSensiveis.add(valor);
}

export function registrarToken(token: string, candidato: boolean): void {
  registrarValorSensivel(token);
  if (!candidato) return;
  try {
    const dados = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'));
    for (const chave of ['name', 'email', 'cpf']) {
      if (typeof dados[chave] === 'string') registrarIdentidade(chave, dados[chave]);
    }
  } catch {
    return;
  }
}

function registrarIdentidade(chave: string, valor: string): void {
  registrarValorSensivel(valor);
  if (chave === 'name') {
    for (const parte of valor.split(/\s+/u)) {
      if (parte) partesDeNome.add(parte);
    }
  }
  if (chave === 'cpf') {
    const digitos = valor.replace(/\D/g, '');
    registrarValorSensivel(digitos);
    if (digitos.length === 11)
      registrarValorSensivel(digitos.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4'));
  }
}

function valoresDoAmbiente(): string[] {
  return Object.entries(process.env)
    .filter(([chave]) => /^REGRESSAO_.*(?:USUARIO|SENHA)/i.test(chave))
    .map(([, valor]) => valor ?? '')
    .filter(Boolean);
}

function ocultarValores(texto: string): string {
  const valores = [...valoresSensiveis, ...valoresDoAmbiente()].sort((a, b) => b.length - a.length);
  for (const valor of valores) {
    const literal = valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    texto = texto.replace(new RegExp(literal, 'gi'), () => '***');
  }
  return ocultarPartesDeNome(texto);
}

function ocultarPartesDeNome(texto: string): string {
  return texto.replace(/[\p{L}\p{N}_]+/gu, (palavra) => {
    if (codigosDeTermos.has(palavra)) return palavra;
    return palavra
      .split('_')
      .map((parte) =>
        [...partesDeNome].some(
          (nome) => nome.toLocaleLowerCase('pt-BR') === parte.toLocaleLowerCase('pt-BR'),
        )
          ? '***'
          : parte,
      )
      .join('_');
  });
}

export function higienizarTextoRelatorio(texto: string): string {
  return mascararCpf(ocultarValores(texto))
    .replace(PADRAO_BEARER, 'Bearer ***')
    .replace(PADRAO_JWT, '***jwt***')
    .replace(PADRAO_SEGREDO, '$1***$2');
}
