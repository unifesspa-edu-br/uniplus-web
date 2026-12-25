import { afterEach, describe, expect, it } from 'vitest';

import { botaoComTexto, recusar, textoDe } from '../acompanhamento/bancas/dialogos.testing';
import {
  CHAMADAS,
  COM_DUAS,
  PESSOAS,
  RESUMO,
  SEGUNDA,
  abrirComPessoas,
  assentar,
  conta,
  daLista,
  montar,
  responderLista,
  resumoDa,
  type PaginaMontada,
} from './convocados.testing';

const PAUSA_DA_BUSCA = 350;
const PROXIMA = '<https://api.test/consulta?cursor=seguinte&direction=next>; rel="next"';
const ANTERIOR = '<https://api.test/consulta?cursor=antes&direction=prev>; rel="prev"';

describe('ConvocadosDaChamadaComponent', () => {
  let pagina: PaginaMontada;

  afterEach(() => pagina.http.verify());

  const raiz = (): HTMLElement => pagina.fixture.nativeElement as HTMLElement;
  const tela = (): string => textoDe(pagina.fixture);
  const lista = () => pagina.http.expectOne(daLista(SEGUNDA.id));
  const linhas = () => raiz().querySelectorAll('tbody tr');
  const chips = (): HTMLButtonElement[] =>
    Array.from(
      raiz().querySelectorAll<HTMLButtonElement>(
        '[aria-label="Quantidade por deficiência"] button',
      ),
    );

  async function escolherDeficiencia(posicao: number): Promise<void> {
    chips()[posicao].click();
    await assentar(pagina.fixture);
  }

  async function buscar(termo: string): Promise<void> {
    const campo = raiz().querySelector('input[type="search"]') as HTMLInputElement;
    campo.value = termo;
    campo.dispatchEvent(new Event('input'));
    await assentar(pagina.fixture);
    await new Promise((resolver) => setTimeout(resolver, PAUSA_DA_BUSCA));
    await assentar(pagina.fixture);
  }

  async function paginar(rotulo: string): Promise<void> {
    botaoComTexto(pagina.fixture, rotulo).click();
    await assentar(pagina.fixture);
  }

  it('mostra o total, cada deficiência com a quantidade, inclusive zero, e as colunas', async () => {
    pagina = await abrirComPessoas();

    expect(tela()).toContain('2 pessoas convocadas para a avaliação nesta chamada.');
    expect(chips().map((chip) => chip.textContent?.replace(/\s/g, ''))).toEqual([
      'Deficiênciaauditiva1',
      'Deficiênciavisual1',
      'Deficiênciafísica0',
    ]);
    expect(tela()).toContain('Quem informou mais de uma deficiência conta em cada uma.');
    expect(
      Array.from(raiz().querySelectorAll('thead th'), (coluna) => coluna.textContent?.trim()),
    ).toEqual(['Inscrição', 'Nome', 'Modalidade', 'Deficiências']);
  });

  it('mostra as duas deficiências de quem informou duas, e diz quando falta nome ou deficiência', async () => {
    pagina = await abrirComPessoas();

    const [primeira, segunda] = Array.from(linhas(), (linha) => linha.textContent ?? '');
    expect(primeira).toContain('Deficiência auditiva');
    expect(primeira).toContain('Deficiência visual');
    expect(segunda).toContain('Sem nome na inscrição');
    expect(segunda).toContain('Nenhuma informada');
    expect(raiz().querySelector('tbody a, tbody button, tbody input')).toBeNull();
  });

  async function abrirSemRespostas(): Promise<void> {
    pagina = montar();
    pagina.http.expectOne(CHAMADAS).flush({ chamadas: [SEGUNDA] });
    await assentar(pagina.fixture);
  }

  it('a primeira consulta vai por POST, com o corpo vazio, 20 por página e o total', async () => {
    await abrirSemRespostas();
    pagina.http.expectOne(resumoDa(SEGUNDA.id)).flush(RESUMO);

    const pedido = lista();

    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual({});
    expect(pedido.request.params.get('limit')).toBe('20');
    expect(pedido.request.params.get('include_total')).toBe('true');
    pedido.flush(PESSOAS);
  });

  it('a modalidade vai no corpo, e «Limpar filtros» volta à lista inteira', async () => {
    pagina = await abrirComPessoas();
    const modalidade = raiz().querySelector('sel-barra-de-filtros select') as HTMLSelectElement;
    modalidade.value = 'LB_PCD';
    modalidade.dispatchEvent(new Event('change'));
    await assentar(pagina.fixture);
    const filtrada = lista();
    expect(filtrada.request.body).toEqual({ modalidade: 'LB_PCD' });
    filtrada.flush([], { headers: { 'X-Total-Count': '0' } });
    await assentar(pagina.fixture);
    expect(tela()).toContain('Modalidade: LB_PCD — Cota de baixa renda');

    await paginar('Limpar filtros');

    expect(lista().request.body).toEqual({});
  });

  it('filtrada por uma deficiência, mostra quem a informou e o total do filtro', async () => {
    pagina = await abrirComPessoas();

    await escolherDeficiencia(0);
    lista().flush([COM_DUAS], { headers: { 'X-Total-Count': '1' } });
    await assentar(pagina.fixture);

    expect(linhas()).toHaveLength(1);
    expect(tela()).toContain('1 pessoa encontrada.');
  });

  it('retirar um filtro em uso refaz a consulta e leva o foco ao que ficou', async () => {
    pagina = await abrirComPessoas();
    const emUso = () =>
      Array.from(raiz().querySelectorAll<HTMLButtonElement>('[aria-label^="Retirar o filtro"]'));
    await escolherDeficiencia(0);
    lista().flush(PESSOAS);
    await buscar('teste');
    lista().flush(PESSOAS);
    await assentar(pagina.fixture);

    emUso()[1].click();
    await assentar(pagina.fixture);
    const semDeficiencia = lista();
    expect(semDeficiencia.request.body).toEqual({ busca: 'teste' });
    expect(document.activeElement).toBe(emUso()[0]);
    semDeficiencia.flush(PESSOAS);

    emUso()[0].click();
    await assentar(pagina.fixture);
    expect(lista().request.body).toEqual({});
    expect(document.activeElement).toBe(raiz().querySelector('input[type="search"]'));
  });

  it('o termo e a deficiência vão no corpo e nunca no endereço', async () => {
    pagina = await abrirComPessoas();
    await escolherDeficiencia(0);
    lista().flush(PESSOAS);

    await buscar('teste');

    const pedido = lista();
    expect(pedido.request.body).toEqual({
      busca: 'teste',
      tipoDeDeficiencia: 'DEFICIENCIA_AUDITIVA',
    });
    expect(pedido.request.urlWithParams).not.toContain('teste');
    expect(pedido.request.urlWithParams).not.toContain('DEFICIENCIA');
    pedido.flush([], { headers: { 'X-Total-Count': '0' } });
    await assentar(pagina.fixture);
    expect(tela()).toContain('0 pessoas encontradas.');
    expect(tela()).toContain('Nenhuma pessoa atende aos filtros.');
  });

  it('próxima e anterior repetem o corpo, e mudar o filtro volta à primeira página', async () => {
    pagina = await abrirComPessoas({ Link: PROXIMA });
    await escolherDeficiencia(1);
    lista().flush(PESSOAS, { headers: { Link: PROXIMA } });
    await assentar(pagina.fixture);
    const corpo = { tipoDeDeficiencia: 'DEFICIENCIA_VISUAL' };

    await paginar('Próximo');
    const seguinte = lista();
    expect(seguinte.request.body).toEqual(corpo);
    expect(seguinte.request.params.get('cursor')).toBe('seguinte');
    seguinte.flush(PESSOAS, { headers: { Link: ANTERIOR } });
    await assentar(pagina.fixture);

    await paginar('Anterior');
    const anterior = lista();
    expect(anterior.request.body).toEqual(corpo);
    expect(anterior.request.params.get('cursor')).toBe('antes');
    anterior.flush(PESSOAS, { headers: { Link: PROXIMA } });
    await assentar(pagina.fixture);

    await escolherDeficiencia(0);
    const primeira = lista();
    expect(primeira.request.params.has('cursor')).toBe(false);
    expect(primeira.request.body).toEqual({ tipoDeDeficiencia: 'DEFICIENCIA_AUDITIVA' });
    primeira.flush(PESSOAS);
  });

  it.each([
    [404, [], 'Esta lista não está disponível para a sua conta.'],
    [403, ['uniplus.auth.impedido_por_inscricao_no_processo'], 'porque tem inscrição nele.'],
    [403, [], 'Você não pode ver os convocados deste processo.'],
  ])(
    'a recusa %s no meio do uso esconde totais, filtros e linhas',
    async (status, codigos, texto) => {
      pagina = await abrirComPessoas({ Link: PROXIMA });
      botaoComTexto(pagina.fixture, 'Próximo').focus();

      await paginar('Próximo');
      recusar(lista(), status, codigos);
      await assentar(pagina.fixture);

      expect(tela()).toContain(texto);
      expect(linhas()).toHaveLength(0);
      expect(tela()).not.toContain('pessoas convocadas');
      expect(chips()).toHaveLength(0);
      expect(raiz().querySelector('input[type="search"], ui-list-footer')).toBeNull();
      expect(document.activeElement?.textContent?.trim()).toBe('2ª chamada');
    },
  );

  it('sem os totais, avisa, mantém a lista e permite tentar de novo', async () => {
    await abrirSemRespostas();
    recusar(pagina.http.expectOne(resumoDa(SEGUNDA.id)), 503);
    responderLista(pagina, SEGUNDA.id);
    await assentar(pagina.fixture);

    expect(tela()).toContain('Não foi possível carregar os totais');
    expect(linhas()).toHaveLength(2);
    await paginar('Tentar novamente');
    pagina.http.expectOne(resumoDa(SEGUNDA.id)).flush(RESUMO);
  });

  it('outra conta relê tudo, sem o filtro nem as linhas da anterior', async () => {
    pagina = await abrirComPessoas();
    await escolherDeficiencia(0);
    lista().flush(PESSOAS);
    await assentar(pagina.fixture);

    conta.set('conta-2');
    await assentar(pagina.fixture);

    expect(tela()).not.toContain('Pessoa de Teste Um');
    pagina.http.expectOne(CHAMADAS).flush({ chamadas: [SEGUNDA] });
    await assentar(pagina.fixture);
    pagina.http.expectOne(resumoDa(SEGUNDA.id)).flush(RESUMO);
    const pedido = pagina.http.match(daLista(SEGUNDA.id)).filter((aberto) => !aberto.cancelled);
    expect(pedido.map((aberto) => aberto.request.body)).toEqual([{}]);
  });
});
