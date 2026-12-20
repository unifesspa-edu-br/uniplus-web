import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import { PublicacaoDoProcesso } from '../wizard/passos/revisao/servicos/publicacao-do-processo.service';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { AcaoDePublicarRascunhoComponent } from './acao-de-publicar-rascunho.component';
import { ID_DO_MOTIVO_DA_PUBLICACAO } from './motivo-da-publicacao-impedida';

function montar() {
  const validar = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ProcessoSeletivoStore, useValue: { salvando: signal(false) } },
      {
        provide: OperacoesDePublicacaoDoRascunho,
        useValue: {
          aguardaConfirmacao: signal(false),
          envio: signal({ tipo: 'nao-enviada' }),
          problemaDaPublicacao: signal(null),
        },
      },
      { provide: RascunhosDeProcessosSeletivosApi, useValue: {} },
      { provide: PublicacaoDoProcesso, useValue: {} },
      { provide: CadastroInicial, useValue: {} },
      { provide: CatalogoDeFases, useValue: {} },
      { provide: ProntidaoDaPublicacao, useValue: {} },
      { provide: ConferenciaDaPublicacao, useValue: { validar } },
      { provide: RascunhoAbertoService, useValue: {} },
    ],
  });
  const tela = TestBed.createComponent(AcaoDePublicarRascunhoComponent);
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  const botao = [...elemento.querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === 'Publicar',
  );
  if (!botao) throw new Error('Botão Publicar não encontrado');
  return { tela, elemento, botao, validar };
}

describe('Publicar impedido', () => {
  it('mantém o botão no Tab, associa a frase e recusa a ativação', () => {
    const { tela, elemento, botao, validar } = montar();
    tela.componentRef.setInput('motivoDoImpedimento', ID_DO_MOTIVO_DA_PUBLICACAO);
    tela.detectChanges();
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe(ID_DO_MOTIVO_DA_PUBLICACAO);
    expect(
      elemento.querySelector(`#${ID_DO_MOTIVO_DA_PUBLICACAO}`)?.textContent?.trim(),
    ).toBeTruthy();
    botao.click();
    botao.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    tela.detectChanges();
    expect(elemento.querySelector('dialog[open]')).toBeNull();
    expect(validar).not.toHaveBeenCalled();
    tela.componentRef.setInput('motivoDoImpedimento', null);
    tela.detectChanges();
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
  });
});
