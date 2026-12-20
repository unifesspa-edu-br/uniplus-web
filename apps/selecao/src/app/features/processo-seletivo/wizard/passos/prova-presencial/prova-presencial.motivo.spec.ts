import { RecusasDaPublicacao } from '../../shared/recusas/recusas-da-publicacao.service';
import { dtoComCronograma } from '../../shared/hidratacao.testing';
import { preparar, SITUACAO_PUBLICADO } from './prova-presencial.testing';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  configurarPagina,
  gravarSemResposta,
  type Montagem,
} from '../../../processo-seletivo.page.testing';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';

function conferirDescricao(elemento: Element | null, idsEsperados: string[]): void {
  expect(elemento).not.toBeNull();
  expect(elemento?.getAttribute('aria-describedby')?.split(' ')).toEqual(idsEsperados);
}

function idExistente(passo: Element, seletor: string): string {
  const elemento = passo.querySelector(seletor);
  expect(elemento?.id).toBeTruthy();
  return elemento?.id ?? '';
}

describe('Motivo da edição parada na prova presencial', () => {
  beforeEach(configurarPagina);
  const motivos = [
    {
      nome: 'ação em andamento',
      id: IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento,
      ativar: async (m: Montagem) => {
        m.store.salvando.set(true);
      },
    },
    {
      nome: 'gravação sem resposta',
      id: IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta,
      ativar: gravarSemResposta,
    },
    {
      nome: 'leitura pendente',
      id: IDS_DO_MOTIVO_DA_EDICAO.leituraPendente,
      ativar: async (m: Montagem) => {
        m.store.releituraPendente.set(true);
      },
    },
  ];
  it.each(motivos)('associa o grupo de escolha somente ao motivo de $nome', async (motivo) => {
    const montagem = preparar(false);
    await motivo.ativar(montagem);
    montagem.fixture.detectChanges();
    expect(montagem.pagina.querySelector(`#${motivo.id}`)).not.toBeNull();
    conferirDescricao(montagem.passo.querySelector('fieldset'), [motivo.id]);
  });
  it.each(motivos)(
    'associa o botão Remover ao motivo de $nome antes da recusa do município',
    async (motivo) => {
      const montagem = preparar(false);
      await motivo.ativar(montagem);
      montagem.fixture.detectChanges();
      const recusa = idExistente(montagem.passo, '[id$="-recusa-1504208"]');
      conferirDescricao(montagem.passo.querySelector('button[aria-label^="Remover"]'), [
        motivo.id,
        recusa,
      ]);
    },
  );
  it.each(motivos)(
    'associa a busca à contagem do combobox, ao motivo de $nome e à recusa da lista, nessa ordem',
    async (motivo) => {
      const montagem = preparar(false);
      await motivo.ativar(montagem);
      montagem.fixture.detectChanges();
      const contagem = idExistente(montagem.passo, 'ui-valor-de-municipio [role="status"]');
      const recusa = idExistente(montagem.passo, '[id$="-recusa-lista"]');
      conferirDescricao(montagem.passo.querySelector('ui-valor-de-municipio input'), [
        contagem,
        motivo.id,
        recusa,
      ]);
    },
  );
  it('associa a busca à contagem e ao motivo quando não há recusa da lista', () => {
    const montagem = preparar(true);
    montagem.fixture.debugElement.injector.get(RecusasDaPublicacao).limpar();
    montagem.fixture.detectChanges();
    const contagem = idExistente(montagem.passo, 'ui-valor-de-municipio [role="status"]');
    conferirDescricao(montagem.passo.querySelector('ui-valor-de-municipio input'), [
      contagem,
      IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento,
    ]);
  });
  it('associa o botão Remover somente ao motivo quando não há recusa do município', () => {
    const montagem = preparar(true);
    montagem.fixture.debugElement.injector.get(RecusasDaPublicacao).limpar();
    montagem.fixture.detectChanges();
    conferirDescricao(montagem.passo.querySelector('button[aria-label^="Remover"]'), [
      IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento,
    ]);
  });
  it('recusa remoção com foco no botão e mantém o foco', () => {
    const { pagina, passo, store } = preparar(true);
    document.body.append(pagina);
    const botao = passo.querySelector('button[aria-label^="Remover"]') as HTMLButtonElement;
    botao.focus();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-describedby')?.split(' ')[0]).toBe(
      IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento,
    );
    botao.click();
    expect(store.draft().provaPresencial.municipios).toHaveLength(1);
    expect(document.activeElement).toBe(botao);
    pagina.remove();
  });
  it('regressão: preserva os identificadores das recusas quando a edição está livre', () => {
    const { passo, store, fixture } = preparar(true);
    const busca = passo.querySelector('ui-valor-de-municipio input') as HTMLInputElement;
    const botao = passo.querySelector('button[aria-label^="Remover"]') as HTMLButtonElement;
    const motivo = IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento;
    expect(busca.getAttribute('aria-describedby')).toContain(motivo);
    expect(botao.getAttribute('aria-describedby')).toContain(motivo);
    store.salvando.set(false);
    fixture.detectChanges();
    expect(busca.getAttribute('aria-describedby')).not.toContain(motivo);
    expect(botao.getAttribute('aria-describedby')).not.toContain(motivo);
    expect(busca.getAttribute('aria-describedby')).toContain('recusa-lista');
    expect(botao.getAttribute('aria-describedby')).toContain('recusa-1504208');
  });
  it('remove o motivo presente ao passar para consulta', () => {
    const { passo, store, fixture } = preparar(true);
    const seletor = `[aria-describedby~="${IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento}"]`;
    expect(passo.querySelector(seletor)).not.toBeNull();
    store.remoteSnapshot.set(dtoComCronograma({ situacao: SITUACAO_PUBLICADO }));
    fixture.detectChanges();
    expect(passo.querySelector(seletor)).toBeNull();
  });
  it('remove o motivo presente ao liberar a edição', () => {
    const { passo, store, fixture } = preparar(true);
    const seletor = `[aria-describedby~="${IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento}"]`;
    expect(passo.querySelector(seletor)).not.toBeNull();
    store.salvando.set(false);
    fixture.detectChanges();
    expect(passo.querySelector(seletor)).toBeNull();
  });
});
