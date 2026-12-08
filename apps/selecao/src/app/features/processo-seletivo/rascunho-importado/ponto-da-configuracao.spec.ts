import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import { ConformidadeEstruturalComponent } from '../wizard/passos/revisao/secoes/conformidade-estrutural.component';

it('só permite ver o ponto quando a configuração está disponível', () => {
  TestBed.configureTestingModule({
    providers: [
      { provide: ProcessoSeletivoStore, useValue: { emConsulta: signal(false) } },
      { provide: ProntidaoDaPublicacao, useValue: { carregando: signal(false) } },
      {
        provide: ConferenciaDaPublicacao,
        useValue: {
          estruturalOk: signal(false),
          gruposEstruturais: signal([
            {
              dimensao: 'identificacao',
              ok: false,
              itens: [
                {
                  codigo: 'recusa:/identificacao/nome',
                  mensagem: 'Confira o nome',
                  ok: false,
                  idDaMensagem: 'mensagem',
                  orientacao: null,
                  passo: null,
                  referencia: null,
                },
              ],
            },
          ]),
        },
      },
    ],
  });
  const tela = TestBed.createComponent(ConformidadeEstruturalComponent);
  tela.componentRef.setInput('comAtalhoParaOPasso', false);
  tela.componentRef.setInput('pontoDisponivel', false);
  tela.detectChanges();
  const selecionado = vi.fn();
  tela.componentInstance.pontoSelecionado.subscribe(selecionado);
  const botao = tela.nativeElement.querySelector('li button') as HTMLButtonElement;
  expect(botao.disabled).toBe(true);
  botao.click();
  expect(selecionado).not.toHaveBeenCalled();
  tela.componentRef.setInput('pontoDisponivel', true);
  tela.detectChanges();
  expect(botao.disabled).toBe(false);
  botao.click();
  expect(selecionado).toHaveBeenCalledWith('/identificacao/nome');
});
