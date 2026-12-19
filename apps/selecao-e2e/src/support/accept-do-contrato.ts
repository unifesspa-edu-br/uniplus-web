import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Operacao = { responses?: Record<string, { content?: Record<string, unknown> }> };
type Contrato = { paths: Record<string, Record<string, Operacao>> };

const contrato = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../../../libs/shared-data/openapi/selecao.openapi.json'),
    'utf8',
  ),
) as Contrato;

function caminhoCompativel(modelo: string, caminho: string): boolean {
  const partes = modelo
    .split('/')
    .map((parte) =>
      /^\{[^}]+\}$/.test(parte) ? '[^/]+' : parte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    );
  return new RegExp(`^${partes.join('/')}$`).test(caminho);
}

function tiposDaOperacao(metodo: string, url: string): string[] | undefined {
  const caminho = new URL(url, 'http://localhost').pathname;
  const entrada = Object.entries(contrato.paths).find(
    ([modelo, operacoes]) => caminhoCompativel(modelo, caminho) && operacoes[metodo.toLowerCase()],
  );
  if (!entrada) return undefined;
  const respostas = entrada[1][metodo.toLowerCase()].responses ?? {};
  return Object.entries(respostas)
    .filter(([status]) => /^2\d\d$/.test(status))
    .flatMap(([, resposta]) => Object.keys(resposta.content ?? {}))
    .filter((tipo) => tipo.toLowerCase().startsWith('application/vnd.uniplus.'));
}

function tipoAceito(item: string): string | undefined {
  const [tipo, ...parametros] = item
    .toLowerCase()
    .split(';')
    .map((parte) => parte.trim());
  const qualidade = parametros.find((parte) => /^q\s*=/.test(parte));
  if (qualidade && Number(qualidade.split('=')[1]) === 0) return undefined;
  return tipo;
}

export function recusaPeloAccept(metodo: string, url: string, accept?: string): boolean {
  if (!accept) return false;
  const declarados = tiposDaOperacao(metodo, url);
  if (!declarados) return false;
  const pedidos = accept
    .split(',')
    .map(tipoAceito)
    .filter((tipo) => tipo !== undefined);
  if (pedidos.some((tipo) => tipoPermitido(tipo, declarados))) return false;
  return pedidos.some((tipo) => tipo.startsWith('application/vnd.uniplus.'));
}

function tipoPermitido(tipo: string, declarados: string[]): boolean {
  return tipo === '*/*' || tipo === 'application/json' || declarados.includes(tipo);
}
