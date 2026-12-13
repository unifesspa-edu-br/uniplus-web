import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import type { TipoFaseDto } from '@uniplus/shared-data/configuracao';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import {
  PROCESSO_ID,
  iniciarPagina,
  montarPagina,
  responderLeitura,
  tick,
} from './retificacao.testing';

let tela: ComponentFixture<RetificacaoDoProcessoPage>;
let http: HttpTestingController;
const elemento = () => tela.nativeElement as HTMLElement;
const publicacao = () => tela.debugElement.injector.get(PublicacaoDaRetificacao);
const fase = {
  chave: 'fase',
  tipoFaseCodigo: 'HABILITACAO',
  noMesmoMomentoDaAnterior: false,
  bancasRequeridas: [
    {
      chave: 'banca',
      tipoBancaCodigo: 'DOCUMENTAL',
      limiteDeCadastrosPorAvaliador: 4,
      regraDeDeliberacao: { faixaDeIntegrantes: { minimo: 2, maximo: 4 } },
    },
  ],
  regraRecurso: { prazoValor: 2 },
};

async function montar(): Promise<void> {
  montarPagina();
  http = TestBed.inject(HttpTestingController);
  tela = iniciarPagina();
  responderLeitura(http, PROCESSO_ID);
  await tick();
  prepararEdicao();
  document.body.appendChild(elemento());
  tela.detectChanges();
  botao('Editar bancas e recurso').click();
  tela.detectChanges();
}
function prepararEdicao(): void {
  const leitura = tela.debugElement.injector.get(LeituraDaVersaoVigente);
  vi.spyOn(leitura, 'andamentoConhecido').mockReturnValue(true);
  vi.spyOn(leitura, 'faseConcluida').mockReturnValue(false);
  const edicao = publicacao().edicao;
  const base = edicao.base();
  if (!base) throw new Error('Base ausente');
  edicao.abrir({ ...base, documento: { ...base.documento, cronograma: { fases: [fase] } } });
}
function botao(texto: string): HTMLButtonElement {
  const encontrado = [...elemento().querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === texto,
  );
  if (!encontrado) throw new Error(`Botão ausente: ${texto}`);
  return encontrado;
}
function campo(sufixo: string): HTMLInputElement {
  const encontrado = elemento().querySelector<HTMLInputElement>(`#retificacao-fase-fase-${sufixo}`);
  if (!encontrado) throw new Error(`Campo ausente: ${sufixo}`);
  return encontrado;
}
function digitar(controle: HTMLInputElement, valor: string): void {
  controle.value = valor;
  controle.dispatchEvent(new Event('input'));
  tela.detectChanges();
}
function tentar(): void {
  botao('Enviar retificação').click();
  tela.detectChanges();
}
function conferirBloqueio(controle: HTMLInputElement): void {
  const analisar = vi.spyOn(publicacao().analise, 'conferir');
  tentar();
  expect(analisar).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(controle);
  expect(elemento().textContent).toContain('Corrija os campos destacados antes de enviar.');
  expect(controle.getAttribute('aria-describedby')).toBeTruthy();
}
const ato = {
  tipoAtoCodigo: 'PORTARIA',
  orgao: 'Reitoria',
  serie: '1',
  ano: '2027',
  dataDoAto: { texto: '2027-01-15', incompleta: false },
  assinante: 'Reitoria',
};
const arquivo = {
  id: 'edital',
  nome: 'Edital',
  nomeArquivo: 'edital.pdf',
  progress: 100,
  fase: 'confirmado' as const,
  documentoAPublicarId: 'documento',
};
function preencherParaAnalise(): void {
  tela.debugElement.injector
    .get(CatalogoDeFases)
    .fases.set([{ codigo: 'HABILITACAO', coletaInscricao: false } as TipoFaseDto]);
  publicacao().ato.formulario.patchValue({
    motivo: 'Correção',
    ato,
    periodoInscricaoInicio: { texto: '2027-01-15T10:00', incompleta: false },
    periodoInscricaoFim: { texto: '2027-01-20T10:00', incompleta: false },
  });
  publicacao().arquivos.edital.arquivos.set([arquivo]);
  tela.detectChanges();
}
beforeEach(montar);
afterEach(() => {
  elemento().remove();
  http.match(() => true);
  http.verify();
});
it('registra a tentativa de incluir item sem texto', () => {
  const controle = campo('itens-banca-novo');
  campo('itens-banca-incluir').click();
  tela.detectChanges();
  expect(
    publicacao().edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas?.[0]
      .itensDeConferencia,
  ).toBeUndefined();
  conferirBloqueio(controle);
});
it('limpa a tentativa de incluir item ao preencher o texto', () => {
  const controle = campo('itens-banca-novo');
  campo('itens-banca-incluir').click();
  digitar(controle, 'Documento de identificação');
  expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(false);
});
it.each(['Inicio', 'Fim'])('registra entrada incompleta do período: %s', (parte) => {
  preencherParaAnalise();
  const controle = elemento().querySelector<HTMLInputElement>(
    `#retificacao-periodoInscricao${parte}`,
  );
  if (!controle) throw new Error('Campo do período ausente');
  Object.defineProperty(controle, 'validity', { value: { badInput: true }, configurable: true });
  controle.dispatchEvent(new Event('input'));
  tela.detectChanges();
  expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(true);
  conferirBloqueio(controle);
});
it.each(['inicio', 'fim'])('registra data incompleta de %s da fase', (parte) => {
  const controle = elemento().querySelector<HTMLInputElement>(`#retificacao-fase-0-${parte}`);
  if (!controle) throw new Error('Campo de data ausente');
  Object.defineProperty(controle, 'validity', { value: { badInput: true }, configurable: true });
  controle.dispatchEvent(new Event('input'));
  tela.detectChanges();
  expect(publicacao().edicao.documento()?.cronograma?.fases?.[0]).not.toHaveProperty(parte);
  conferirBloqueio(controle);
});
it('bloqueia a data incompleta da declaração sem alterar o documento', () => {
  const controle = campo('sessao-banca-liberacao');
  Object.defineProperty(controle, 'validity', { value: { badInput: true }, configurable: true });
  controle.dispatchEvent(new Event('input'));
  tela.detectChanges();
  expect(
    publicacao().edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas?.[0]
      .declaracaoDeParticipacao,
  ).toBeUndefined();
  conferirBloqueio(controle);
});
it('permite analisar após corrigir a data da declaração', () => {
  preencherParaAnalise();
  const controle = campo('sessao-banca-liberacao');
  Object.defineProperty(controle, 'validity', { value: { badInput: true }, configurable: true });
  controle.dispatchEvent(new Event('input'));
  const analisar = vi.spyOn(publicacao().analise, 'conferir');
  tentar();
  expect(analisar).not.toHaveBeenCalled();
  Object.defineProperty(controle, 'validity', { value: { badInput: false }, configurable: true });
  digitar(controle, '2027-01-20T10:00');
  tentar();
  expect(analisar).toHaveBeenCalledOnce();
});
