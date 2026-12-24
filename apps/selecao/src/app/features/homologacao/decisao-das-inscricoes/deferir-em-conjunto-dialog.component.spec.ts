import { HttpContext, HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import {
  DecisoesDaHomologacaoApi,
  IdentificadoresDaApuracaoApi,
} from '@uniplus/shared-data/selecao';
import { esperarFecharIndisponivel } from '@uniplus/shared-testing';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as focoDaRecusa from '@uniplus/shared-ui/components';
import { ParecerEmConjuntoDialogComponent } from '../../parecer-da-banca/parecer-em-conjunto-dialog.component';
import { ParecerEmConjunto } from '../../parecer-da-banca/parecer-em-conjunto';
import { MotivosDoParecer } from '../../parecer-da-banca/motivos-do-parecer';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';

const headers = new HttpHeaders();
const ok = () => apiOk({ quantidadeDeDecisoes: 1, decididoEm: '2026-12-18' }, 200, headers);
const falha = (status: number) =>
  apiFailure({ type: '', title: '', status, code: 'erro', traceId: '' }, status, headers);
const chave = (contexto: HttpContext) =>
  [...contexto.keys()].map((token) => contexto.get(token)).find((v) => typeof v === 'string');
const local = { processoId: 'p', faseId: 'f', bancaId: 'b' };
const filtro = { sugestao: 'todas', situacaoDoParecer: 'todas', numeroDaInscricao: '' } as const;
let fixture: ComponentFixture<ParecerEmConjuntoDialogComponent>;
let decidir: ReturnType<typeof vi.fn>;
let listar: ReturnType<typeof vi.fn>;
let favoraveis: ReturnType<typeof signal<{ id: string; descricao: string }[]>>;

function elemento<T extends Element>(seletor: string): T {
  const encontrado = fixture.nativeElement.querySelector(seletor) as T | null;
  expect(encontrado, `elemento ausente: ${seletor}`).not.toBeNull();
  if (!encontrado) throw new Error(`elemento ausente: ${seletor}`);
  return encontrado;
}

function iniciar(escopo: object = { tipo: 'pagina', ids: ['id-1'] }, quantidade = 1): void {
  fixture = TestBed.createComponent(ParecerEmConjuntoDialogComponent);
  fixture.componentRef.setInput('local', local);
  fixture.componentRef.setInput('escopo', escopo);
  fixture.componentRef.setInput('quantidade', quantidade);
  fixture.componentRef.setInput('descricaoDoEscopo', 'inscrições selecionadas');
  fixture.componentInstance.aberto.set(true);
  fixture.detectChanges();
}

function escolher(): void {
  const select = elemento<HTMLSelectElement>('select');
  select.value = 'motivo';
  select.dispatchEvent(new Event('change'));
  fixture.detectChanges();
}

async function confirmar(): Promise<void> {
  elemento<HTMLButtonElement>('button.btn--primary').click();
  await fixture.whenStable();
  fixture.detectChanges();
}

function textoForaDaLista(): string {
  const copia = elemento('dialog').cloneNode(true) as Element;
  copia.querySelector('ul')?.remove();
  return copia.textContent ?? '';
}

function verificarPrivacidade(): void {
  for (const texto of [elemento('ul').textContent, textoForaDaLista()]) {
    expect(texto).not.toContain('Nome Fictício');
    expect(texto).not.toContain('123.456.789-00');
  }
  expect(textoForaDaLista()).not.toContain('numero-secreto');
}

describe('ParecerEmConjuntoDialogComponent', () => {
  beforeEach(() => {
    decidir = vi.fn(() => of(ok()));
    listar = vi.fn(() => of(apiOk([], 200, headers)));
    favoraveis = signal([{ id: 'motivo', descricao: 'Favorável' }]);
    TestBed.configureTestingModule({
      providers: [
        ATO_DA_HOMOLOGACAO,
        ParecerEmConjunto,
        { provide: DecisoesDaHomologacaoApi, useValue: { decidir } },
        { provide: IdentificadoresDaApuracaoApi, useValue: { listar } },
      ],
    });
    TestBed.overrideComponent(ParecerEmConjuntoDialogComponent, {
      remove: { providers: [MotivosDoParecer] },
      add: {
        providers: [
          {
            provide: MotivosDoParecer,
            useValue: {
              favoraveis,
              carregando: signal(false),
              erro: signal(''),
              carregar: vi.fn(),
            },
          },
        ],
      },
    });
  });

  it('envia o motivo escolhido e o corpo de deferimento', async () => {
    iniciar();
    escolher();
    await confirmar();
    expect(decidir).toHaveBeenCalledTimes(1);
    expect(decidir.mock.calls[0][1]).toEqual({
      resultado: 'DEFERIDA',
      motivoId: 'motivo',
      inscricaoIds: ['id-1'],
    });
  });

  it.each(['configuracao_mudou', 'designacao_mudou'])(
    'emite mudança ao interromper: %s',
    async (codigo) => {
      const problema = {
        type: '',
        title: '',
        status: 409,
        code: `uniplus.selecao.ato_da_banca.${codigo}`,
        traceId: '',
      };
      decidir.mockReturnValueOnce(of(apiFailure(problema, 409, headers)));
      iniciar();
      escolher();
      const emitida = vi.fn();
      fixture.componentInstance.mudouAConfiguracao.subscribe(emitida);
      await confirmar();
      expect(emitida).toHaveBeenCalledTimes(1);
    },
  );

  it('desabilita confirmação sem motivo e com catálogo vazio', () => {
    iniciar();
    expect(elemento<HTMLButtonElement>('button.btn--primary').getAttribute('aria-disabled')).toBe(
      'true',
    );
    elemento<HTMLButtonElement>('button.btn--primary').click();
    expect(decidir).not.toHaveBeenCalled();
    escolher();
    favoraveis.set([]);
    fixture.detectChanges();
    expect(elemento<HTMLButtonElement>('button.btn--primary').getAttribute('aria-disabled')).toBe(
      'true',
    );
    elemento<HTMLButtonElement>('button.btn--primary').click();
    expect(decidir).not.toHaveBeenCalled();
    expect(elemento('ui-alert').textContent).toContain('Não há motivo cadastrado');
  });

  it('bloqueia fechamento e Esc durante o envio', async () => {
    const resposta = new Subject<ReturnType<typeof ok>>();
    decidir.mockReturnValueOnce(resposta);
    iniciar();
    escolher();
    elemento<HTMLButtonElement>('button.btn--primary').click();
    fixture.detectChanges();
    expect(elemento<HTMLButtonElement>('button.btn--primary').getAttribute('aria-disabled')).toBe(
      'true',
    );
    elemento<HTMLButtonElement>('button.btn--primary').click();
    expect(decidir).toHaveBeenCalledTimes(1);
    esperarFecharIndisponivel(elemento('dialog'));
    const cancel = new Event('cancel', { cancelable: true });
    elemento('dialog').dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(fixture.componentInstance.aberto()).toBe(true);
    resposta.next(ok());
    resposta.complete();
    await vi.waitFor(() => expect(fixture.componentInstance.aberto()).toBe(false));
  });

  it.each([
    ['recusa 422', falha(422)],
    ['sucesso', ok()],
  ])('não emite eventos após destruição com %s', async (descricao, resultado) => {
    const resposta = new Subject<ReturnType<typeof ok> | ReturnType<typeof falha>>();
    decidir.mockReturnValueOnce(resposta);
    iniciar({ tipo: 'pagina', ids: Array.from({ length: 1001 }, (_, i) => `id-${i}`) }, 1001);
    escolher();
    const componente = fixture.componentInstance;
    const eventos = [
      componente.decidido,
      componente.mudouAConfiguracao,
      componente.resultadoFoiPublicado,
    ];
    const emissoes = eventos.map((evento) => vi.spyOn(evento, 'emit'));
    const foco = vi.spyOn(focoDaRecusa, 'levarOFocoARecusa');
    const conclusao = (componente as unknown as { confirmar(): Promise<void> }).confirmar();
    fixture.destroy();
    resposta.next(resultado);
    resposta.complete();
    await expect(conclusao).resolves.toBeUndefined();
    emissoes.forEach((emissao) => expect(emissao).not.toHaveBeenCalled());
    expect(foco).not.toHaveBeenCalled();
    expect(decidir).toHaveBeenCalledTimes(descricao === 'sucesso' ? 2 : 1);
    foco.mockRestore();
  });

  it('pede nova confirmação quando a contagem muda', async () => {
    listar.mockReturnValue(of(apiOk([{ inscricaoId: 'id-1' }], 200, headers)));
    iniciar({ tipo: 'filtro', filtro, quantidade: 2 }, 2);
    escolher();
    await confirmar();
    expect(elemento('[role="alert"]').textContent).toContain('agora é 1 inscrição');
    expect(elemento('dialog').textContent).toContain('A 1 inscrição');
    expect(elemento('button.btn--primary').textContent).toContain('1 inscrição');
    expect(decidir).not.toHaveBeenCalled();
    await confirmar();
    expect(decidir).toHaveBeenCalledTimes(1);
  });

  it('informa que não há inscrições quando a contagem cai a zero', async () => {
    iniciar({ tipo: 'filtro', filtro, quantidade: 2 }, 2);
    escolher();
    await confirmar();
    expect(elemento('dialog').textContent).toContain('Não há inscrições para deferir');
    expect(elemento('[role="alert"]').textContent).toContain('são 0 inscrições');
    expect(fixture.nativeElement.querySelector('button.btn--primary')).toBeNull();
    expect(decidir).not.toHaveBeenCalled();
  });

  it('avisa ao fechar quando o resultado foi publicado', async () => {
    listar.mockReturnValue(
      of(apiOk([], 200, new HttpHeaders({ 'X-Resultado-Publicado': 'true' }))),
    );
    iniciar({ tipo: 'filtro', filtro, quantidade: 2 }, 2);
    escolher();
    const emitido = vi.fn();
    fixture.componentInstance.resultadoFoiPublicado.subscribe(emitido);
    await confirmar();
    elemento<HTMLButtonElement>('button.btn--tertiary:not([aria-label])').click();
    fixture.detectChanges();
    expect(emitido).toHaveBeenCalledTimes(1);
  });

  it('anuncia o progresso enquanto o segundo pedido está pendente', async () => {
    const resposta = new Subject<ReturnType<typeof ok>>();
    decidir.mockReturnValueOnce(of(ok())).mockReturnValueOnce(resposta);
    const ids = Array.from({ length: 2400 }, (_, i) => `id-${i}`);
    iniciar({ tipo: 'pagina', ids }, 2400);
    escolher();
    elemento<HTMLButtonElement>('button.btn--primary').click();
    await vi.waitFor(() => expect(decidir).toHaveBeenCalledTimes(2));
    fixture.detectChanges();
    expect(elemento('[aria-live="polite"]').textContent).toContain('Deferidas 1.000 de 2.400');
    expect(elemento('[aria-live="polite"]').closest('[aria-busy="true"]')).toBeNull();
    resposta.next(ok());
    resposta.complete();
    await vi.waitFor(() => expect(fixture.componentInstance.aberto()).toBe(false));
  });

  it('apresenta recusas por inscrição sem divulgar dados pessoais', async () => {
    const errors = [0, 1].map((i) => ({
      field: `inscricaoIds[${i}]`,
      code: 'uniplus.selecao.parecer_da_inscricao.parecer_repetido',
      message: 'Nome Fictício 123.456.789-00 numero-secreto',
    }));
    const problema = apiFailure(
      { type: '', title: 'Nome Fictício', status: 422, code: 'erro', traceId: '', errors },
      422,
      headers,
    );
    decidir.mockReturnValueOnce(of(ok())).mockReturnValueOnce(of(problema));
    const ids = Array.from({ length: 1002 }, (_, i) => `id-${i}`);
    iniciar({ tipo: 'pagina', ids, numeroPorId: { 'id-1000': 'numero-secreto' } }, 1002);
    escolher();
    await confirmar();
    expect(elemento('ul').textContent).toContain('numero-secreto');
    expect(elemento('ul').textContent).toContain('inscrição sem número');
    expect(elemento('dialog').textContent).toContain(
      'Neste pedido nenhuma inscrição foi deferida. Já deferidas antes: 1.000.',
    );
    expect(fixture.nativeElement.querySelector('button.btn--primary')).toBeNull();
    expect(elemento('button.btn--tertiary:not([aria-label])').textContent).toContain('Fechar');
    verificarPrivacidade();
  });

  it('anuncia a parada e o resultado parcial, e atualiza a lista ao fechar', async () => {
    const resposta = new Subject<ReturnType<typeof ok>>();
    decidir.mockReturnValueOnce(resposta);
    const ids = Array.from({ length: 1001 }, (_, i) => `id-${i}`);
    iniciar({ tipo: 'pagina', ids }, 1001);
    escolher();
    const emitido = vi.fn();
    fixture.componentInstance.decidido.subscribe(emitido);
    elemento<HTMLButtonElement>('button.btn--primary').click();
    fixture.detectChanges();
    const parar = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((botao) => botao.textContent?.includes('Parar depois'));
    parar?.click();
    fixture.detectChanges();
    expect(elemento('[aria-live="polite"]').textContent).toContain(
      'Parando depois do pedido atual…',
    );
    expect(elemento('[aria-live="polite"]').closest('[aria-busy="true"]')).toBeNull();
    resposta.next(ok());
    resposta.complete();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(elemento('[aria-live="polite"]').textContent).toContain(
        'Foram deferidas 1.000 de 1.001 inscrições antes da interrupção.',
      );
    });
    expect(decidir).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('button.btn--primary')).toBeNull();
    elemento<HTMLButtonElement>('button.btn--tertiary:not([aria-label])').click();
    fixture.detectChanges();
    expect(emitido).toHaveBeenCalledWith(1000);
  });

  it('não emite decisão ao fechar uma recusa sem inscrições deferidas', async () => {
    decidir.mockReturnValueOnce(of(falha(422)));
    iniciar();
    escolher();
    const emitido = vi.fn();
    fixture.componentInstance.decidido.subscribe(emitido);
    await confirmar();
    expect(elemento('[aria-live="polite"]').textContent).toContain(
      'Nenhuma inscrição foi deferida.',
    );
    elemento<HTMLButtonElement>('button.btn--tertiary:not([aria-label])').click();
    fixture.detectChanges();
    expect(emitido).not.toHaveBeenCalled();
  });

  it('anuncia o resultado parcial antes da mudança de configuração uma única vez', async () => {
    const problema = {
      type: '',
      title: '',
      status: 409,
      traceId: '',
      code: 'uniplus.selecao.ato_da_banca.configuracao_mudou',
    };
    decidir
      .mockReturnValueOnce(of(ok()))
      .mockReturnValueOnce(of(apiFailure(problema, 409, headers)));
    const ids = Array.from({ length: 1001 }, (_, i) => `id-${i}`);
    iniciar({ tipo: 'pagina', ids }, 1001);
    escolher();
    const eventos: (number | string)[] = [];
    fixture.componentInstance.decidido.subscribe((n) => eventos.push(n));
    fixture.componentInstance.mudouAConfiguracao.subscribe(() => eventos.push('mudou'));
    await confirmar();
    elemento<HTMLButtonElement>('button.btn--tertiary:not([aria-label])').click();
    fixture.detectChanges();
    expect(eventos).toEqual([1000, 'mudou']);
  });

  it('preserva resposta incerta ao reabrir e repete corpo e chave', async () => {
    decidir.mockReturnValueOnce(of(falha(503)));
    iniciar();
    escolher();
    await confirmar();
    expect(elemento('button.btn--primary').textContent).toContain('Repetir');
    expect(elemento('ui-recusa-no-dialogo').textContent).toContain(
      'Não sabemos se o parecer foi registrado',
    );
    elemento<HTMLButtonElement>('button.btn--tertiary:not([aria-label])').click();
    fixture.detectChanges();
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    expect(elemento('button.btn--primary').textContent).toContain('Repetir');
    expect(elemento('ui-recusa-no-dialogo').textContent).toContain(
      'Não sabemos se o parecer foi registrado',
    );
    await confirmar();
    expect(decidir).toHaveBeenCalledTimes(2);
    expect(decidir.mock.calls[1][1]).toEqual(decidir.mock.calls[0][1]);
    expect(chave(decidir.mock.calls[0][2])).toBeTruthy();
    expect(chave(decidir.mock.calls[1][2])).toBe(chave(decidir.mock.calls[0][2]));
  });
});
