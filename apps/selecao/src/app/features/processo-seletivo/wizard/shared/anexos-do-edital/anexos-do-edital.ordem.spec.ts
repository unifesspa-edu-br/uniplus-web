import { SELECAO_BASE_PATH as BASE_DA_LEITURA } from '@uniplus/shared-data/selecao';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { apiFailure } from '@uniplus/shared-core/http';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { DocumentosEAtosDoProcessoApi } from '@uniplus/shared-data/selecao';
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
const api = {
  listarAnexosDoEdital: vi.fn(),
  listarDocumentosAPublicar: vi.fn(),
  definirAnexosDoEdital: vi.fn(),
};
const permissoes = { tem: vi.fn() };
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function montar() {
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set('processo');
  store.passoAtual.set(store.totalDePassos - 1);
  const fixture = TestBed.createComponent(AnexosDoEditalComponent);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await tick();
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const estabilizar = async () => {
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const botao = (id: string) => host.querySelector<HTMLButtonElement>(`#${id}`);
  const ordem = () => store.draft().publicacao.anexos.map((anexo) => anexo.id);
  return { host, botao, ordem, estabilizar };
}

function conferirAlerta(host: HTMLElement): void {
  const alerta = host.querySelector('ui-alert .alert--danger');
  expect(alerta).not.toBeNull();
  if (!alerta) throw new Error('Alerta não encontrado');
  expect(TestBed.inject(AlteracoesDaListaDeAnexos).avisoDaLista()).toHaveLength(2);
  expect(
    [...alerta.querySelectorAll('.alert__msg > span')].map((s) => s.textContent?.trim()),
  ).toEqual(TestBed.inject(AlteracoesDaListaDeAnexos).avisoDaLista());
  expect(host.querySelectorAll('[role=alert]')).toHaveLength(1);
  expect(alerta.parentElement?.closest('[aria-live]')).toBeNull();
}

describe('ordem dos anexos do edital', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    document.body.innerHTML = '';
    permissoes.tem.mockReturnValue(true);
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
        { provide: PermissoesService, useValue: permissoes },
      ],
    });
  });

  it('grava a nova ordem, mostra-a e mantém o foco no botão acionado', async () => {
    const resposta = new Subject<unknown>();
    api.definirAnexosDoEdital.mockReturnValue(resposta);
    const c = await montar();
    c.botao('anexo-descer-a')?.focus();
    c.botao('anexo-descer-a')?.click();
    await c.estabilizar();
    expect(c.ordem()).toEqual(['a', 'b']);
    resposta.next({ ok: true, data: [formulario, cronograma] });
    await c.estabilizar();
    expect(api.definirAnexosDoEdital).toHaveBeenCalledWith('processo', {
      anexos: [
        { documentoId: 'b', nome: 'Formulário' },
        { documentoId: 'a', nome: 'Cronograma' },
      ],
    });
    expect(c.ordem()).toEqual(['b', 'a']);
    expect(document.activeElement?.id).toBe('anexo-descer-a');
  });

  it('não grava ao acionar subir no primeiro nem descer no último', async () => {
    const c = await montar();
    expect(c.botao('anexo-subir-a')?.getAttribute('aria-disabled')).toBe('true');
    expect(c.botao('anexo-descer-b')?.getAttribute('aria-disabled')).toBe('true');
    c.botao('anexo-subir-a')?.click();
    c.botao('anexo-descer-b')?.click();
    await c.estabilizar();
    expect(api.definirAnexosDoEdital).not.toHaveBeenCalled();
  });

  it('mantém a ordem anterior e avisa quando a gravação falha', async () => {
    api.definirAnexosDoEdital.mockReturnValue(throwError(() => new Error('rede')));
    const c = await montar();
    c.botao('anexo-descer-a')?.click();
    await c.estabilizar();
    await c.estabilizar();
    expect(c.ordem()).toEqual(['a', 'b']);
    expect(c.host.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível confirmar se a nova ordem foi guardada.',
    );
  });

  it('apresenta os avisos ordenados em um único alerta de perigo', async () => {
    api.definirAnexosDoEdital.mockReturnValue(throwError(() => new Error('rede')));
    const c = await montar();
    expect(c.host.querySelector('ui-alert')).toBeNull();
    c.botao('anexo-descer-a')?.click();
    await c.estabilizar();
    await c.estabilizar();
    conferirAlerta(c.host);
  });

  it('não mostra a lista nem as ações a quem não pode publicar', async () => {
    permissoes.tem.mockReturnValue(false);
    const c = await montar();
    expect(c.host.querySelector('sel-ordem-do-anexo')).toBeNull();
    expect(api.definirAnexosDoEdital).not.toHaveBeenCalled();
  });
  it('mostra todos os motivos da recusa e mantém a ordem após releitura', async () => {
    api.definirAnexosDoEdital.mockReturnValue(
      of({
        ok: false,
        problem: {
          status: 422,
          title: 'Recusado',
          code: 'falha',
          type: '',
          traceId: '',
          errors: [
            { field: 'a', code: 'a', message: 'Primeiro motivo' },
            { field: 'b', code: 'b', message: 'Segundo motivo' },
          ],
        },
      }),
    );
    const c = await montar();
    c.botao('anexo-descer-a')?.click();
    await c.estabilizar();
    await c.estabilizar();
    expect(c.ordem()).toEqual(['a', 'b']);
    expect(TestBed.inject(AlteracoesDaListaDeAnexos).avisoDaLista()).toEqual([
      'A nova ordem dos anexos não foi guardada e a lista continua como estava. Confira o motivo abaixo e tente de novo.',
      'Recusado',
      'Primeiro motivo',
      'Segundo motivo',
    ]);
  });

  it('não consome numeração ao receber recusa da troca', async () => {
    api.definirAnexosDoEdital.mockReturnValue(
      of({
        ok: false,
        problem: {
          status: 422,
          code: 'recusa',
          title: 'Recusado',
          type: '',
          traceId: '',
          errors: [{ code: 'recusa', message: 'Motivo' }],
        },
      }),
    );
    await montar();
    await TestBed.inject(TrocaDeOrdemDosAnexos).mover('a', 1);
    expect(TestBed.inject(NumeracaoDasRespostasRecusadas).proxima()).toBe(1);
  });

  it('trata espera esgotada do cliente como resultado desconhecido', async () => {
    api.definirAnexosDoEdital.mockReturnValue(
      of(
        apiFailure(
          {
            type: 'about:blank',
            status: 504,
            code: 'uniplus.client.unexpected_response',
            traceId: '',
            title: 'Espera esgotada',
          },
          504,
          new HttpHeaders(),
        ),
      ),
    );
    await montar();
    await TestBed.inject(TrocaDeOrdemDosAnexos).mover('a', 1);
    expect(TestBed.inject(AlteracoesDaListaDeAnexos).avisoDaLista()[0]).toContain(
      'Não foi possível confirmar se a nova ordem foi guardada.',
    );
  });

  it('impede segunda troca enquanto a primeira aguarda resposta', async () => {
    api.definirAnexosDoEdital.mockReturnValue(new Subject());
    const c = await montar();
    const alteracoes = TestBed.inject(TrocaDeOrdemDosAnexos);
    void alteracoes.mover('a', 1);
    expect(await alteracoes.mover('a', 1)).toBe(false);
    await c.estabilizar();
    expect(api.definirAnexosDoEdital).toHaveBeenCalledTimes(1);
  });

  it('bloqueia troca sem permissão mesmo com anexos carregados', async () => {
    await montar();
    permissoes.tem.mockReturnValue(false);
    expect(await TestBed.inject(TrocaDeOrdemDosAnexos).mover('a', 1)).toBe(false);
    const fixture = TestBed.createComponent(AnexosDoEditalComponent);
    fixture.detectChanges();
    expect(api.definirAnexosDoEdital).toHaveBeenCalledTimes(0);
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll('sel-ordem-do-anexo button').length,
    ).toBe(0);
  });

  it('exclui anexo sem documento da contagem e do pedido', async () => {
    api.definirAnexosDoEdital.mockReturnValue(of({ ok: true, data: [formulario, cronograma] }));
    const c = await montar();
    const store = TestBed.inject(ProcessoSeletivoStore);
    const anexos = store.draft().publicacao.anexos;
    store.projetarSecao('publicacao', {
      anexos: [...anexos, { ...anexos[0], id: 'c', documentoAPublicarId: undefined }],
    });
    await c.estabilizar();
    expect(c.host.textContent).toContain('Anexo 1 de 2');
    expect(c.host.textContent).not.toContain('Anexo 3 de 3');
    await TestBed.inject(TrocaDeOrdemDosAnexos).mover('a', 1);
    expect(
      api.definirAnexosDoEdital.mock.calls[0][1].anexos.map(
        (a: { documentoId: string }) => a.documentoId,
      ),
    ).toEqual(['b', 'a']);
  });
  it('mantém o aviso de resultado desconhecido até confirmar exatamente a ordem pedida', async () => {
    api.definirAnexosDoEdital.mockReturnValue(throwError(() => new Error('rede')));
    const c = await montar();
    c.botao('anexo-descer-a')?.click();
    await c.estabilizar();
    await c.estabilizar();
    const alteracoes = TestBed.inject(AlteracoesDaListaDeAnexos);
    const aviso = [
      'Não foi possível confirmar se a nova ordem foi guardada. Confira a ordem da lista e, se preciso, mova de novo.',
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    ];
    expect(alteracoes.avisoDaLista()).toEqual(aviso);
    const lista = TestBed.inject(ListaDeAnexosDoRascunho);
    const extra = anexoDoServidor('c', 'Extra.pdf', 3);
    api.listarAnexosDoEdital.mockReturnValue(
      of({ ok: true, data: [formulario, cronograma, extra] }),
    );
    expect(await lista.reler()).toBe(true);
    await c.estabilizar();
    expect(c.ordem()).toEqual(['b', 'a', 'c']);
    expect(alteracoes.avisoDaLista()).toEqual(aviso);
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [formulario, cronograma] }));
    expect(await lista.reler()).toBe(true);
    await c.estabilizar();
    expect(c.ordem()).toEqual(['b', 'a']);
    expect(alteracoes.avisoDaLista()).toEqual([]);
  });

  it('envia o nome guardado e preserva o nome digitado ao trocar a ordem', async () => {
    const resposta = new Subject<unknown>();
    api.definirAnexosDoEdital.mockReturnValue(resposta);
    const c = await montar();
    const campo = c.host.querySelector<HTMLInputElement>('#anexo-nome-a');
    if (!campo) throw new Error('Campo do anexo não encontrado');
    campo.value = 'Nome digitado';
    campo.dispatchEvent(new Event('input'));
    c.botao('anexo-descer-a')?.click();
    await c.estabilizar();
    expect(api.definirAnexosDoEdital).toHaveBeenCalledWith('processo', {
      anexos: [
        { documentoId: 'b', nome: 'Formulário' },
        { documentoId: 'a', nome: 'Cronograma' },
      ],
    });
    resposta.next({ ok: true, data: [formulario, cronograma] });
    await c.estabilizar();
    expect(c.host.querySelector<HTMLInputElement>('#anexo-nome-a')?.value).toBe('Nome digitado');
  });

  it.each(['sucesso', 'falha'])(
    'descarta a resposta tardia de %s após trocar de processo',
    async (resultado) => {
      const resposta = new Subject<unknown>();
      api.definirAnexosDoEdital.mockReturnValue(resposta);
      const c = await montar();
      const movimento = TestBed.inject(TrocaDeOrdemDosAnexos).mover('a', 1);
      await c.estabilizar();
      const novo = anexoDoServidor('novo', 'Novo.pdf', 1);
      api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [novo] }));
      const store = TestBed.inject(ProcessoSeletivoStore);
      store.reset();
      store.processoSeletivoId.set('outro');
      store.passoAtual.set(store.totalDePassos - 1);
      await c.estabilizar();
      expect(c.ordem()).toEqual(['novo']);
      resposta.next(
        resultado === 'sucesso'
          ? { ok: true, data: [formulario, cronograma] }
          : { ok: false, status: 422, problem: { title: 'Recusa antiga', errors: [] } },
      );
      await movimento;
      await c.estabilizar();
      expect(c.ordem()).toEqual(['novo']);
      expect(TestBed.inject(AlteracoesDaListaDeAnexos).avisoDaLista()).toEqual([]);
    },
  );

  it('trata falha de comunicação como resultado desconhecido até confirmar a ordem', async () => {
    api.definirAnexosDoEdital.mockReturnValue(
      of(
        apiFailure(
          {
            type: 'about:blank',
            status: 0,
            code: 'uniplus.client.network_error',
            traceId: '',
            title: 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
          },
          0,
          new HttpHeaders(),
        ),
      ),
    );
    const c = await montar();
    c.botao('anexo-descer-a')?.click();
    await c.estabilizar();
    await c.estabilizar();
    const alteracoes = TestBed.inject(AlteracoesDaListaDeAnexos);
    expect(alteracoes.avisoDaLista()).toEqual([
      'Não foi possível confirmar se a nova ordem foi guardada. Confira a ordem da lista e, se preciso, mova de novo.',
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    ]);
    expect(c.host.textContent).not.toContain('não foi guardada e a lista continua como estava');
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [formulario, cronograma] }));
    expect(await TestBed.inject(ListaDeAnexosDoRascunho).reler()).toBe(true);
    await c.estabilizar();
    expect(c.ordem()).toEqual(['b', 'a']);
    expect(alteracoes.avisoDaLista()).toEqual([]);
  });
});
