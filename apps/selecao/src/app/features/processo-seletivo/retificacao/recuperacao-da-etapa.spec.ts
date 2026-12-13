import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { AvisoDaReleituraComponent } from './aviso-da-releitura.component';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { ReleituraDaRetificacao } from './releitura-da-retificacao.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

const documento = { formato: 'uniplus.selecao.configuracao' as const, versaoFormato: 1 as const };
const base = { id: 'processo', versao: 1, etag: 'versao', documento };
const etapa = {
  chave: 'nova',
  nome: 'Minha etapa',
  bancas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO' }],
};

it('inclui novamente a etapa e suas configurações pelo aviso', () => {
  const { tela, edicao } = preparar();
  edicao.aplicar((atual) => ({ ...atual, etapas: [] }));
  tela.detectChanges();
  const botao = tela.nativeElement.querySelector('[aria-label="Incluir de novo Minha etapa"]');
  expect(botao).not.toBeNull();
  botao.click();
  tela.detectChanges();
  expect(edicao.documento()?.etapas).toEqual([etapa]);
});

function prepararProvedores(): void {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      ReleituraDaRetificacao,
      { provide: LeituraDaVersaoVigente, useValue: {} },
      {
        provide: PublicacaoDaRetificacao,
        useFactory: () => ({ edicao: TestBed.inject(RetificacaoEmEdicao) }),
      },
    ],
  });
}

function preparar() {
  prepararProvedores();
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir(base);
  edicao.aplicar((atual) => ({ ...atual, etapas: [etapa] }));
  const troca = edicao.trocarBase({
    ...base,
    documento: { ...documento, etapas: [{ chave: 'nova', nome: 'Publicada' }] },
  });
  TestBed.inject(ReleituraDaRetificacao).inclusoesEmConflito.set(troca.inclusoesEmConflito);
  const tela = TestBed.createComponent(AvisoDaReleituraComponent);
  tela.componentRef.setInput('enderecoDaConsulta', ['/']);
  return { tela, edicao };
}
