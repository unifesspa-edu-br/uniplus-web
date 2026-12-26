import type { TestRequest } from '@angular/common/http/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { botaoComTexto, recusar, textoDe } from '../acompanhamento/bancas/dialogos.testing';
import { dadosGuardados } from '../analise-documental/cadastro/dados-guardados.testing';
import {
  CHAMADAS,
  PESSOAS,
  PRIMEIRA,
  RESUMO,
  SEGUNDA,
  abrirComPessoas,
  assentar,
  daLista,
  montar,
  responderLista,
  resumoDa,
  type PaginaMontada,
} from './convocados.testing';

const IMPEDIDO = 'uniplus.auth.impedido_por_inscricao_no_processo';
const DADOS = ['Pessoa de Teste Um', '2027000001', '2027000002'];
const PROXIMA = '<https://api.test/consulta?cursor=seguinte&direction=next>; rel="next"';

describe('ConvocadosDaAvaliacaoBiopsicossocialPage', () => {
  let pagina: PaginaMontada;

  afterEach(() => pagina.http.verify());

  const tela = (): string => textoDe(pagina.fixture);
  const raiz = (): HTMLElement => pagina.fixture.nativeElement as HTMLElement;
  const seletorDaChamada = (): HTMLSelectElement | null => {
    const rotulo = Array.from(raiz().querySelectorAll('label')).find(
      (item) => item.textContent?.trim() === 'Chamada',
    );
    return (rotulo?.control as HTMLSelectElement | undefined) ?? null;
  };

  async function responderChamadas(chamadas: readonly unknown[]): Promise<void> {
    pagina = montar();
    pagina.http.expectOne(CHAMADAS).flush({ chamadas });
    await assentar(pagina.fixture);
  }

  it('sem designação mostra só que a lista não está disponível e não pede resumo nem lista', async () => {
    pagina = montar();
    recusar(pagina.http.expectOne(CHAMADAS), 404);
    await assentar(pagina.fixture);

    expect(tela()).toContain('Esta lista não está disponível para a sua conta.');
    expect(tela()).not.toContain('O acesso a esta lista fica registrado.');
    expect(raiz().querySelector('sel-convocados-da-chamada')).toBeNull();
  });

  it('diz a quem tem inscrição no processo por que não vê a lista', async () => {
    pagina = montar();
    recusar(pagina.http.expectOne(CHAMADAS), 403, [IMPEDIDO]);
    await assentar(pagina.fixture);

    expect(tela()).toContain(
      'Você tem inscrição neste processo e, por isso, não pode atuar nesta banca.',
    );
    expect(raiz().querySelector('sel-convocados-da-chamada')).toBeNull();
  });

  it('com outra recusa de acesso, não atribui à pessoa uma inscrição', async () => {
    pagina = montar();
    recusar(pagina.http.expectOne(CHAMADAS), 403);
    await assentar(pagina.fixture);

    expect(tela()).toContain('Você não pode ver os convocados deste processo.');
    expect(tela()).not.toContain('inscrição');
  });

  it('avisa que o acesso fica registrado e onde os documentos abrem', async () => {
    pagina = await abrirComPessoas();

    expect(tela()).toContain('O acesso a esta lista fica registrado.');
    expect(tela()).toContain('só abrem na banca à qual ela foi atribuída.');
  });

  it('com mais de uma chamada deixa escolher e abre na de maior número', async () => {
    pagina = await abrirComPessoas();

    expect(seletorDaChamada()?.value).toBe(SEGUNDA.id);
    expect(raiz().querySelector('h2')?.textContent).toContain('2ª chamada');
  });

  it('com uma só chamada não mostra a escolha', async () => {
    await responderChamadas([PRIMEIRA]);
    pagina.http.expectOne(resumoDa(PRIMEIRA.id)).flush(RESUMO);
    responderLista(pagina, PRIMEIRA.id);
    await assentar(pagina.fixture);

    expect(seletorDaChamada()).toBeNull();
    expect(raiz().querySelector('h2')?.textContent).toContain('1ª chamada');
  });

  it('sem chamada com convocados diz isso', async () => {
    await responderChamadas([]);

    expect(tela()).toContain('Nenhuma chamada com convocados');
  });

  it('trocar de chamada não deixa filtro, linhas nem totais da anterior', async () => {
    pagina = await abrirComPessoas();
    raiz()
      .querySelector<HTMLButtonElement>('[aria-label="Quantidade por deficiência"] button')
      ?.click();
    await assentar(pagina.fixture);
    pagina.http.expectOne(daLista(SEGUNDA.id)).flush(PESSOAS);
    await assentar(pagina.fixture);
    const seletor = seletorDaChamada() as HTMLSelectElement;

    seletor.value = PRIMEIRA.id;
    seletor.dispatchEvent(new Event('change'));
    await assentar(pagina.fixture);

    expect(tela()).not.toContain('Pessoa de Teste Um');
    expect(tela()).not.toContain('2 pessoas convocadas');
    pagina.http.expectOne(resumoDa(PRIMEIRA.id)).flush(RESUMO);
    expect(pagina.http.expectOne(daLista(PRIMEIRA.id)).request.body).toEqual({});
  });

  const guardados = (): string[] => dadosGuardados(pagina.fixture.componentRef, DADOS);
  const titulo = (): HTMLElement | null => raiz().querySelector('h1');

  function esperarSemNinguem(texto: string): void {
    expect(tela()).toContain(texto);
    expect(raiz().querySelector('sel-convocados-da-chamada, table')).toBeNull();
    expect(tela()).not.toContain('pessoas convocadas');
    expect(DADOS.filter((dado) => tela().includes(dado))).toEqual([]);
    expect(guardados()).toEqual([]);
    expect(seletorDaChamada()).not.toBeNull();
  }

  async function paginar(): Promise<TestRequest> {
    botaoComTexto(pagina.fixture, 'Próximo').focus();
    botaoComTexto(pagina.fixture, 'Próximo').click();
    await assentar(pagina.fixture);
    return pagina.http.expectOne(daLista(SEGUNDA.id));
  }

  it.each([
    [404, [], 'Esta lista não está disponível para a sua conta.'],
    [403, [IMPEDIDO], 'Você tem inscrição neste processo'],
    [403, [], 'Você não pode ver os convocados deste processo.'],
  ])(
    'a recusa %s no meio do uso não deixa nome na tela nem na memória',
    async (status, codigos, texto) => {
      pagina = await abrirComPessoas({ Link: PROXIMA });
      expect(guardados()).toEqual(DADOS);

      recusar(await paginar(), status, codigos);
      await assentar(pagina.fixture);

      esperarSemNinguem(texto);
      expect(document.activeElement).toBe(titulo());
    },
  );

  async function abrirSemTotais(): Promise<TestRequest> {
    pagina = montar();
    pagina.http.expectOne(CHAMADAS).flush({ chamadas: [PRIMEIRA, SEGUNDA] });
    await assentar(pagina.fixture);
    return pagina.http.expectOne(resumoDa(SEGUNDA.id));
  }

  it('a recusa só dos totais tira a lista que já estava em tela', async () => {
    const totais = await abrirSemTotais();
    responderLista(pagina, SEGUNDA.id);
    await assentar(pagina.fixture);
    expect(guardados()).toEqual(DADOS);

    recusar(totais, 404);
    await assentar(pagina.fixture);

    esperarSemNinguem('Esta lista não está disponível para a sua conta.');
  });

  it('a lista ainda em leitura na recusa é abandonada', async () => {
    const totais = await abrirSemTotais();
    const emLeitura = pagina.http.expectOne(daLista(SEGUNDA.id));

    recusar(totais, 404);
    await assentar(pagina.fixture);

    expect(emLeitura.cancelled).toBe(true);
    esperarSemNinguem('Esta lista não está disponível para a sua conta.');
  });

  it('depois da recusa, outra chamada é consultada de novo', async () => {
    pagina = await abrirComPessoas({ Link: PROXIMA });
    recusar(await paginar(), 404);
    await assentar(pagina.fixture);
    const seletor = seletorDaChamada() as HTMLSelectElement;

    seletor.value = PRIMEIRA.id;
    seletor.dispatchEvent(new Event('change'));
    await assentar(pagina.fixture);

    pagina.http.expectOne(resumoDa(PRIMEIRA.id)).flush(RESUMO);
    responderLista(pagina, PRIMEIRA.id);
    await assentar(pagina.fixture);
    expect(tela()).toContain('Pessoa de Teste Um');
  });

  it('a falha do servidor no meio do uso conserva a lista', async () => {
    pagina = await abrirComPessoas({ Link: PROXIMA });

    recusar(await paginar(), 503);
    await assentar(pagina.fixture);

    expect(guardados()).toEqual(DADOS);
    expect(tela()).toContain('Pessoa de Teste Um');
  });
});
