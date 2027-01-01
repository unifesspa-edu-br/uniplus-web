import { By } from '@angular/platform-browser';
import type { CadastroAbertoDto, ItemDoCadastroDto } from '@uniplus/shared-data/selecao';
import { FormatoPermitidoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { FotosDoParecerComponent } from './fotos-do-parecer.component';
import { LeituraDasFotos } from './leitura-das-fotos';
import { APURADA, CADASTRO_EM_VOTACAO, TelaDaVotacao, comParticipacao } from './votacao.testing';

const AGUARDA = comParticipacao(
  { podeVotar: false, conduz: true, podeRegistrarParecer: true },
  APURADA,
);
const DOCUMENTO = CADASTRO_EM_VOTACAO.itens?.[0] as ItemDoCadastroDto;
const NOMES = ['Foto de frente', 'Foto do perfil direito', 'Foto do perfil esquerdo'];
const FOTOS: ItemDoCadastroDto[] = NOMES.map((nome, indice) => ({
  ...DOCUMENTO,
  formatosAceitos: [FormatoPermitidoCodigo.JPEG, FormatoPermitidoCodigo.PNG],
  exigencia: { id: `foto-${indice}`, nome },
  arquivos: [
    {
      arquivoId: `f${indice}`,
      rotulo: 'imagem.jpg',
      formato: { codigo: FormatoPermitidoCodigo.JPEG, rotulo: 'JPEG' },
      tamanhoBytes: 3,
    },
  ],
}));
const COM_FOTOS: CadastroAbertoDto = { ...CADASTRO_EM_VOTACAO, itens: FOTOS };
const DONO = COM_FOTOS.nome;
const PRIMEIRA = `Foto 1 de 3, enviada por ${DONO}: Foto de frente`;

describe('CadastroDaVotacaoPage: fotos ao lado do parecer', () => {
  let tela: TelaDaVotacao;
  const buscar = vi.fn<typeof fetch>();

  beforeEach(() => {
    buscar.mockReset().mockImplementation(async () => new Response('abc'));
    vi.stubGlobal('fetch', buscar);
    tela = new TelaDaVotacao();
  });

  afterEach(() => {
    try {
      tela.desmontar();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  const pedidoDaFoto = (id: string) =>
    tela.http.expectOne(`${URL_DO_CADASTRO}/arquivos/${id}/acesso?forma=PARA_VER`);
  const imagens = () => tela.todos<HTMLImageElement>('sel-fotos-do-parecer section img');

  async function entregar(id: string): Promise<void> {
    pedidoDaFoto(id).flush({ url: `https://armazenamento.invalid/${id}`, expiraEm: '' });
    await tela.assentar();
  }

  async function abrirComAsFotos(): Promise<void> {
    await tela.abrirCom(AGUARDA, COM_FOTOS);
    await entregarTodas();
    await esperarImagens(3);
  }

  async function entregarTodas(): Promise<void> {
    for (const id of ['f0', 'f1', 'f2']) await entregar(id);
  }

  async function esperarImagens(quantas: number): Promise<void> {
    await vi.waitFor(async () => {
      await tela.assentar();
      expect(imagens()).toHaveLength(quantas);
    });
  }

  it('o conteúdo da foto que saiu do cadastro sai da memória', async () => {
    await abrirComAsFotos();
    const fotos = tela.fixture.debugElement.query(By.directive(FotosDoParecerComponent));
    const conteudos = fotos.injector.get(LeituraDasFotos);

    fotos.injector.get(LeituraDoCadastro).reler();
    await tela.assentar();
    await tela.responder({ ...COM_FOTOS, itens: FOTOS.slice(0, 2) });

    expect(conteudos.de('f2')).toBeUndefined();
    expect(conteudos.de('f0')).toBeDefined();
  });

  it('a foto que sai do cadastro durante a leitura não volta para a memória', async () => {
    const ler = vi.spyOn(LeituraDasFotos.prototype, 'ler');
    await tela.abrirCom(AGUARDA, COM_FOTOS);
    await entregar('f0');
    await entregar('f1');
    const pendente = pedidoDaFoto('f2');
    const fotos = tela.fixture.debugElement.query(By.directive(FotosDoParecerComponent));
    const conteudos = fotos.injector.get(LeituraDasFotos);

    fotos.injector.get(LeituraDoCadastro).reler();
    await tela.assentar();
    await tela.responder({ ...COM_FOTOS, itens: FOTOS.slice(0, 2) });
    pendente.flush({ url: 'https://armazenamento.invalid/f2', expiraEm: '' });

    // Só depois de as três leituras terminarem a ausência vale como prova.
    await Promise.all(ler.mock.results.map(({ value }) => value));
    ler.mockRestore();
    expect(conteudos.de('f2')).toBeUndefined();
  });

  it('mostra quem é a pessoa e as fotos dela, lidas sem passar pelo cache', async () => {
    await abrirComAsFotos();

    const fotos = tela.um('sel-fotos-do-parecer').textContent;
    expect(fotos).toContain(COM_FOTOS.numeroInscricao);
    expect(fotos).toContain(DONO);
    expect(imagens()[0].alt).toBe(PRIMEIRA);
    expect(imagens()[0].src).toMatch(/^data:image\/jpeg;base64,/);
    expect(buscar).toHaveBeenCalledWith('https://armazenamento.invalid/f0', {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
  });

  it('amplia a foto escolhida', async () => {
    await abrirComAsFotos();

    tela.um<HTMLButtonElement>('sel-fotos-do-parecer .sel-foto').click();
    await tela.assentar();

    const ampliada = tela.um<HTMLImageElement>('sel-fotos-do-parecer ui-dialog img');
    expect(ampliada.alt).toBe(PRIMEIRA);
  });

  it('sem confirmar o acesso, a foto ampliada se fecha e não se amplia de novo', async () => {
    await abrirComAsFotos();
    const miniatura = () => tela.um<HTMLButtonElement>('sel-fotos-do-parecer .sel-foto');
    const dialogo = () => tela.um<HTMLDialogElement>('sel-fotos-do-parecer dialog');
    miniatura().click();
    await tela.assentar();
    expect(dialogo().open).toBe(true);

    const fotos = tela.fixture.debugElement.query(By.directive(FotosDoParecerComponent));
    void fotos.injector.get(LeituraDoCadastro).conferirAcesso();
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});

    expect(dialogo().open).toBe(false);
    expect(miniatura().getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(miniatura())).toBe('Confirme o seu acesso a este cadastro para ampliar.');
    miniatura().click();
    await tela.assentar();
    expect(dialogo().open).toBe(false);
    expect(document.activeElement?.textContent).toContain('Não foi possível confirmar se você');
  });

  it('a foto que não carrega avisa, deixa escrever e pode ser pedida de novo', async () => {
    buscar.mockImplementationOnce(async () => new Response('', { status: 500 }));
    await tela.abrirCom(AGUARDA, COM_FOTOS);
    await tela.escrever(tela.um('sel-formulario-do-parecer-final textarea'), 'Em redação.');
    await entregarTodas();
    await vi.waitFor(async () => {
      await tela.assentar();
      expect(tela.texto()).toContain('Não foi possível carregar esta foto.');
    });
    const repetir = tela.um('sel-fotos-do-parecer ui-alert button').getAttribute('aria-label');
    expect(repetir).toBe(`Tentar de novo. ${PRIMEIRA}`);

    await tela.clicar(`Tentar de novo. ${PRIMEIRA}`);
    await entregar('f0');

    await esperarImagens(3);
    const escrito = tela.um<HTMLTextAreaElement>('sel-formulario-do-parecer-final textarea');
    expect(escrito.value).toBe('Em redação.');
  });

  it('o conteúdo que chega e não abre como imagem avisa e mantém o texto escrito', async () => {
    await abrirComAsFotos();
    await tela.escrever(tela.um('sel-formulario-do-parecer-final textarea'), 'Em redação.');
    expect(imagens()).toHaveLength(3);

    imagens()[0].dispatchEvent(new Event('error'));
    await tela.assentar();

    expect(tela.texto()).toContain('Não foi possível carregar esta foto.');
    const repetir = tela.um('sel-fotos-do-parecer ui-alert button').getAttribute('aria-label');
    expect(repetir).toBe(`Tentar de novo. ${PRIMEIRA}`);
    const escrito = tela.um<HTMLTextAreaElement>('sel-formulario-do-parecer-final textarea');
    expect(escrito.value).toBe('Em redação.');
  });

  const comItens = (itens: ItemDoCadastroDto[], cadastro: Partial<CadastroAbertoDto> = {}) => ({
    ...COM_FOTOS,
    ...cadastro,
    itens,
  });
  const LAUDO: ItemDoCadastroDto = {
    ...FOTOS[0],
    exigencia: { id: 'laudo', nome: 'Laudo médico' },
    formatosAceitos: [FormatoPermitidoCodigo.PDF],
  };
  const DE_FAMILIAR: ItemDoCadastroDto = {
    ...FOTOS[0],
    pessoa: {
      grupoCodigo: 'MEMBROS',
      ocorrenciaId: 'm1',
      rotulo: 'Integrante 1',
      nome: DONO ?? '',
    },
  };

  it.each([
    ['o laudo, ainda que enviado em JPEG', comItens([LAUDO])],
    ['o documento que aceita qualquer formato', comItens([{ ...FOTOS[0], formatosAceitos: [] }])],
    ['a foto de familiar de mesmo nome, sem CPF', comItens([DE_FAMILIAR], { cpf: null })],
  ])('não trata como foto %s', async (_caso, cadastro) => {
    await tela.abrirCom(AGUARDA, cadastro);

    expect(tela.um('sel-fotos-do-parecer').textContent?.trim()).toBe('');
    expect(tela.um('sel-fotos-do-parecer').hidden).toBe(true);
  });

  it('o mesmo arquivo em dois documentos é uma foto, com um acesso', async () => {
    const repetido = { ...FOTOS[0], exigencia: { id: 'outra', nome: 'Foto recente' } };
    await tela.abrirCom(AGUARDA, comItens([FOTOS[0], repetido]));

    await entregar('f0');
    await esperarImagens(1);
  });

  it('a recusa que chega depois de o parecer sair da tela não retira o cadastro', async () => {
    await tela.abrirCom(AGUARDA, COM_FOTOS);
    const pendentes = ['f0', 'f1', 'f2'].map(pedidoDaFoto);
    await tela.clicar('Atualizar votação');
    await tela.responderVotacao(APURADA);

    for (const pedido of pendentes) {
      await tela.recusar(pedido, 403, {
        code: 'uniplus.auth.impedido_por_inscricao_no_processo',
      });
    }

    expect(tela.texto()).not.toContain('saiu da tela');
    expect(tela.texto()).toContain(COM_FOTOS.numeroInscricao);
  });

  it('quem não escreve o parecer não pede as fotos', async () => {
    await tela.abrirCom(APURADA, COM_FOTOS);

    expect(tela.todos('sel-fotos-do-parecer')).toHaveLength(0);
    expect(buscar).not.toHaveBeenCalled();
  });
});
