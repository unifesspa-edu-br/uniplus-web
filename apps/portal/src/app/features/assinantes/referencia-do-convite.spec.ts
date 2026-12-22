import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EVENTO_DE_CONVITE_RECEBIDO,
  esquecerReferencia,
  guardaDeConviteDisponivel,
  receberConvitesPeloEndereco,
  referenciaDoConvite,
  retirarReferenciaDoEndereco,
} from './referencia-do-convite';

const PRIMEIRA = '01960000-0000-7000-8000-0000000000a1';
const SEGUNDA = '01960000-0000-7000-8000-0000000000a2';
const PAGINA = '/portal/assinantes/aceite';

function irPara(endereco: string): void {
  window.history.replaceState({ navigationId: 7 }, '', endereco);
}

describe('referência do convite de assinante', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    irPara(PAGINA);
  });

  afterEach(() => vi.restoreAllMocks());

  it('sai do endereço, na mesma entrada do histórico, e fica guardada na aba', () => {
    irPara(`${PAGINA}?origem=email#referencia=${PRIMEIRA}`);
    const entradas = window.history.length;

    expect(retirarReferenciaDoEndereco(window)).toBe(true);

    expect(window.location.href).not.toContain(PRIMEIRA);
    expect(window.location.pathname + window.location.search).toBe(`${PAGINA}?origem=email`);
    expect(window.location.hash).toBe('');
    expect(window.history.length).toBe(entradas);
    expect(window.history.state).toEqual({ navigationId: 7 });
    expect(referenciaDoConvite(window)).toBe(PRIMEIRA);
  });

  it('preserva o que o provedor de login devolve no mesmo fragmento', () => {
    irPara(`${PAGINA}#state=abc&referencia=${PRIMEIRA}&code=x%2By`);

    retirarReferenciaDoEndereco(window);

    expect(window.location.hash).toBe('#state=abc&code=x%2By');
  });

  it('não muda o endereço sem referência', () => {
    irPara(`${PAGINA}#conteudo`);

    expect(retirarReferenciaDoEndereco(window)).toBe(false);

    expect(window.location.hash).toBe('#conteudo');
  });

  it('um link fora do formato substitui o convite anterior', () => {
    irPara(`${PAGINA}#referencia=${PRIMEIRA}`);
    retirarReferenciaDoEndereco(window);
    irPara(`${PAGINA}#referencia=nao-e-um-identificador`);
    retirarReferenciaDoEndereco(window);

    expect(referenciaDoConvite(window)).toBeNull();
  });

  it('esquecer um convite não apaga o que chegou depois', () => {
    irPara(`${PAGINA}#referencia=${SEGUNDA}`);
    retirarReferenciaDoEndereco(window);

    esquecerReferencia(window, PRIMEIRA);
    expect(referenciaDoConvite(window)).toBe(SEGUNDA);

    esquecerReferencia(window, SEGUNDA);
    expect(referenciaDoConvite(window)).toBeNull();
  });

  it('retira a referência de um link que chega na mesma aba, antes dos ouvintes seguintes', () => {
    receberConvitesPeloEndereco(window);
    const vistoDepois: string[] = [];
    const avisos = vi.fn();
    const ouvinteSeguinte = (): void => void vistoDepois.push(window.location.href);
    window.addEventListener('popstate', ouvinteSeguinte);
    window.addEventListener(EVENTO_DE_CONVITE_RECEBIDO, avisos);
    irPara(`${PAGINA}#referencia=${SEGUNDA}`);

    window.dispatchEvent(new PopStateEvent('popstate'));
    window.dispatchEvent(new HashChangeEvent('hashchange'));

    expect(vistoDepois).toHaveLength(1);
    expect(vistoDepois[0]).not.toContain(SEGUNDA);
    expect(avisos).toHaveBeenCalledTimes(1);
    expect(referenciaDoConvite(window)).toBe(SEGUNDA);
    window.removeEventListener('popstate', ouvinteSeguinte);
    window.removeEventListener(EVENTO_DE_CONVITE_RECEBIDO, avisos);
  });

  it('se só a gravação falhar, usa o link recebido e não o anterior', () => {
    irPara(`${PAGINA}#referencia=${PRIMEIRA}`);
    retirarReferenciaDoEndereco(window);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('sem espaço', 'QuotaExceededError');
    });
    irPara(`${PAGINA}#referencia=${SEGUNDA}`);

    retirarReferenciaDoEndereco(window);

    expect(referenciaDoConvite(window)).toBe(SEGUNDA);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('com o armazenamento bloqueado, ainda tira a referência do endereço e a usa até recarregar', () => {
    for (const metodo of ['getItem', 'setItem', 'removeItem'] as const) {
      vi.spyOn(Storage.prototype, metodo).mockImplementation(() => {
        throw new DOMException('bloqueado', 'SecurityError');
      });
    }
    const console_ = vi.spyOn(console, 'error');
    irPara(`${PAGINA}#referencia=${PRIMEIRA}`);

    retirarReferenciaDoEndereco(window);

    expect(window.location.hash).toBe('');
    expect(referenciaDoConvite(window)).toBe(PRIMEIRA);
    expect(guardaDeConviteDisponivel(window)).toBe(false);
    expect(console_).not.toHaveBeenCalled();
    esquecerReferencia(window, PRIMEIRA);
    expect(referenciaDoConvite(window)).toBeNull();
  });
});
