import { HttpContext, HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import {
  DecisoesDaHomologacaoApi,
  IdentificadoresDaApuracaoApi,
} from '@uniplus/shared-data/selecao';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as focoDaRecusa from '@uniplus/shared-ui/components';
import { ParecerEmConjuntoDialogComponent } from '../../parecer-da-banca/parecer-em-conjunto-dialog.component';
import { ParecerEmConjunto } from '../../parecer-da-banca/parecer-em-conjunto';
import { MotivosDoParecer } from '../../parecer-da-banca/motivos-do-parecer';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';

const headers = new HttpHeaders();
const ok = () => apiOk({ quantidadeDeDecisoes: 1, decididoEm: '2026-12-18' }, 200, headers);
const semResposta = () =>
  apiFailure({ type: '', title: '', status: 503, code: 'erro', traceId: '' }, 503, headers);
/** A recusa que a API devolve de verdade ao não aceitar o motivo: 422 com causa do campo `motivoId`. */
const recusaDoMotivo = () =>
  apiFailure(
    {
      type: '',
      title: 'Recusa de validação',
      status: 422,
      detail: 'O motivo informado não pode ser usado nesta fase.',
      code: 'uniplus.selecao.parecer_da_inscricao.motivo_nao_aceito',
      traceId: '',
      errors: [
        {
          field: 'motivoId',
          code: 'uniplus.selecao.parecer_da_inscricao.motivo_nao_aceito',
          message: 'O motivo informado não pode ser usado nesta fase.',
        },
      ],
    },
    422,
    headers,
  );
/** A recusa com o motivo e uma inscrição da lista junto: nenhuma se corrige sozinha no diálogo. */
const recusaMista = () =>
  apiFailure(
    {
      type: '',
      title: 'Recusa de validação',
      status: 422,
      detail: 'O pedido tem recusas.',
      code: 'uniplus.selecao.parecer_da_inscricao.motivo_nao_aceito',
      traceId: '',
      errors: [
        {
          field: 'motivoId',
          code: 'uniplus.selecao.parecer_da_inscricao.motivo_nao_aceito',
          message: 'O motivo informado não pode ser usado nesta fase.',
        },
        {
          field: 'inscricaoIds[0]',
          code: 'uniplus.selecao.parecer_da_inscricao.inscricao_nao_disponivel',
          message: 'A inscrição não está disponível neste pedido.',
        },
      ],
    },
    422,
    headers,
  );
const chave = (contexto: HttpContext) =>
  [...contexto.keys()]
    .map((token) => contexto.get(token))
    .find((valor) => typeof valor === 'string');
const local = { processoId: 'p', faseId: 'f', bancaId: 'b' };
const filtro = { sugestao: 'todas', situacaoDoParecer: 'todas', numeroDaInscricao: '' } as const;
let fixture: ComponentFixture<ParecerEmConjuntoDialogComponent>;
let decidir: ReturnType<typeof vi.fn>;
let listar: ReturnType<typeof vi.fn>;

function elemento<T extends Element>(seletor: string): T {
  const encontrado = fixture.nativeElement.querySelector(seletor) as T | null;
  expect(encontrado, `elemento ausente: ${seletor}`).not.toBeNull();
  if (!encontrado) throw new Error(`elemento ausente: ${seletor}`);
  return encontrado;
}

function iniciar(escopo: object = { tipo: 'pagina', ids: ['id-1', 'id-2'] }, quantidade = 2): void {
  fixture = TestBed.createComponent(ParecerEmConjuntoDialogComponent);
  fixture.componentRef.setInput('local', local);
  fixture.componentRef.setInput('escopo', escopo);
  fixture.componentRef.setInput('quantidade', quantidade);
  fixture.componentRef.setInput('descricaoDoEscopo', 'inscrições selecionadas');
  fixture.componentInstance.aberto.set(true);
  fixture.detectChanges();
}

function escolher(motivo: string): void {
  const select = elemento<HTMLSelectElement>('select');
  select.value = motivo;
  select.dispatchEvent(new Event('change'));
  fixture.detectChanges();
}

async function confirmar(): Promise<void> {
  elemento<HTMLButtonElement>('button.btn--primary').click();
  await fixture.whenStable();
  fixture.detectChanges();
}

function fechar(): void {
  elemento<HTMLButtonElement>('button.btn--tertiary:not([aria-label])').click();
  fixture.detectChanges();
}

describe('recusa do campo no deferimento em conjunto', () => {
  beforeEach(() => {
    decidir = vi.fn(() => of(ok()));
    listar = vi.fn(() => of(apiOk([], 200, headers)));
    const favoraveis = signal([
      { id: 'motivo-1', descricao: 'Favorável 1' },
      { id: 'motivo-2', descricao: 'Favorável 2' },
      { id: 'motivo-3', descricao: 'Favorável 3' },
    ]);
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

  it('libera a correção do motivo recusado e envia de novo sem fechar o diálogo', async () => {
    const foco = vi.spyOn(focoDaRecusa, 'levarOFocoARecusa');
    decidir.mockReturnValueOnce(of(recusaDoMotivo()));
    iniciar();
    escolher('motivo-1');
    await confirmar();
    expect(decidir).toHaveBeenCalledTimes(1);
    expect(decidir.mock.calls[0][1]).toEqual({
      resultado: 'DEFERIDA',
      motivoId: 'motivo-1',
      inscricaoIds: ['id-1', 'id-2'],
    });
    expect(elemento('dialog').textContent).toContain(
      'O motivo escolhido não pode ser usado nesta fase. Escolha outro.',
    );
    expect(elemento<HTMLSelectElement>('select').getAttribute('aria-invalid')).toBe('true');
    expect(elemento('fieldset').hasAttribute('disabled')).toBe(false);
    expect(elemento<HTMLSelectElement>('select').value).toBe('motivo-1');
    const botao = elemento<HTMLButtonElement>('button.btn--primary');
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.textContent).toContain('Confirmar deferimento de 2 inscrições');
    expect(foco).toHaveBeenCalledTimes(1);
    foco.mockRestore();
    escolher('motivo-2');
    await confirmar();
    expect(decidir).toHaveBeenCalledTimes(2);
    expect(decidir.mock.calls[1][1]).toEqual({
      resultado: 'DEFERIDA',
      motivoId: 'motivo-2',
      inscricaoIds: ['id-1', 'id-2'],
    });
    expect(chave(decidir.mock.calls[1][2])).toBeTruthy();
    expect(chave(decidir.mock.calls[1][2])).not.toBe(chave(decidir.mock.calls[0][2]));
    await vi.waitFor(() => expect(fixture.componentInstance.aberto()).toBe(false));
  });

  it('não envia com o motivo vazio depois da recusa do campo', async () => {
    decidir.mockReturnValueOnce(of(recusaDoMotivo()));
    iniciar();
    escolher('motivo-1');
    await confirmar();
    escolher('');
    expect(elemento('fieldset').hasAttribute('disabled')).toBe(false);
    const botao = elemento<HTMLButtonElement>('button.btn--primary');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    await confirmar();
    expect(decidir).toHaveBeenCalledTimes(1);
  });

  it('recusa do motivo com uma inscrição da lista continua bloqueada', async () => {
    decidir.mockReturnValueOnce(of(recusaMista()));
    iniciar();
    escolher('motivo-1');
    await confirmar();
    expect(elemento('fieldset').hasAttribute('disabled')).toBe(true);
    expect(fixture.nativeElement.querySelector('button.btn--primary')).toBeNull();
    expect(elemento('dialog').textContent).toContain(
      'Não foi possível usar esta inscrição neste pedido.',
    );
    expect(elemento('dialog').textContent).toContain(
      'O motivo escolhido não pode ser usado nesta fase.',
    );
    expect(elemento<HTMLSelectElement>('select').value).toBe('motivo-1');
    expect(elemento('button.btn--tertiary:not([aria-label])').textContent).toContain('Fechar');
  });

  it('recusa de um campo que o deferimento não tem continua bloqueada', async () => {
    const recusa = recusaDoMotivo();
    const code = 'uniplus.selecao.parecer_da_inscricao.texto_invalido';
    const errors = [{ field: 'textoComplementar', code, message: 'Texto recusado.' }];
    decidir.mockReturnValueOnce(of({ ...recusa, problem: { ...recusa.problem, code, errors } }));
    iniciar();
    escolher('motivo-1');
    await confirmar();
    expect(elemento('fieldset').hasAttribute('disabled')).toBe(true);
    expect(fixture.nativeElement.querySelector('button.btn--primary')).toBeNull();
  });

  it('depois de um registro parcial envia só as que faltam com o motivo corrigido', async () => {
    const ids = Array.from({ length: 1002 }, (_, indice) => `id-${indice}`);
    const emitido = vi.fn();
    decidir.mockReturnValueOnce(of(ok())).mockReturnValueOnce(of(recusaDoMotivo()));
    iniciar({ tipo: 'pagina', ids }, 1002);
    fixture.componentInstance.decidido.subscribe(emitido);
    escolher('motivo-1');
    await confirmar();
    expect(elemento('dialog').textContent).toContain('Já deferidas antes: 1.000.');
    expect(elemento('[aria-live="polite"]').textContent).toContain(
      'Foram deferidas 1.000 de 1.002 inscrições antes da interrupção.',
    );
    const botao = elemento<HTMLButtonElement>('button.btn--primary');
    expect(botao.textContent).toContain('Confirmar deferimento de 2 inscrições');
    escolher('motivo-2');
    await confirmar();
    expect(decidir).toHaveBeenCalledTimes(3);
    expect(decidir.mock.calls[2][1]).toEqual({
      resultado: 'DEFERIDA',
      motivoId: 'motivo-2',
      inscricaoIds: ['id-1000', 'id-1001'],
    });
    expect(chave(decidir.mock.calls[2][2])).not.toBe(chave(decidir.mock.calls[0][2]));
    expect(chave(decidir.mock.calls[2][2])).not.toBe(chave(decidir.mock.calls[1][2]));
    await vi.waitFor(() => expect(fixture.componentInstance.aberto()).toBe(false));
    expect(emitido).toHaveBeenCalledTimes(1);
    expect(emitido).toHaveBeenCalledWith(1002);
  });

  it('mantém os campos bloqueados no envio sem resposta e repete o mesmo pedido', async () => {
    decidir.mockReturnValueOnce(of(semResposta()));
    iniciar();
    escolher('motivo-1');
    await confirmar();
    expect(elemento('fieldset').hasAttribute('disabled')).toBe(true);
    expect(elemento('dialog').textContent).toContain('Este é o envio anterior, sem confirmação');
    const botao = elemento<HTMLButtonElement>('button.btn--primary');
    expect(botao.textContent).toContain('Repetir');
    await confirmar();
    expect(decidir).toHaveBeenCalledTimes(2);
    expect(decidir.mock.calls[1][1]).toEqual(decidir.mock.calls[0][1]);
    expect(chave(decidir.mock.calls[1][2])).toBe(chave(decidir.mock.calls[0][2]));
    await vi.waitFor(() => expect(fixture.componentInstance.aberto()).toBe(false));
  });

  it('nova recusa do motivo depois da correção mantém a edição e o parcial', async () => {
    const ids = Array.from({ length: 1002 }, (_, indice) => `id-${indice}`);
    const emitido = vi.fn();
    decidir
      .mockReturnValueOnce(of(ok()))
      .mockReturnValueOnce(of(recusaDoMotivo()))
      .mockReturnValueOnce(of(recusaDoMotivo()));
    iniciar({ tipo: 'pagina', ids }, 1002);
    fixture.componentInstance.decidido.subscribe(emitido);
    escolher('motivo-1');
    await confirmar();
    expect(elemento('dialog').textContent).toContain('Já deferidas antes: 1.000.');
    escolher('motivo-2');
    await confirmar();
    expect(decidir).toHaveBeenCalledTimes(3);
    expect(elemento('dialog').textContent).toContain('Já deferidas antes: 1.000.');
    expect(elemento('fieldset').hasAttribute('disabled')).toBe(false);
    expect(elemento<HTMLSelectElement>('select').value).toBe('motivo-2');
    const botao = elemento<HTMLButtonElement>('button.btn--primary');
    expect(botao.textContent).toContain('Confirmar deferimento de 2 inscrições');
    escolher('motivo-3');
    await confirmar();
    expect(decidir).toHaveBeenCalledTimes(4);
    expect(decidir.mock.calls[3][1]).toEqual({
      resultado: 'DEFERIDA',
      motivoId: 'motivo-3',
      inscricaoIds: ['id-1000', 'id-1001'],
    });
    expect(chave(decidir.mock.calls[3][2])).not.toBe(chave(decidir.mock.calls[2][2]));
    await vi.waitFor(() => expect(fixture.componentInstance.aberto()).toBe(false));
    expect(emitido).toHaveBeenCalledTimes(1);
    expect(emitido).toHaveBeenCalledWith(1002);
  });

  it('repete o pedido corrigido com a mesma identificação quando a resposta não chega', async () => {
    const ids = Array.from({ length: 1002 }, (_, indice) => `id-${indice}`);
    decidir
      .mockReturnValueOnce(of(ok()))
      .mockReturnValueOnce(of(recusaDoMotivo()))
      .mockReturnValueOnce(of(semResposta()));
    iniciar({ tipo: 'pagina', ids }, 1002);
    escolher('motivo-1');
    await confirmar();
    escolher('motivo-2');
    await confirmar();
    expect(elemento('fieldset').hasAttribute('disabled')).toBe(true);
    expect(elemento('dialog').textContent).toContain(
      'Este é o envio anterior, sem confirmação (2 inscrições',
    );
    const botao = elemento<HTMLButtonElement>('button.btn--primary');
    expect(botao.textContent).toContain('Repetir');
    await confirmar();
    expect(decidir).toHaveBeenCalledTimes(4);
    expect(decidir.mock.calls[3][1]).toEqual({
      resultado: 'DEFERIDA',
      motivoId: 'motivo-2',
      inscricaoIds: ['id-1000', 'id-1001'],
    });
    expect(decidir.mock.calls[3][1]).toEqual(decidir.mock.calls[2][1]);
    expect(chave(decidir.mock.calls[3][2])).toBe(chave(decidir.mock.calls[2][2]));
    await vi.waitFor(() => expect(fixture.componentInstance.aberto()).toBe(false));
  });

  it('mostra as quantidades durante o novo envio após o registro parcial', async () => {
    const resposta = new Subject<ReturnType<typeof ok>>();
    const ids = Array.from({ length: 1002 }, (_, indice) => `id-${indice}`);
    decidir
      .mockReturnValueOnce(of(ok()))
      .mockReturnValueOnce(of(recusaDoMotivo()))
      .mockReturnValueOnce(resposta);
    iniciar({ tipo: 'pagina', ids }, 1002);
    escolher('motivo-1');
    await confirmar();
    expect(elemento('dialog').textContent).toContain('Já deferidas antes: 1.000.');
    const antes = elemento<HTMLButtonElement>('button.btn--primary');
    expect(antes.textContent).toContain('Confirmar deferimento de 2 inscrições');
    escolher('motivo-2');
    elemento<HTMLButtonElement>('button.btn--primary').click();
    await vi.waitFor(() => expect(decidir).toHaveBeenCalledTimes(3));
    fixture.detectChanges();
    expect(elemento('[aria-live="polite"]').textContent).toContain('Deferidas 1.000 de 1.002');
    expect(elemento('dialog').textContent).toContain('As 2 inscrições');
    const durante = elemento<HTMLButtonElement>('button.btn--primary');
    expect(durante.textContent).toContain('Confirmar deferimento de 2 inscrições');
    resposta.next(ok());
    resposta.complete();
    await vi.waitFor(() => expect(fixture.componentInstance.aberto()).toBe(false));
  });

  it('continua o parecer do filtro inteiro depois da recusa do motivo', async () => {
    const dados = Array.from({ length: 1001 }, (_, indice) => ({ inscricaoId: `id-${indice}` }));
    listar.mockReturnValue(of(apiOk(dados, 200, headers)));
    decidir.mockReturnValueOnce(of(ok())).mockReturnValueOnce(of(recusaDoMotivo()));
    iniciar({ tipo: 'filtro', filtro, quantidade: 1001 }, 1001);
    escolher('motivo-1');
    await confirmar();
    expect(listar).toHaveBeenCalledTimes(1);
    expect(elemento('dialog').textContent).toContain('Já deferidas antes: 1.000.');
    escolher('motivo-2');
    await confirmar();
    expect(listar).toHaveBeenCalledTimes(1);
    expect(decidir).toHaveBeenCalledTimes(3);
    expect(decidir.mock.calls[2][1]).toEqual({
      resultado: 'DEFERIDA',
      motivoId: 'motivo-2',
      inscricaoIds: ['id-1000'],
    });
    expect(chave(decidir.mock.calls[2][2])).not.toBe(chave(decidir.mock.calls[1][2]));
  });

  it('avisa a tela uma vez ao fechar depois de registro parcial com motivo recusado', async () => {
    const ids = Array.from({ length: 1002 }, (_, indice) => `id-${indice}`);
    const emitido = vi.fn();
    decidir.mockReturnValueOnce(of(ok())).mockReturnValueOnce(of(recusaDoMotivo()));
    iniciar({ tipo: 'pagina', ids }, 1002);
    fixture.componentInstance.decidido.subscribe(emitido);
    escolher('motivo-1');
    await confirmar();
    fechar();
    expect(emitido).toHaveBeenCalledTimes(1);
    expect(emitido).toHaveBeenCalledWith(1000);
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    fechar();
    expect(emitido).toHaveBeenCalledTimes(1);
  });
});
