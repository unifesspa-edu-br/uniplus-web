import { formatCpfProgressive } from '@uniplus/shared-utils';
import { escapeRegExp, identidadeDoToken, mascararDocumentos } from '@uniplus/shared-e2e';
const PADRAO_BEARER = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const PADRAO_JWT = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;
const PADRAO_SEGREDO = /("(?:password|senha|access_token|client_secret)"\s*:\s*")[^"]*(")/gi;

const valoresSensiveis = new Set<string>();
const partesDeNome = new Set<string>();
const PARTICULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

export function registrarValorSensivel(valor: string | undefined): void {
  if (valor) valoresSensiveis.add(valor);
}

export function registrarToken(token: string, candidato: boolean): void {
  registrarValorSensivel(token);
  if (!candidato) return;
  try {
    const dados = identidadeDoToken(token);
    for (const chave of ['name', 'email', 'cpf'] as const) {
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
      if (parte && !PARTICULAS.has(parte.toLocaleLowerCase('pt-BR')))
        partesDeNome.add(parte.toLocaleLowerCase('pt-BR'));
    }
  }
  if (chave === 'cpf') {
    const digitos = valor.replace(/\D/g, '');
    registrarValorSensivel(digitos);
    if (digitos.length === 11) registrarValorSensivel(formatCpfProgressive(digitos));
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
    const literal = escapeRegExp(valor);
    texto = texto.replace(new RegExp(literal, 'gi'), () => '***');
  }
  return ocultarPartesDeNome(texto);
}

function ocultarPartesDeNome(texto: string): string {
  return texto.replace(/[\p{L}\p{N}_]+/gu, (palavra) =>
    partesDeNome.has(palavra.toLocaleLowerCase('pt-BR')) ? '***' : palavra,
  );
}

export function higienizarTextoRelatorio(texto: string): string {
  return mascararDocumentos(
    ocultarValores(texto)
      .replace(PADRAO_BEARER, 'Bearer ***')
      .replace(PADRAO_JWT, '***jwt***')
      .replace(PADRAO_SEGREDO, '$1***$2'),
  );
}
