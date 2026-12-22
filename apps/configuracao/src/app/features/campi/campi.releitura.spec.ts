import { TestRequest } from '@angular/common/http/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ESCRITA_URL,
  LISTA_URL,
  PaginaDeCampi,
  campusSeed,
  enderecoResolvido,
} from './campi.testing';

const MOTIVO = 'Aguarde a atualização da lista terminar.';
const NOVO = '.panel-head .btn--primary';
const EDITAR = 'button[aria-label="Editar campus MARABA"]';
const REMOVER = 'button[aria-label="Remover campus MARABA"]';
const AVISO = '[data-testid="aviso-da-atualizacao"]';
const RESULTADO = '.panel-head [role="status"]';
const TITULO = '#cfg-campi-list-title';

const campusNovo = { ...campusSeed, id: 'id-novo', sigla: 'PARAUAPEBAS' };
const semConteudo = [null, { status: 204, statusText: 'No Content' }] as const;
const falha = [
  JSON.stringify({ type: 'about:blank', title: 'Falha', status: 503 }),
  { status: 503, statusText: 'Erro', headers: { 'content-type': 'application/problem+json' } },
] as const;

let p: PaginaDeCampi;

const botao = (seletor: string) => p.elemento<HTMLButtonElement>(seletor);
const texto = (seletor: string) => p.elemento(seletor).textContent?.trim() ?? '';
const drawerAberto = () => p.drawerDoFormulario().hasAttribute('open');
const escritas = () => p.controller.match((r) => r.method !== 'GET');
const leitura = () => p.controller.expectOne((r) => r.url === LISTA_URL);

function motivoDe(alvo: Element): string | undefined {
  const id = alvo.getAttribute('aria-describedby');
  const motivo = id ? p.fixture.nativeElement.querySelector(`[id="${id}"]`) : null;
  return motivo?.textContent?.trim();
}

/** Deixa a sobreposição devolver o foco e a lista refletir a resposta. */
async function assentar(): Promise<void> {
  await p.propagar();
  await new Promise((resolve) => setTimeout(resolve));
  await p.propagar();
}

/** O navegador tira o foco de um botão `disabled` e o jsdom não: por isso as duas conferências. */
function esperarFocoEm(seletor: string): void {
  expect(document.activeElement).toBe(botao(seletor));
  expect(botao(seletor).disabled).toBe(false);
}

async function acionar(seletor: string): Promise<void> {
  botao(seletor).focus();
  botao(seletor).click();
  await p.propagar();
}

async function criar(): Promise<TestRequest> {
  botao(NOVO).focus();
  await p.preencherNovoCampus();
  p.enviarFormulario();
  await p.propagar();
  p.controller.expectOne(ESCRITA_URL).flush('id-novo', { status: 201, statusText: 'Created' });
  await assentar();
  return leitura();
}

async function editar(): Promise<TestRequest> {
  await acionar(EDITAR);
  p.edicao.form.controls.endereco.setValue(enderecoResolvido);
  p.enviarFormulario();
  await p.propagar();
  p.controller.expectOne(`${ESCRITA_URL}/${campusSeed.id}`).flush(...semConteudo);
  await assentar();
  return leitura();
}

async function remover(): Promise<TestRequest> {
  botao(REMOVER).focus();
  await p.pedirRemocao();
  p.controller.expectOne(`${ESCRITA_URL}/${campusSeed.id}`).flush(...semConteudo);
  await assentar();
  return leitura();
}

async function responder(releitura: TestRequest, itens = [campusSeed]): Promise<void> {
  releitura.flush(itens);
  await assentar();
}

const escritasDaLinha = [
  ['edição', editar, EDITAR],
  ['remoção', remover, REMOVER],
] as const;

describe('CampiPage — «Novo campus» durante a releitura depois de gravar', () => {
  beforeEach(async () => {
    p = await PaginaDeCampi.montar();
  });

  it('enquanto grava, o motivo fala da gravação; depois, da atualização da lista', async () => {
    botao(NOVO).focus();
    await p.preencherNovoCampus();
    p.enviarFormulario();
    await p.propagar();
    const escrita = p.controller.expectOne(ESCRITA_URL);
    expect(motivoDe(botao(EDITAR))).toBe('Aguarde a gravação terminar.');
    expect(motivoDe(botao(NOVO))).toBe('Aguarde a gravação terminar.');

    escrita.flush('id-novo', { status: 201, statusText: 'Created' });
    await assentar();
    expect(motivoDe(botao(EDITAR))).toBe(MOTIVO);
    leitura().flush([campusSeed, campusNovo]);
    await assentar();
  });

  it('fica indisponível com o motivo, mantém o foco e o clique não abre nada', async () => {
    const releitura = await criar();

    expect(botao(NOVO).getAttribute('aria-disabled')).toBe('true');
    expect(motivoDe(botao(NOVO))).toBe(MOTIVO);
    esperarFocoEm(NOVO);
    botao(NOVO).click();
    await p.propagar();
    expect(drawerAberto()).toBe(false);

    await responder(releitura, [campusSeed, campusNovo]);
    expect(botao(NOVO).getAttribute('aria-disabled')).toBeNull();
    expect(botao(NOVO).hasAttribute('aria-describedby')).toBe(false);
  });

  it('nenhuma escrita é aberta até a lista ser relida', async () => {
    const releitura = await criar();

    p.edicao.abrirCadastro();
    p.edicao.abrirEdicao(campusSeed);
    p.edicao.pedirRemocao(campusSeed);
    await p.propagar();

    expect(p.edicao.aberto()).toBe(false);
    expect(p.edicao.confirmando()).toBe(false);
    expect(escritas()).toHaveLength(0);
    await responder(releitura);
  });

  it('volta a aceitar o cadastro quando a releitura falha', async () => {
    const releitura = await criar();

    releitura.flush(...falha);
    await assentar();

    expect(botao(NOVO).getAttribute('aria-disabled')).toBeNull();
    await acionar(NOVO);
    expect(drawerAberto()).toBe(true);
  });
});

describe('CampiPage — salvar durante a consulta inicial', () => {
  it('cancela a consulta que partiu antes da gravação e mostra o gravado', async () => {
    p = PaginaDeCampi.montarSemResposta();
    const inicial = leitura();
    await p.preencherNovoCampus();
    p.enviarFormulario();
    await p.propagar();
    p.controller.expectOne(ESCRITA_URL).flush('id-novo', { status: 201, statusText: 'Created' });
    await assentar();

    expect(inicial.cancelled).toBe(true);
    await responder(leitura(), [campusSeed, campusNovo]);
    expect(p.fixture.nativeElement.textContent).toContain('PARAUAPEBAS');
    expect(botao(NOVO).getAttribute('aria-disabled')).toBeNull();
  });
});

describe('CampiPage — botões das linhas durante a releitura depois de gravar', () => {
  beforeEach(async () => {
    p = await PaginaDeCampi.montar();
  });

  it.each(escritasDaLinha)(
    'depois da %s, ficam indisponíveis pelo motivo e o clique não abre nem envia',
    async (_, gravar) => {
      const releitura = await gravar();

      for (const seletor of [EDITAR, REMOVER]) {
        expect(botao(seletor).disabled).toBe(false);
        expect(botao(seletor).getAttribute('aria-disabled')).toBe('true');
        expect(motivoDe(botao(seletor))).toBe(MOTIVO);
        botao(seletor).click();
      }
      await p.propagar();
      expect(drawerAberto()).toBe(false);
      expect(p.edicao.confirmando()).toBe(false);
      expect(escritas()).toHaveLength(0);
      await responder(releitura);
    },
  );

  it.each(escritasDaLinha)(
    'o foco fica no botão que abriu a %s, durante e depois da releitura',
    async (_, gravar, seletor) => {
      const releitura = await gravar();
      esperarFocoEm(seletor);

      await responder(releitura);

      esperarFocoEm(seletor);
      expect(botao(seletor).getAttribute('aria-disabled')).toBeNull();
    },
  );

  it('quando a linha removida sai da lista relida, o foco vai ao título', async () => {
    const releitura = await remover();

    await responder(releitura, []);

    expect(document.activeElement).toBe(p.elemento(TITULO));
  });
});

describe('CampiPage — aviso de atualização da lista', () => {
  beforeEach(async () => {
    p = await PaginaDeCampi.montar();
  });

  it('existe vazio antes de gravar e só fala na releitura, sem «Carregando»', async () => {
    const regiao = p.elemento(AVISO);
    expect(regiao.getAttribute('role')).toBe('status');
    expect(texto(AVISO)).toBe('');

    const releitura = await editar();
    expect(p.elemento(AVISO)).toBe(regiao);
    expect(texto(AVISO)).toBe('Atualizando a lista…');
    expect(texto('.panel-head')).not.toContain('Carregando');

    await responder(releitura);
    expect(texto(AVISO)).toBe('');
  });

  it('esvazia quando a releitura falha', async () => {
    const releitura = await editar();

    releitura.flush(...falha);
    await assentar();

    expect(texto(AVISO)).toBe('');
  });

  it('fica vazio na consulta comum, que segue mostrando «Carregando»', async () => {
    p.store.recarregar();
    await p.propagar();

    expect(texto(AVISO)).toBe('');
    expect(texto('.panel-head')).toContain('Carregando');
    await responder(leitura());
  });

  it('não troca o texto da região do resultado durante a releitura', async () => {
    const releitura = await remover();

    expect(texto(RESULTADO)).toBe('Campus MARABA removido.');
    await responder(releitura, []);
  });
});
