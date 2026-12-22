/**
 * A referência do convite chega no fragmento do link (`#referencia=…`) e só pode sair do navegador
 * no corpo dos pedidos da API. Ela é retirada do endereço antes de a aplicação começar: a
 * verificação de sessão e o login levam ao provedor o endereço que estiver na barra, com o
 * fragmento, e o roteador o guarda.
 */
export const EVENTO_DE_CONVITE_RECEBIDO = 'convite-de-assinante-recebido';

const PARAMETRO = 'referencia=';
const CHAVE = 'uniplus.portal.convite-de-assinante';
const FORMATO = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** A última recebida: vale mesmo quando o navegador recusa gravá-la no `sessionStorage`. */
let naMemoria: string | null = null;

/**
 * Retira a referência do endereço que abriu a aplicação e dos que chegarem depois na mesma aba.
 * Chamar antes de `bootstrapApplication`: os ouvintes precisam vir antes dos do roteador.
 *
 * Devolve `true` quando a página vai ser recarregada e a aplicação não deve começar. Tirar da
 * barra não basta no carregamento: o navegador guarda o endereço com que carregou a página e o
 * cita nos avisos do console.
 */
export function receberConvitesPeloEndereco(navegador: Window): boolean {
  if (retirarReferenciaDoEndereco(navegador) && ficouNaAba(navegador)) {
    navegador.location.reload();
    return true;
  }
  ouvirConvitesNaMesmaAba(navegador);
  return false;
}

function ouvirConvitesNaMesmaAba(navegador: Window): void {
  const receber = (): void => {
    if (retirarReferenciaDoEndereco(navegador)) {
      navegador.dispatchEvent(new Event(EVENTO_DE_CONVITE_RECEBIDO));
    }
  };
  navegador.addEventListener('popstate', receber, true);
  navegador.addEventListener('hashchange', receber, true);
}

/** Recarregar só é possível quando o convite sobrevive ao recarregamento. */
function ficouNaAba(navegador: Window): boolean {
  const leitura = noArmazenamento(navegador, (armazenamento) => armazenamento.getItem(CHAVE));
  return leitura.feito && leitura.valor !== null;
}

/** Devolve `false` quando o endereço não traz referência. O resto do fragmento fica como está. */
export function retirarReferenciaDoEndereco(navegador: Window): boolean {
  const pares = navegador.location.hash.slice(1).split('&');
  const doConvite = pares.find((par) => par.startsWith(PARAMETRO));
  if (doConvite === undefined) return false;
  const restante = pares.filter((par) => !par.startsWith(PARAMETRO)).join('&');
  const { pathname, search } = navegador.location;
  const endereco = `${pathname}${search}${restante ? `#${restante}` : ''}`;
  navegador.history.replaceState(navegador.history.state, '', endereco);
  guardar(navegador, doConvite.slice(PARAMETRO.length));
  return true;
}

/** A referência guardada nesta aba, ou `null` quando não há ou está fora do formato. */
export function referenciaDoConvite(navegador: Window): string | null {
  const guardada = lerGuardada(navegador);
  return guardada !== null && FORMATO.test(guardada) ? guardada : null;
}

/** Só apaga a referência indicada: um convite mais novo, recebido nesse intervalo, continua. */
export function esquecerReferencia(navegador: Window, referencia: string): void {
  if (lerGuardada(navegador) !== referencia) return;
  naMemoria = null;
  noArmazenamento(navegador, (armazenamento) => armazenamento.removeItem(CHAVE));
}

/** Falso quando o navegador não deixa guardar o convite enquanto a pessoa entra na conta. */
export function guardaDeConviteDisponivel(navegador: Window): boolean {
  return noArmazenamento(navegador, (armazenamento) => armazenamento.getItem(CHAVE)).feito;
}

function guardar(navegador: Window, referencia: string): void {
  naMemoria = referencia;
  noArmazenamento(navegador, (armazenamento) => {
    // Retira antes: se a gravação falhar, o convite anterior não volta ao recarregar.
    armazenamento.removeItem(CHAVE);
    armazenamento.setItem(CHAVE, referencia);
  });
}

function lerGuardada(navegador: Window): string | null {
  if (naMemoria !== null) return naMemoria;
  const leitura = noArmazenamento(navegador, (armazenamento) => armazenamento.getItem(CHAVE));
  return leitura.feito ? leitura.valor : null;
}

type NoArmazenamento<T> = { feito: true; valor: T } | { feito: false };

/** O navegador lança exceção quando o armazenamento está bloqueado. */
function noArmazenamento<T>(
  navegador: Window,
  acao: (armazenamento: Storage) => T,
): NoArmazenamento<T> {
  try {
    return { feito: true, valor: acao(navegador.sessionStorage) };
  } catch {
    return { feito: false };
  }
}
