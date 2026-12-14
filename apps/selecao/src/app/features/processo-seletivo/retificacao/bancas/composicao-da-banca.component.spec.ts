import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import type { DocumentoDaConfiguracaoBanca } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ComposicaoDaBancaComponent } from './composicao-da-banca.component';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';

function montar() {
  TestBed.configureTestingModule({
    imports: [ComposicaoDaBancaComponent],
    providers: [
      RetificacaoEmEdicao,
      {
        provide: ModalidadesApi,
        useValue: {
          listar: () =>
            of({
              ok: true,
              data: [
                { codigo: 'A', nome: 'Primeira' },
                { codigo: 'B', nome: 'Segunda' },
              ],
              status: 200,
              headers: new HttpHeaders(),
            }),
        },
      },
    ],
  });
  const tela = TestBed.createComponent(ComposicaoDaBancaComponent);
  let banca: DocumentoDaConfiguracaoBanca = {
    chave: 'banca',
    tipoBancaCodigo: 'TIPO',
    regraDeDeliberacao: { integrantes: 3, minimoDeIntegrantesExigido: 2 },
    limiteDeCadastrosPorAvaliador: 4,
  };
  tela.componentRef.setInput('idBase', 'banca');
  tela.componentRef.setInput('banca', banca);
  tela.componentInstance.alterada.subscribe((editar) => {
    banca = editar(banca);
    tela.componentRef.setInput('banca', banca);
  });
  tela.detectChanges();
  return {
    tela,
    atual: () => banca,
    entradas: TestBed.inject(RetificacaoEmEdicao).entradasInvalidas,
  };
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

describe('composição da banca', () => {
  it.each(['minimo', 'maximo'])('limpa %s quando recebe número exato externamente', (campo) => {
    const { tela, atual, entradas } = montar();
    mudar(tela, '#banca-escolha-faixa', '', 'change');
    mudar(tela, `#banca-${campo}`, '2.5');
    expect(entradas.primeira()?.id).toBe(`banca-${campo}`);
    tela.componentRef.setInput('banca', { ...atual(), regraDeDeliberacao: { integrantes: 3 } });
    tela.detectChanges();
    expect(entradas.temAlguma()).toBe(false);
    mudar(tela, '#banca-escolha-faixa', '', 'change');
    expect(
      (tela.nativeElement as HTMLElement)
        .querySelector(`#banca-${campo}`)
        ?.getAttribute('aria-invalid'),
    ).toBeNull();
  });
  it('limpa o erro quando a banca recebe uma faixa externamente', () => {
    const { tela, atual, entradas } = montar();
    mudar(tela, '#banca-exato', '');
    tela.componentRef.setInput('banca', {
      ...atual(),
      regraDeDeliberacao: { faixaDeIntegrantes: { minimo: 2, maximo: 4 } },
    });
    tela.detectChanges();
    expect(entradas.temAlguma()).toBe(false);
  });
  it.each(['', '1,5', '-1'])('rejeita número exato inválido %s e aceita correção', (valor) => {
    const { tela, atual, entradas } = montar();
    mudar(tela, '#banca-exato', valor);
    const campo = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '#banca-exato',
    );
    expect(campo?.getAttribute('aria-invalid')).toBe('true');
    expect(campo?.getAttribute('aria-describedby')).toContain('banca-erro-exato');
    expect(tela.nativeElement.textContent).toContain('Informe um número inteiro válido.');
    expect(entradas.primeira()?.id).toBe('banca-exato');
    expect(atual().regraDeDeliberacao?.integrantes).toBe(3);
    mudar(tela, '#banca-exato', '4');
    expect(entradas.temAlguma()).toBe(false);
    expect(campo?.getAttribute('aria-invalid')).toBeNull();
    expect(tela.nativeElement.textContent).not.toContain('Informe um número inteiro válido.');
    expect(atual().regraDeDeliberacao?.integrantes).toBe(4);
  });
  it('alterna faixas sem perder campos e mostra o mínimo somente para leitura', () => {
    const { tela, atual } = montar();
    expect(tela.nativeElement.textContent).toContain(
      'Mínimo de integrantes exigido pelo sistema: 2',
    );
    mudar(tela, '#banca-escolha-faixa', '', 'change');
    expect(atual().regraDeDeliberacao).toEqual({
      faixaDeIntegrantes: { minimo: 3, maximo: 3 },
      minimoDeIntegrantesExigido: 2,
    });
    mudar(tela, '#banca-maximo', '5');
    mudar(tela, '#banca-escolha-exato', '', 'change');
    expect(atual().regraDeDeliberacao).toEqual({ integrantes: 3, minimoDeIntegrantesExigido: 2 });
    expect(atual().limiteDeCadastrosPorAvaliador).toBe(4);
  });
  it('rejeita limite inválido e aceita retirada, vice e atribuição', () => {
    const { tela, atual } = montar();
    mudar(tela, '#banca-limite', '0');
    expect(atual().limiteDeCadastrosPorAvaliador).toBe(4);
    expect(tela.nativeElement.textContent).toContain('Informe um número inteiro maior que zero');
    mudar(tela, '#banca-limite', '');
    expect(atual().limiteDeCadastrosPorAvaliador).toBeUndefined();
    const vice = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#banca-vice');
    vice?.click();
    tela.detectChanges();
    expect(atual().regraDeDeliberacao?.temVicePresidente).toBe(true);
    vice?.click();
    tela.detectChanges();
    expect(atual().regraDeDeliberacao?.temVicePresidente).toBe(false);
    mudar(tela, '#banca-atribuicao', 'MANUAL', 'change');
    expect(atual().formaDeAtribuicaoAosAvaliadores).toBe('MANUAL');
    mudar(tela, '#banca-atribuicao', '', 'change');
    expect(atual().formaDeAtribuicaoAosAvaliadores).toBeUndefined();
  });
  it('impede alterações em consulta mesmo com evento programático', () => {
    const { tela, atual } = montar();
    tela.componentRef.setInput('desabilitada', true);
    tela.detectChanges();
    mudar(tela, '#banca-limite', '6');
    expect(atual().limiteDeCadastrosPorAvaliador).toBe(4);
    expect(
      (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#banca-limite')
        ?.disabled,
    ).toBe(true);
  });
  it('mantém a ordem das modalidades escolhidas e retira o campo quando vazio', () => {
    const { tela, atual } = montar();
    const elemento = tela.nativeElement as HTMLElement;
    elemento.querySelector<HTMLInputElement>('#banca-modalidade-B')?.click();
    tela.detectChanges();
    elemento.querySelector<HTMLInputElement>('#banca-modalidade-A')?.click();
    tela.detectChanges();
    expect(atual().modalidadesDaConvocacao).toEqual(['B', 'A']);
    elemento.querySelector<HTMLInputElement>('#banca-modalidade-escolhida-B')?.click();
    tela.detectChanges();
    elemento.querySelector<HTMLInputElement>('#banca-modalidade-escolhida-A')?.click();
    tela.detectChanges();
    expect(atual().modalidadesDaConvocacao).toBeUndefined();
  });
  it('exibe recusas da API ao lado dos campos na ordem recebida', () => {
    const { tela } = montar();
    const comum = {
      campo: '/cronograma/fases/0/bancasRequeridas/0/regraDeDeliberacao/faixaDeIntegrantes',
      pagina: null,
      resposta: 0,
      origem: 'publicacao',
      aConferir: false,
    } as const;
    tela.componentRef.setInput('recusas', [
      {
        ...comum,
        codigo: 'banca.faixa_de_integrantes_invalida',
        mensagem: 'Primeira recusa',
        ordem: 0,
      },
      {
        ...comum,
        codigo: 'banca.faixa_exige_ato_individual_sem_votacao',
        mensagem: 'Segunda recusa',
        ordem: 1,
      },
    ]);
    tela.detectChanges();
    const texto =
      (tela.nativeElement as HTMLElement).querySelector('[data-recusa-composicao="composicao"]')
        ?.textContent ?? '';
    expect(texto.indexOf('Primeira recusa')).toBeGreaterThanOrEqual(0);
    expect(texto.indexOf('Segunda recusa')).toBeGreaterThan(texto.indexOf('Primeira recusa'));
  });
});
