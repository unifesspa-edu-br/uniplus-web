import { TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CALENDARIO_ANTERIOR,
  CALENDARIO_VIGENTE,
  CALENDARIO_VIGENTE_SEM_COBERTURA,
  CONFLITO_DE_CONCORRENCIA,
  ESCRITA,
  LISTA,
  PaginaDaLista,
  TITULO_DA_LISTA,
  montarLista,
  problema,
  semConteudo,
} from './calendarios.testing';

const MOTIVO = 'Aguarde a atualização da lista terminar.';
const AVISO = '[data-testid="aviso-da-atualizacao"]';
const REMOCAO = `${ESCRITA}/${CALENDARIO_ANTERIOR.id}`;
const URL_DA_ESCRITA = { remocao: REMOCAO, vigencia: `${REMOCAO}/vigente` } as const;
const COM_O_ANTERIOR_VIGENTE = [
  { ...CALENDARIO_VIGENTE, vigente: false },
  { ...CALENDARIO_ANTERIOR, vigente: true },
];
const conflito = () => problema(409, { code: CONFLITO_DE_CONCORRENCIA, title: 'Conflito' });

type Confirmacao = keyof typeof URL_DA_ESCRITA;
const confirmacoes: readonly Confirmacao[] = ['remocao', 'vigencia'];

let p: PaginaDaLista;

const leitura = () => p.http.expectOne((r) => r.url === LISTA && r.method === 'GET');
const texto = (seletor: string) => p.elemento(seletor).textContent?.trim() ?? '';
const botaoDaLinha = (qual: Confirmacao): HTMLButtonElement =>
  qual === 'remocao' ? p.remover() : p.marcarVigente();
const confirmar = (qual: Confirmacao): Promise<TestRequest> =>
  qual === 'remocao' ? p.confirmarRemocao() : p.confirmarVigencia();

function elementoDoMotivo(alvo: Element): HTMLElement | null {
  const id = alvo.getAttribute('aria-describedby');
  return id ? p.fixture.nativeElement.querySelector(`[id="${id}"]`) : null;
}

const motivoDe = (alvo: Element) => elementoDoMotivo(alvo)?.textContent?.trim();

/** Deixa a sobreposição devolver o foco e a lista refletir a resposta. */
async function assentar(): Promise<void> {
  await p.propagar();
  await new Promise((resolve) => setTimeout(resolve));
  await p.propagar();
}

/** O navegador tira o foco de um botão `disabled` e o jsdom não: por isso as duas conferências. */
function esperarFocoNaLinha(qual: Confirmacao): void {
  expect(document.activeElement).toBe(botaoDaLinha(qual));
  expect(botaoDaLinha(qual).disabled).toBe(false);
}

async function gravar(qual: Confirmacao): Promise<TestRequest> {
  (await confirmar(qual)).flush(...semConteudo());
  await assentar();
  return leitura();
}

async function recusarPorConflito(qual: Confirmacao): Promise<TestRequest> {
  (await confirmar(qual)).flush(...conflito());
  await assentar();
  return leitura();
}

async function responder(
  releitura: TestRequest,
  itens = [CALENDARIO_VIGENTE, CALENDARIO_ANTERIOR],
) {
  releitura.flush(itens);
  await assentar();
}

beforeEach(async () => {
  p = await montarLista();
});
afterEach(() => p.http.verify());

describe.each(confirmacoes)('Calendários — confirmação de %s durante a releitura', (qual) => {
  it('enquanto grava, o motivo da linha fala da gravação; depois, da atualização', async () => {
    const escrita = await confirmar(qual);
    expect(motivoDe(botaoDaLinha('remocao'))).toBe('Aguarde a gravação terminar.');

    escrita.flush(...semConteudo());
    await assentar();
    expect(motivoDe(botaoDaLinha('remocao'))).toBe(MOTIVO);
    await responder(leitura());
  });

  it('Confirmar fica indisponível com o motivo, a recusa continua e o clique não envia', async () => {
    const releitura = await recusarPorConflito(qual);
    const botao = p.confirmar(qual);

    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(motivoDe(botao)).toBe(MOTIVO);
    botao.click();
    await p.propagar();
    p.http.expectNone(URL_DA_ESCRITA[qual]);
    expect(p.confirmacao(qual).textContent).toContain('Conflito');
    expect(document.activeElement).toBe(botao);
    await responder(releitura);
  });

  it('o motivo fica visível numa região anunciada, depois da que anuncia a recusa', async () => {
    const regioes = () => [...p.confirmacao(qual).querySelectorAll('[role="status"], [aria-live]')];
    const antes = regioes();
    const releitura = await recusarPorConflito(qual);
    const motivo = elementoDoMotivo(p.confirmar(qual));

    expect(motivo?.getAttribute('aria-live')).toBe('polite');
    expect(motivo?.getAttribute('aria-atomic')).toBe('true');
    expect(motivo?.classList.contains('sr-only')).toBe(false);
    expect(antes).toContain(motivo);
    const daRecusa = regioes().findIndex((r) => r.textContent?.includes('Não foi possível'));
    expect(daRecusa).toBeGreaterThanOrEqual(0);
    expect(regioes().indexOf(motivo as Element)).toBeGreaterThan(daRecusa);
    await responder(releitura);
  });

  it.each(['termina', 'falha'] as const)(
    'Confirmar volta a enviar quando a releitura %s',
    async (desfecho) => {
      const releitura = await recusarPorConflito(qual);

      if (desfecho === 'termina') await responder(releitura);
      else releitura.flush(...problema(503));
      await assentar();

      expect(p.confirmar(qual).getAttribute('aria-disabled')).toBeNull();
      p.confirmar(qual).click();
      await p.propagar();
      p.http.expectOne(URL_DA_ESCRITA[qual]).flush(...semConteudo());
      await assentar();
      await responder(leitura());
    },
  );

  it('Cancelar continua funcionando e leva o foco ao título', async () => {
    const releitura = await recusarPorConflito(qual);

    expect(p.cancelarDaConfirmacao(qual).getAttribute('aria-disabled')).toBeNull();
    p.cancelarDaConfirmacao(qual).click();
    await assentar();

    expect(p.dialogo(qual).hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(p.elemento(TITULO_DA_LISTA));
    await responder(releitura);
  });
});

describe.each(confirmacoes)('Calendários — linhas depois da %s', (qual) => {
  it('ficam indisponíveis pelo motivo e o clique não abre nem envia', async () => {
    const releitura = await gravar(qual);

    for (const botao of [p.remover(), p.marcarVigente()]) {
      expect(botao.disabled).toBe(false);
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(motivoDe(botao)).toBe(MOTIVO);
      botao.click();
    }
    await p.propagar();
    expect(p.edicao.confirmandoRemocao()).toBe(false);
    expect(p.edicao.confirmandoVigencia()).toBe(false);
    p.http.expectNone((r) => r.method !== 'GET');
    await responder(releitura);
  });

  it('o foco fica no botão que abriu a confirmação, durante e depois da releitura', async () => {
    const releitura = await gravar(qual);
    esperarFocoNaLinha(qual);

    await responder(releitura);

    esperarFocoNaLinha(qual);
    expect(botaoDaLinha(qual).getAttribute('aria-disabled')).toBeNull();
  });

  it('o aviso existe vazio antes, fala só na releitura, sem «Carregando», e esvazia', async () => {
    const regiao = p.elemento(AVISO);
    expect(regiao.getAttribute('role')).toBe('status');
    expect(texto(AVISO)).toBe('');

    const releitura = await gravar(qual);
    expect(p.elemento(AVISO)).toBe(regiao);
    expect(texto(AVISO)).toBe('Atualizando a lista…');
    expect(texto('.panel-head')).not.toContain('Carregando');
    expect(p.statusDaPagina()).toContain(qual === 'remocao' ? 'removido' : 'como vigente');

    await responder(releitura);
    expect(texto(AVISO)).toBe('');
  });

  it('o aviso também fala na releitura que segue a recusa e esvazia se ela falhar', async () => {
    const releitura = await recusarPorConflito(qual);
    expect(texto(AVISO)).toBe('Atualizando a lista…');

    releitura.flush(...problema(503));
    await assentar();

    expect(texto(AVISO)).toBe('');
  });
});

describe('Calendários — foco quando a linha muda na releitura', () => {
  it('se a linha virou vigente, o foco vai ao título', async () => {
    const releitura = await gravar('vigencia');

    await responder(releitura, COM_O_ANTERIOR_VIGENTE);

    expect(p.marcarVigente().disabled).toBe(true);
    expect(document.activeElement).toBe(p.elemento(TITULO_DA_LISTA));
  });

  it('se a linha sumiu, o foco vai ao título', async () => {
    const releitura = await gravar('remocao');

    await responder(releitura, [CALENDARIO_VIGENTE]);

    expect(document.activeElement).toBe(p.elemento(TITULO_DA_LISTA));
  });
});

describe('Calendários — consulta comum e links', () => {
  it('na consulta comum o aviso fica vazio e o «Carregando» aparece', async () => {
    p.store.recarregar();
    await p.propagar();

    expect(texto(AVISO)).toBe('');
    expect(texto('.panel-head')).toContain('Carregando');
    await responder(leitura());
  });

  it('os links indisponíveis dizem o motivo até a lista ser relida', async () => {
    p.store.recarregar();
    await p.propagar();
    await responder(leitura(), [CALENDARIO_VIGENTE_SEM_COBERTURA, CALENDARIO_ANTERIOR]);
    const links = () => [
      p.elemento('.panel-head a'),
      p.elemento('ui-alert a'),
      p.visualizar(),
      p.elemento(`a[aria-label="Criar calendário a partir de 2025.2"]`),
    ];

    const releitura = await gravar('remocao');
    expect(links().map(motivoDe)).toEqual(links().map(() => MOTIVO));

    await responder(releitura, [CALENDARIO_VIGENTE_SEM_COBERTURA]);
    expect(p.elemento('.panel-head a').hasAttribute('aria-describedby')).toBe(false);
  });
});
