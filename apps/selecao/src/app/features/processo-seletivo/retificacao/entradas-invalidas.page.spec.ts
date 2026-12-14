import { CriterioDaDeliberacao, ModoDaDeliberacao } from '@uniplus/shared-data/selecao';
import { By } from '@angular/platform-browser';
import { FormControl } from '@angular/forms';
import { SessaoEDeclaracaoComponent } from './bancas/sessao-e-declaracao.component';
import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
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
function integrantes(): number | undefined {
  return publicacao().edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas?.[0]
    .regraDeDeliberacao?.integrantes;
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
describe('entradas inválidas na página', () => {
  it.each(['0', '-2', 'abc'])('bloqueia limite %s sem alterar o documento', (valor) => {
    const controle = campo('composicao-banca-limite');
    digitar(controle, valor);
    expect(
      publicacao().edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas?.[0]
        .limiteDeCadastrosPorAvaliador,
    ).toBe(4);
    conferirBloqueio(controle);
  });
  it('bloqueia faixa não numérica sem alterar o documento', () => {
    const controle = campo('composicao-banca-minimo');
    digitar(controle, 'abc');
    expect(
      publicacao().edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas?.[0]
        .regraDeDeliberacao?.faixaDeIntegrantes?.minimo,
    ).toBe(2);
    conferirBloqueio(controle);
  });
  it.each(['', '1,5', '-1'])('bloqueia número exato inválido %s e permite corrigir', (valor) => {
    campo('composicao-banca-escolha-exato').click();
    tela.detectChanges();
    const controle = campo('regra-banca-integrantes');
    digitar(controle, valor);
    expect(integrantes()).toBe(2);
    expect(elemento().textContent).toContain('Informe um número inteiro válido.');
    expect(controle.getAttribute('aria-invalid')).toBe('true');
    expect(publicacao().edicao.entradasInvalidas.primeira()?.id).toBe(controle.id);
    conferirBloqueio(controle);
    digitar(controle, '3');
    expect(elemento().textContent).not.toContain('Informe um número inteiro válido.');
    expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(false);
    expect(integrantes()).toBe(3);
  });
  it('bloqueia prazo não numérico sem alterar o documento', () => {
    const controle = campo('recurso-prazo-interposicao-valor');
    digitar(controle, 'abc');
    expect(publicacao().edicao.documento()?.cronograma?.fases?.[0].regraRecurso?.prazoValor).toBe(
      2,
    );
    conferirBloqueio(controle);
  });
  it('mantém o prazo inválido ao sair do campo', () => {
    const controle = campo('recurso-prazo-interposicao-valor');
    digitar(controle, 'abc');
    controle.dispatchEvent(new Event('blur'));
    tela.detectChanges();
    expect(controle.value).toBe('abc');
    conferirBloqueio(controle);
  });
  it('permite analisar uma vez após corrigir', () => {
    preencherParaAnalise();
    const controle = campo('composicao-banca-limite');
    digitar(controle, '0');
    const analisar = vi.spyOn(publicacao().analise, 'conferir');
    tentar();
    expect(analisar).not.toHaveBeenCalled();
    digitar(controle, '5');
    tentar();
    expect(analisar).toHaveBeenCalledOnce();
  });
  it('permite analisar após o quórum inválido tornar-se fixo', () => {
    preencherParaAnalise();
    const edicao = publicacao().edicao;
    edicao.aplicar((documento) => ({
      ...documento,
      cronograma: {
        fases: [
          {
            ...fase,
            bancasRequeridas: [
              {
                ...fase.bancasRequeridas[0],
                regraDeDeliberacao: {
                  modo: ModoDaDeliberacao.COLEGIADA_COM_VOTACAO,
                  integrantes: 3,
                  suplentes: 0,
                  quorum: 2,
                  criterio: CriterioDaDeliberacao.MAIORIA_SIMPLES,
                },
              },
            ],
          },
        ],
      },
    }));
    tela.detectChanges();
    digitar(campo('regra-banca-quorum'), '2.5');
    const analisar = vi.spyOn(publicacao().analise, 'conferir');
    tentar();
    expect(analisar).not.toHaveBeenCalled();
    const encerramento = elemento().querySelector<HTMLSelectElement>(
      '#retificacao-fase-fase-regra-banca-encerramento',
    );
    if (!encerramento) throw new Error('Encerramento ausente');
    encerramento.add(new Option('Todos os titulares', 'TODOS_OS_TITULARES'));
    encerramento.value = 'TODOS_OS_TITULARES';
    encerramento.dispatchEvent(new Event('change'));
    tela.detectChanges();
    expect(edicao.entradasInvalidas.temAlguma()).toBe(false);
    expect(elemento().querySelector('#retificacao-fase-fase-regra-banca-quorum-erro')).toBeNull();
    tentar();
    expect(analisar).toHaveBeenCalledOnce();
  });
  it('limpa a entrada ao retirar a banca', () => {
    digitar(campo('composicao-banca-limite'), '0');
    elemento().querySelector<HTMLButtonElement>('button[aria-label^="Retirar a "]')?.click();
    tela.detectChanges();
    expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(false);
  });
  it('limpa a faixa ao escolher número exato', () => {
    digitar(campo('composicao-banca-minimo'), 'abc');
    campo('composicao-banca-escolha-exato').click();
    tela.detectChanges();
    expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(false);
  });
  it('limpa o exato inválido ao escolher faixa ou retirar a banca', () => {
    campo('composicao-banca-escolha-exato').click();
    tela.detectChanges();
    digitar(campo('regra-banca-integrantes'), '');
    campo('composicao-banca-escolha-faixa').click();
    tela.detectChanges();
    expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(false);
    campo('composicao-banca-escolha-exato').click();
    tela.detectChanges();
    digitar(campo('regra-banca-integrantes'), '');
    elemento().querySelector<HTMLButtonElement>('button[aria-label^="Retirar a "]')?.click();
    tela.detectChanges();
    expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(false);
  });
});

function adotarBase(retirarBanca = false): void {
  const edicao = publicacao().edicao;
  const base = edicao.base();
  if (!base) throw new Error('Base ausente');
  const documento = retirarBanca
    ? { ...base.documento, cronograma: { fases: [{ ...fase, bancasRequeridas: [] }] } }
    : structuredClone(base.documento);
  edicao.trocarBase({ ...base, versao: base.versao + 1, documento });
  tela.detectChanges();
}

describe('entradas inválidas ao adotar a versão atual', () => {
  it('limpa a composição de banca retirada e permite analisar', () => {
    preencherParaAnalise();
    digitar(campo('composicao-banca-limite'), '0');
    const analisar = vi.spyOn(publicacao().analise, 'conferir');
    tentar();
    expect(analisar).not.toHaveBeenCalled();
    adotarBase(true);
    expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(false);
    tentar();
    expect(analisar).toHaveBeenCalledOnce();
  });
  it('limpa o prazo de recurso recriado', () => {
    digitar(campo('recurso-prazo-interposicao-valor'), 'abc');
    expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(true);
    adotarBase();
    expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(false);
  });
  it('limpa a data inválida da sessão recriada', () => {
    const sessao = tela.debugElement.query(By.directive(SessaoEDeclaracaoComponent));
    const componente = sessao.componentInstance as { data: FormControl };
    componente.data.setValue({ texto: '2027-01', incompleta: true });
    expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(true);
    adotarBase();
    expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(false);
  });
  it('limpa o item de conferência recriado', () => {
    botao('Incluir item').click();
    tela.detectChanges();
    expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(true);
    adotarBase();
    expect(publicacao().edicao.entradasInvalidas.temAlguma()).toBe(false);
  });
  it('preserva a entrada inválida do identificador que continua na tela', () => {
    const identificador = elemento().querySelector<HTMLInputElement>('#retificacao-identificador');
    if (!identificador) throw new Error('Identificador ausente');
    digitar(identificador, 'Nome com espaço');
    digitar(campo('composicao-banca-limite'), '0');
    expect(publicacao().edicao.entradasInvalidas.primeira()?.id).toBe(identificador.id);
    adotarBase();
    expect(publicacao().edicao.entradasInvalidas.primeira()?.id).toBe(identificador.id);
  });
});
