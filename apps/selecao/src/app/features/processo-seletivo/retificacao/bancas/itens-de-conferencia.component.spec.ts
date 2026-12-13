import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ItensDeConferenciaComponent } from './itens-de-conferencia.component';

const documento: DocumentoDaConfiguracao = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
};
const bancaInicial: DocumentoDaConfiguracaoBanca = {
  chave: 'banca',
  tipoBancaCodigo: 'TIPO',
  limiteDeCadastrosPorAvaliador: 4,
};

function configurarTeste(): void {
  const listar = () =>
    of({
      ok: true,
      data: [{ codigo: 'A', nome: 'Primeira' }],
      status: 200,
      headers: new HttpHeaders(),
    });
  TestBed.configureTestingModule({
    imports: [ItensDeConferenciaComponent],
    providers: [{ provide: ModalidadesApi, useValue: { listar } }],
  });
}

function montar(consulta = false, inicial = bancaInicial) {
  configurarTeste();
  const tela = TestBed.createComponent(ItensDeConferenciaComponent);
  let banca = inicial;
  tela.componentRef.setInput('idBase', 'itens');
  tela.componentRef.setInput('documento', documento);
  tela.componentRef.setInput('reservas', { original: documento, criadas: ['item-documento'] });
  tela.componentRef.setInput('banca', banca);
  tela.componentRef.setInput('desabilitada', consulta);
  tela.componentInstance.alterada.subscribe((editar) => {
    banca = editar(banca);
    tela.componentRef.setInput('banca', banca);
  });
  tela.detectChanges();
  return { tela, atual: () => banca, elemento: tela.nativeElement as HTMLElement };
}

function mudar(elemento: HTMLElement, seletor: string, valor: string): void {
  const campo = elemento.querySelector<HTMLInputElement>(seletor);
  if (!campo) throw new Error(`Campo ausente: ${seletor}`);
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
}

function clicar(elemento: HTMLElement, seletor: string): void {
  const botao = elemento.querySelector<HTMLElement>(seletor);
  if (!botao) throw new Error(`Controle ausente: ${seletor}`);
  botao.click();
}

function incluir(montagem: ReturnType<typeof montar>, texto: string): void {
  mudar(montagem.elemento, '#itens-novo', texto);
  clicar(montagem.elemento, '#itens-incluir');
  montagem.tela.detectChanges();
}

describe('itens de conferência', () => {
  it('inclui com chave reservada distinta e edita sem perder dados', () => {
    const montagem = montar();
    incluir(montagem, 'Documento');
    expect(montagem.atual().itensDeConferencia?.[0].chave).not.toBe('item-documento');
    mudar(montagem.elemento, 'ol li input[type="text"]', 'Documento atualizado');
    montagem.tela.detectChanges();
    expect(montagem.atual().itensDeConferencia?.[0].texto).toBe('Documento atualizado');
    expect(montagem.atual().limiteDeCadastrosPorAvaliador).toBe(4);
    expect(montagem.elemento.textContent).not.toContain(
      montagem.atual().itensDeConferencia?.[0].chave,
    );
  });
  it('reordena e retira itens', () => {
    const montagem = montar();
    incluir(montagem, 'Documento');
    incluir(montagem, 'Comprovante');
    clicar(
      montagem.elemento,
      'ol li:nth-child(2) button[aria-label="Subir o item 2: Comprovante"]',
    );
    montagem.tela.detectChanges();
    expect(montagem.atual().itensDeConferencia?.map((item) => item.texto)).toEqual([
      'Comprovante',
      'Documento',
    ]);
    clicar(
      montagem.elemento,
      'ol li:first-child button[aria-label="Retirar o item 1: Comprovante"]',
    );
    montagem.tela.detectChanges();
    expect(montagem.atual().itensDeConferencia?.map((item) => item.texto)).toEqual(['Documento']);
  });
  it('altera modalidades do item usando o catálogo', () => {
    const montagem = montar();
    incluir(montagem, 'Documento');
    clicar(montagem.elemento, 'ol li input[type="checkbox"]');
    montagem.tela.detectChanges();
    expect(montagem.atual().itensDeConferencia?.[0].modalidadesDaConvocacao).toEqual(['A']);
    clicar(montagem.elemento, 'ol li input[type="checkbox"]');
    montagem.tela.detectChanges();
    expect(montagem.atual().itensDeConferencia?.[0].modalidadesDaConvocacao).toBeUndefined();
  });
  it('não grava eventos em consulta', () => {
    const inicial = {
      ...bancaInicial,
      itensDeConferencia: [
        { chave: 'primeiro', texto: 'Documento' },
        { chave: 'segundo', texto: 'Comprovante' },
      ],
    };
    const montagem = montar(true, inicial);
    mudar(montagem.elemento, '#itens-novo', 'Outro');
    mudar(montagem.elemento, 'ol li input[type="text"]', 'Alterado');
    montagem.elemento
      .querySelectorAll('button')
      .forEach((botao) => botao.dispatchEvent(new Event('click')));
    expect(montagem.atual()).toEqual(inicial);
    expect(montagem.elemento.querySelector<HTMLInputElement>('#itens-novo')?.disabled).toBe(true);
  });
});
