import { afterEach, describe, expect, it } from 'vitest';
import { problema } from '../ofertas-curso.testing';
import {
  BASE,
  MEDICINA,
  TURMAS_DE_MEDICINA,
  URL_DA_OFERTA,
  URL_DAS_TURMAS,
  abrirTurmas,
  type PaginaDasTurmas,
} from './turmas-de-ingresso.testing';

const OUTRA = '01960000-0000-7000-0000-0000000000e9';
const URL_DA_OFERTA_NOVA = `${BASE}/api/configuracao/ofertas-curso/${OUTRA}`;
const URL_DAS_TURMAS_NOVAS = `${URL_DA_OFERTA_NOVA}/turmas`;

const tentarNovamente = (pagina: PaginaDasTurmas): HTMLButtonElement | undefined =>
  Array.from(pagina.raiz.querySelectorAll('button')).find((botao) =>
    botao.textContent?.includes('Tentar novamente'),
  );
const situacao = (pagina: PaginaDasTurmas): string =>
  pagina.raiz.querySelector('ui-situacao-da-nova-tentativa')?.textContent?.trim() ?? '';

/** Descarta pedidos antigos que o Angular não cancelou antes de atender os da oferta nova. */
function atenderAntigos(pagina: PaginaDasTurmas, url: string): void {
  for (const req of pagina.http.match(url).filter((r) => !r.cancelled)) {
    req.flush(...problema(500));
  }
}

describe('TurmasDeIngressoPage — troca da oferta durante a tentativa', () => {
  let pagina: PaginaDasTurmas;

  afterEach(() => {
    for (const req of pagina.http.match(() => true).filter((r) => !r.cancelled))
      req.flush(...problema(500));
    pagina.http.verify();
  });

  it('a primeira falha da oferta nova não é anunciada como nova tentativa repetida', async () => {
    pagina = await abrirTurmas();
    pagina.http.expectOne(URL_DA_OFERTA).flush(MEDICINA);
    pagina.http.expectOne(URL_DAS_TURMAS).flush(...problema(500));
    await pagina.propagar();

    const tentarA = tentarNovamente(pagina);
    expect(tentarA).toBeDefined();
    tentarA?.click();
    await pagina.propagar();

    await pagina.irPara(OUTRA);
    atenderAntigos(pagina, URL_DA_OFERTA);
    atenderAntigos(pagina, URL_DAS_TURMAS);
    await pagina.propagar();
    pagina.http.expectOne(URL_DA_OFERTA_NOVA).flush({ ...MEDICINA, id: OUTRA });
    pagina.http.expectOne(URL_DAS_TURMAS_NOVAS).flush(...problema(500));
    await pagina.propagar();

    expect(pagina.texto()).not.toContain('também falhou');
    expect(situacao(pagina)).toBe('');

    const tentarB = tentarNovamente(pagina);
    expect(tentarB).toBeDefined();
    tentarB?.click();
    await pagina.propagar();
    const novaOferta = pagina.http.expectOne(URL_DA_OFERTA_NOVA);
    const novasTurmas = pagina.http.expectOne(URL_DAS_TURMAS_NOVAS);
    expect(situacao(pagina)).toContain('Tentando novamente');
    novaOferta.flush({ ...MEDICINA, id: OUTRA });
    novasTurmas.flush(TURMAS_DE_MEDICINA);
    await pagina.propagar();
    expect(pagina.texto()).toContain('Medicina 2027 — turma 1');
    expect(situacao(pagina)).toBe('');
  });
});
