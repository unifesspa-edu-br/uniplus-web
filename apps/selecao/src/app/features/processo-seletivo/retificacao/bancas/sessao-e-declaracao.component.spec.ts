import { FormaDaSessaoDaBanca } from '@uniplus/shared-data/selecao';
import { TestBed } from '@angular/core/testing';
import type { DocumentoDaConfiguracaoBanca } from '@uniplus/shared-data/selecao';
import { expect, it } from 'vitest';
import { SessaoEDeclaracaoComponent } from './sessao-e-declaracao.component';
import { diferencasDasBancas } from './diferencas-das-bancas';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { baseDaRetificacao } from '../retificacao.testing';
import { ResumoDasBancasAlteradasComponent } from './resumo-das-bancas-alteradas.component';

const bancaInicial = { chave: 'banca', tipoBancaCodigo: 'TIPO', limiteDeCadastrosPorAvaliador: 4 };
const bancaEditada = {
  ...bancaInicial,
  formaDaSessao: {
    forma: FormaDaSessaoDaBanca.PRESENCIAL,
    local: 'Sala',
  },
  declaracaoDeParticipacao: { liberacao: { data: '2027-01-12T13:30:00Z' } },
};
const fase = { chave: 'fase', tipoFaseCodigo: 'TIPO', noMesmoMomentoDaAnterior: false };
const banca = '/cronograma/fases/0/bancasRequeridas/0';
const comum = {
  campo: `${banca}/formaDaSessao`,
  pagina: null,
  resposta: 0,
  origem: 'publicacao',
  aConferir: false,
} as const;
const recusas = [
  { ...comum, codigo: 'banca.forma_da_sessao_incoerente', mensagem: 'Primeira', ordem: 0 },
  { ...comum, codigo: 'banca.forma_da_sessao_incoerente', mensagem: 'Segunda', ordem: 1 },
  {
    ...comum,
    campo: `${banca}/declaracaoDeParticipacao/liberacao`,
    codigo: 'banca.liberacao_da_declaracao_incoerente',
    mensagem: 'Terceira',
    ordem: 2,
  },
];
const provedoresDoResumo = [
  RetificacaoEmEdicao,
  {
    provide: LeituraDaVersaoVigente,
    useValue: { andamentoConhecido: () => true, faseConcluida: () => false },
  },
];

function montar() {
  TestBed.configureTestingModule({ imports: [SessaoEDeclaracaoComponent] });
  const tela = TestBed.createComponent(SessaoEDeclaracaoComponent);
  let banca: DocumentoDaConfiguracaoBanca = bancaInicial;
  tela.componentRef.setInput('identificadorBase', 'banca');
  tela.componentRef.setInput('banca', banca);
  tela.componentInstance.alterada.subscribe((editar) => {
    banca = editar(banca);
    tela.componentRef.setInput('banca', banca);
  });
  tela.detectChanges();
  return { tela, atual: () => banca };
}

function mudar(
  tela: ReturnType<typeof montar>['tela'],
  seletor: string,
  valor: string,
  evento = 'input',
) {
  const controle = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(seletor);
  if (!controle) throw new Error(`Controle ausente: ${seletor}`);
  controle.value = valor;
  controle.dispatchEvent(new Event(evento));
  tela.detectChanges();
}

function documento(banca: DocumentoDaConfiguracaoBanca) {
  return {
    ...baseDaRetificacao().documento,
    cronograma: { fases: [{ ...fase, bancasRequeridas: [banca] }] },
  };
}

function montarResumo() {
  TestBed.configureTestingModule({ providers: provedoresDoResumo });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ ...baseDaRetificacao(), documento: documento(bancaInicial) });
  edicao.aplicar(() => documento(bancaEditada));
  const tela = TestBed.createComponent(ResumoDasBancasAlteradasComponent);
  tela.detectChanges();
  return (tela.nativeElement as HTMLElement).textContent ?? '';
}

it('altera a forma e seu dado, preservando os demais campos', () => {
  const { tela, atual } = montar();
  mudar(tela, '#banca-presencial', '', 'change');
  mudar(tela, '#banca-local', 'Sala 1');
  expect(atual().formaDaSessao).toEqual({
    forma: FormaDaSessaoDaBanca.PRESENCIAL,
    local: 'Sala 1',
  });
  mudar(tela, '#banca-videoconferencia', '', 'change');
  mudar(tela, '#banca-endereco', 'https://exemplo.org');
  expect(atual().formaDaSessao).toEqual({
    forma: FormaDaSessaoDaBanca.VIDEOCONFERENCIA,
    enderecoInstitucional: 'https://exemplo.org',
  });
  expect(atual().limiteDeCadastrosPorAvaliador).toBe(4);
  mudar(tela, '#banca-indefinida', '', 'change');
  expect(atual().formaDaSessao).toBeUndefined();
});

it('converte e retira a data no horário institucional', () => {
  const { tela, atual } = montar();
  mudar(tela, '#banca-liberacao', '2027-01-12T10:30');
  expect(atual().declaracaoDeParticipacao?.liberacao?.data).toBe('2027-01-12T13:30:00Z');
  expect(
    (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#banca-liberacao')?.value,
  ).toContain('2027-01-12T10:30');
  (tela.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('#banca-retirar')?.click();
  tela.detectChanges();
  expect(atual().declaracaoDeParticipacao).toBeUndefined();
});

it('não grava em consulta mesmo com eventos programáticos', () => {
  const { tela, atual } = montar();
  tela.componentRef.setInput('desabilitada', true);
  tela.detectChanges();
  mudar(tela, '#banca-presencial', '', 'change');
  mudar(tela, '#banca-liberacao', '2027-01-12T10:30');
  expect(atual().formaDaSessao).toBeUndefined();
  expect(atual().declaracaoDeParticipacao).toBeUndefined();
});

it('mostra três recusas junto aos campos na ordem recebida', () => {
  const { tela } = montar();
  tela.componentRef.setInput('recusas', recusas);
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  expect(elemento.querySelector('[data-recusa-sessao="forma"]')?.textContent).toMatch(
    /Primeira[\s\S]*Segunda/,
  );
  expect(elemento.querySelector('[data-recusa-sessao="liberacao"]')?.textContent).toContain(
    'Terceira',
  );
  expect(elemento.querySelector('[data-ordem-da-recusa="0"]')).toBeTruthy();
  expect(
    elemento.querySelector('[data-recusa-sessao="liberacao"][data-ordem-da-recusa="2"]'),
  ).toBeTruthy();
});

it('inclui forma e data nas diferenças', () => {
  const campos = diferencasDasBancas(documento(bancaInicial), documento(bancaEditada))[0].campos;
  expect(campos.map((campo) => campo.campo)).toEqual(
    expect.arrayContaining(['formaDaSessao', 'dataDeLiberacao']),
  );
});

it('apresenta no resumo a forma e a data em linguagem legível', () => {
  const texto = montarResumo();
  expect(texto).toContain('forma da sessão de não definida para sessão presencial, local: Sala');
  expect(texto).toContain('liberação da declaração de sem data para 12/01/2027');
  expect(texto).toContain('10:30');
});
