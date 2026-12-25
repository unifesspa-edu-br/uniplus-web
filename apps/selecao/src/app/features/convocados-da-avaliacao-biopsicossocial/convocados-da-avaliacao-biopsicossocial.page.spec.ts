import { afterEach, describe, expect, it } from 'vitest';

import { recusar, textoDe } from '../acompanhamento/bancas/dialogos.testing';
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
      'Você não pode ver os convocados deste processo porque tem inscrição nele.',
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
});
