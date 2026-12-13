import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { ResumoDasBancasAlteradasComponent } from './resumo-das-bancas-alteradas.component';

it('mostra a banca de fase nova sem andamento', () => {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir(baseDaRetificacao());
  edicao.aplicar((documento) => ({ ...documento, cronograma: { fases: [faseNova] } }));
  const tela = TestBed.createComponent(ResumoDasBancasAlteradasComponent);
  tela.detectChanges();
  expect(tela.nativeElement.textContent).toContain('Banca Documental, fase Inscrição');
});

const faseNova = {
  chave: 'nova',
  tipoFaseCodigo: 'INSCRICAO',
  tipoFaseNome: 'Inscrição',
  noMesmoMomentoDaAnterior: false,
  bancasRequeridas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO', tipoBancaNome: 'Documental' }],
};
