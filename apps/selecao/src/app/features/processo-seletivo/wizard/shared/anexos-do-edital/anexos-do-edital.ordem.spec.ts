import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { DocumentosEAtosDoProcessoApi } from '@uniplus/shared-data/selecao';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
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

describe('ordem dos anexos do edital', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    document.body.innerHTML = '';
    permissoes.tem.mockReturnValue(true);
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [cronograma, formulario] }));
    TestBed.configureTestingModule({
      imports: [AnexosDoEditalComponent],
      providers: [
        ProcessoSeletivoStore,
        ListaDeAnexosDoRascunho,
        AlteracoesDaListaDeAnexos,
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
      'A nova ordem dos anexos não foi guardada.',
    );
  });

  it('não mostra a lista nem as ações a quem não pode publicar', async () => {
    permissoes.tem.mockReturnValue(false);
    const c = await montar();
    expect(c.host.querySelector('sel-ordem-do-anexo')).toBeNull();
    expect(api.definirAnexosDoEdital).not.toHaveBeenCalled();
  });
});
