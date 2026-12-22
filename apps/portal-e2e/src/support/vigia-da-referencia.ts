import { expect, type BrowserContext, type Request } from '@playwright/test';

/** Só a consulta e o aceite, por `POST` na API do Uni+, podem levar a referência no corpo. */
const API_DO_PORTAL = 'http://localhost:5000/api/configuracao/convites-de-assinante';
const PEDIDOS_QUE_LEVAM_A_REFERENCIA = [`${API_DO_PORTAL}/consulta`, `${API_DO_PORTAL}/aceite`];

export interface VigiaDaReferencia {
  /** Nenhum pedido levou a referência, e o console não a citou. */
  readonly conferir: (referencia: string) => void;
  /** Só os pedidos, para o caso em que a página não pode ser recarregada no endereço limpo. */
  readonly conferirPedidos: (referencia: string) => void;
}

/**
 * Registra tudo o que sai do navegador (endereços, cabeçalhos e corpos) e o que vai ao console,
 * para conferir que a referência do convite só saiu no corpo dos dois pedidos da API.
 */
export function vigiarReferencia(contexto: BrowserContext): VigiaDaReferencia {
  const { pedidos, console_ } = registrar(contexto);
  const conferirPedidos = (referencia: string): void => {
    // Sem pedido registrado, a conferência não provaria nada.
    expect(pedidos.length).toBeGreaterThan(0);
    expect(pedidos.filter((pedido) => leva(pedido, referencia))).toHaveLength(0);
  };
  return {
    conferirPedidos,
    conferir: (referencia) => {
      conferirPedidos(referencia);
      expect(console_.filter((texto) => texto.includes(referencia))).toHaveLength(0);
    },
  };
}

function registrar(contexto: BrowserContext): { pedidos: Request[]; console_: string[] } {
  const pedidos: Request[] = [];
  const console_: string[] = [];
  contexto.on('request', (pedido) => pedidos.push(pedido));
  contexto.on('console', (mensagem) => console_.push(mensagem.text()));
  contexto.on('weberror', (erro) => console_.push(erro.error().message));
  return { pedidos, console_ };
}

/** O fragmento não vai ao servidor; tudo o que vai é o resto do endereço, cabeçalhos e corpo. */
function leva(pedido: Request, referencia: string): boolean {
  const [endereco = ''] = pedido.url().split('#');
  const cabecalhos = Object.values(pedido.headers()).join('\n');
  const naApi = pedido.method() === 'POST' && PEDIDOS_QUE_LEVAM_A_REFERENCIA.includes(endereco);
  const corpo = naApi ? '' : (pedido.postData() ?? '');
  return [endereco, cabecalhos, corpo].some((parte) => parte.includes(referencia));
}
