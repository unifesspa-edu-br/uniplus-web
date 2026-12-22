import { SELECAO_BASE_PATH as BASE_DA_LEITURA } from '@uniplus/shared-data/selecao';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { DocumentosEAtosDoProcessoApi } from '@uniplus/shared-data/selecao';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';
import { AnexosDoEditalComponent } from './anexos-do-edital.component';
import { anexoDoServidor } from './anexos-do-edital.component.testing';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';

const cronograma = anexoDoServidor('a', 'Cronograma.pdf', 1);
const formulario = anexoDoServidor('b', 'Formulário.pdf', 2);
const extra = anexoDoServidor('c', 'Extra.pdf', 3);
const api = {
  listarAnexosDoEdital: vi.fn(),
  listarDocumentosAPublicar: vi.fn(),
  definirAnexosDoEdital: vi.fn(),
  removerDocumentoAPublicar: vi.fn(),
};
const anunciar = vi.fn();
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const aviso = [
  'Não foi possível confirmar se a nova ordem foi guardada. Confira a ordem da lista e, se preciso, mova de novo.',
  'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
];
async function montar() {
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set('processo');
  store.passoAtual.set(store.totalDePassos - 1);
  const fixture = TestBed.createComponent(AnexosDoEditalComponent);
  document.body.appendChild(fixture.nativeElement);
  const estabilizar = async () => {
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  fixture.detectChanges();
  await estabilizar();
  return {
    store,
    fixture,
    estabilizar,
    lista: TestBed.inject(ListaDeAnexosDoRascunho),
    alteracoes: TestBed.inject(AlteracoesDaListaDeAnexos),
    troca: TestBed.inject(TrocaDeOrdemDosAnexos),
  };
}
describe('corridas na ordem dos anexos', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    document.body.innerHTML = '';
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [cronograma, formulario] }));
    TestBed.configureTestingModule({
      imports: [AnexosDoEditalComponent],
      providers: [
        LeituraDoAtoPublicado,
        { provide: BASE_DA_LEITURA, useValue: 'http://localhost:5000' },
        ProcessoSeletivoStore,
        ListaDeAnexosDoRascunho,
        AlteracoesDaListaDeAnexos,
        TrocaDeOrdemDosAnexos,
        NumeracaoDasRespostasRecusadas,
        provideHttpClient(),
        { provide: DocumentosEAtosDoProcessoApi, useValue: api },
        { provide: PermissoesService, useValue: { tem: () => true } },
        { provide: AnuncioDaConclusao, useValue: { anunciar } },
      ],
    });
  });
  it('mantém o foco no botão acionado quando a gravação e a releitura falham', async () => {
    const cenario = await montar();
    const botao = (cenario.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '#anexo-descer-a',
    );
    expect(botao).not.toBeNull();
    botao?.focus();
    api.definirAnexosDoEdital.mockReturnValue(throwError(() => new Error('rede')));
    api.listarAnexosDoEdital.mockReturnValue(throwError(() => new Error('rede')));
    botao?.click();
    await cenario.estabilizar();
    expect(cenario.lista.estado()).toBe('falha');
    expect(document.activeElement?.id).toBe('anexo-descer-a');
  });
  it('anuncia a posição e o total após a troca aguardando a fila', async () => {
    const cenario = await montar();
    let liberar: () => void = () => {
      throw new Error('A tarefa anterior não iniciou.');
    };
    const anterior = cenario.lista.enfileirar(
      () =>
        new Promise<void>((resolve) => {
          liberar = resolve;
        }),
    );
    await tick();
    (cenario.fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('#anexo-descer-a')
      ?.click();
    const anexos = cenario.store.draft().publicacao.anexos;
    cenario.store.projetarSecao('publicacao', {
      anexos: [...anexos, { ...anexos[0], id: 'c', documentoAPublicarId: 'c' }],
    });
    api.definirAnexosDoEdital.mockReturnValue(
      of({ ok: true, data: [formulario, cronograma, extra] }),
    );
    liberar();
    await anterior;
    await cenario.estabilizar();
    expect(anunciar).toHaveBeenCalledWith('Cronograma agora é o anexo 2 de 3.');
    expect(anunciar).not.toHaveBeenCalledWith('Cronograma agora é o anexo 2 de 2.');
  });
  it('relê a lista antes de uma gravação de nome que já estava na fila quando a resposta da troca se perde', async () => {
    const cenario = await montar();
    const respostaDaTroca = new Subject<unknown>();
    api.definirAnexosDoEdital
      .mockReturnValueOnce(respostaDaTroca)
      .mockReturnValueOnce(of({ ok: true, data: [formulario, { ...cronograma, nome: 'Novo' }] }));
    const movimento = cenario.troca.mover('a', 1);
    await tick();
    expect(api.definirAnexosDoEdital).toHaveBeenCalledTimes(1);
    cenario.lista.atualizar(
      cenario.lista
        .anexos()
        .map((anexo) => (anexo.id === 'a' ? { ...anexo, nome: 'Novo' } : anexo)),
    );
    const gravacao = cenario.alteracoes.guardarNomes();
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [formulario, cronograma] }));
    respostaDaTroca.error(new Error('rede'));
    expect(await movimento).toBe(false);
    await gravacao;
    expect(api.definirAnexosDoEdital).toHaveBeenNthCalledWith(2, 'processo', {
      anexos: [
        { documentoId: 'b', nome: 'Formulário' },
        { documentoId: 'a', nome: 'Novo' },
      ],
    });
  });
  it('relê a lista antes de uma troca de ordem que já estava na fila quando a resposta da gravação de nomes se perde', async () => {
    const cenario = await montar();
    const respostaDaGravacao = new Subject<unknown>();
    const cronogramaRenomeado = { ...cronograma, nome: 'Novo' };
    api.definirAnexosDoEdital
      .mockReturnValueOnce(respostaDaGravacao)
      .mockReturnValueOnce(of({ ok: true, data: [formulario, cronogramaRenomeado] }));
    cenario.lista.atualizar(
      cenario.lista
        .anexos()
        .map((anexo) => (anexo.id === 'a' ? { ...anexo, nome: 'Novo' } : anexo)),
    );
    const gravacao = cenario.alteracoes.guardarNomes();
    await tick();
    expect(api.definirAnexosDoEdital).toHaveBeenCalledTimes(1);
    const movimento = cenario.troca.mover('a', 1);
    api.listarAnexosDoEdital.mockReturnValue(
      of({ ok: true, data: [cronogramaRenomeado, formulario] }),
    );
    respostaDaGravacao.error(new Error('rede'));
    await gravacao;
    expect(await movimento).toBe(true);
    expect(api.definirAnexosDoEdital).toHaveBeenNthCalledWith(2, 'processo', {
      anexos: [
        { documentoId: 'b', nome: 'Formulário' },
        { documentoId: 'a', nome: 'Novo' },
      ],
    });
  });
  it('relê a lista antes de uma gravação de nomes que já estava na fila quando a resposta da retirada se perde', async () => {
    const cenario = await montar();
    const respostaDaRetirada = new Subject<unknown>();
    api.removerDocumentoAPublicar.mockReturnValue(respostaDaRetirada);
    api.definirAnexosDoEdital.mockReturnValue(
      of({ ok: true, data: [{ ...formulario, nome: 'Novo' }] }),
    );
    const retirada = cenario.alteracoes.retirar('a');
    await tick();
    expect(api.removerDocumentoAPublicar).toHaveBeenCalledTimes(1);
    cenario.lista.atualizar(
      cenario.lista
        .anexos()
        .map((anexo) => (anexo.id === 'b' ? { ...anexo, nome: 'Novo' } : anexo)),
    );
    const gravacao = cenario.alteracoes.guardarNomes();
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [formulario] }));
    respostaDaRetirada.error(new Error('rede'));
    await Promise.all([retirada, gravacao]);
    expect(api.definirAnexosDoEdital).toHaveBeenCalledWith('processo', {
      anexos: [{ documentoId: 'b', nome: 'Novo' }],
    });
  });
  it('não retoma aviso confirmado quando chega outro anexo', async () => {
    api.definirAnexosDoEdital.mockReturnValue(throwError(() => new Error('rede')));
    const cenario = await montar();
    expect(await cenario.troca.mover('a', 1)).toBe(false);
    await cenario.estabilizar();
    expect(cenario.alteracoes.avisoDaLista()).toEqual(aviso);
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [formulario, cronograma] }));
    expect(await cenario.lista.reler()).toBe(true);
    await cenario.estabilizar();
    expect(cenario.alteracoes.avisoDaLista()).toEqual([]);
    api.listarAnexosDoEdital.mockReturnValue(
      of({ ok: true, data: [formulario, cronograma, extra] }),
    );
    expect(await cenario.lista.reler()).toBe(true);
    await cenario.estabilizar();
    expect(cenario.alteracoes.avisoDaLista()).toEqual([]);
  });
  it('preserva aviso anterior quando a troca na fila não pode gravar', async () => {
    api.definirAnexosDoEdital.mockReturnValue(throwError(() => new Error('rede')));
    const cenario = await montar();
    expect(await cenario.troca.mover('a', 1)).toBe(false);
    await cenario.estabilizar();
    expect(cenario.alteracoes.avisoDaLista()).toEqual(aviso);
    api.definirAnexosDoEdital.mockClear();
    let liberar: () => void = () => {
      throw new Error('A tarefa anterior não iniciou.');
    };
    const anterior = cenario.lista.enfileirar(
      () =>
        new Promise<void>((resolve) => {
          liberar = resolve;
        }),
    );
    await tick();
    const movimento = cenario.troca.mover('a', 1);
    cenario.store.projetarSecao('publicacao', {
      anexos: cenario.store.draft().publicacao.anexos.filter((anexo) => anexo.id !== 'a'),
    });
    liberar();
    await anterior;
    expect(await movimento).toBe(false);
    expect(api.definirAnexosDoEdital).not.toHaveBeenCalled();
    expect(cenario.alteracoes.avisoDaLista()).toEqual(aviso);
  });
});
