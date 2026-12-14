import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { RetificacaoEmEdicao } from '../../../retificacao/retificacao-em-edicao';
import { RegraDeDeliberacaoComponent } from './regra-de-deliberacao.component';
import {
  COLEGIADA,
  ENCERRAMENTOS,
  comRegra,
  proverVocabulariosDaDeliberacao,
} from './regra-de-deliberacao.testing';
import { fornecerVocabulariosDaRegra } from './vocabularios-da-regra.testing';

function montar(retificacao = true) {
  TestBed.configureTestingModule({
    imports: [RegraDeDeliberacaoComponent],
    providers: [
      fornecerVocabulariosDaRegra(),
      proverVocabulariosDaDeliberacao(),
      ...(retificacao ? [RetificacaoEmEdicao] : []),
    ],
  });
  const tela = TestBed.createComponent(RegraDeDeliberacaoComponent);
  tela.componentRef.setInput('idBase', 'banca');
  tela.componentRef.setInput('regra', COLEGIADA);
  tela.componentInstance.regraChange.subscribe((regra) =>
    tela.componentRef.setInput('regra', regra),
  );
  tela.detectChanges();
  return {
    tela,
    entradas: retificacao ? TestBed.inject(RetificacaoEmEdicao).entradasInvalidas : undefined,
  };
}

function digitar(tela: ReturnType<typeof montar>['tela'], campo: string, valor: string) {
  const input = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
    `#banca-${campo}`,
  );
  if (!input) throw new Error(`Campo ausente: ${campo}`);
  input.value = valor;
  input.dispatchEvent(new Event('input'));
  tela.detectChanges();
}

describe('entradas que deixam de ser editáveis', () => {
  it('limpa o quórum ao fixá-lo e não recupera o erro ao voltar', () => {
    const { tela, entradas } = montar();
    digitar(tela, 'quorum', '2.5');
    expect(entradas?.primeira()?.id).toBe('banca-quorum');
    const seletor = (tela.nativeElement as HTMLElement).querySelector<HTMLSelectElement>(
      '#banca-encerramento',
    );
    if (!seletor) throw new Error('Encerramento ausente');
    seletor.value = ENCERRAMENTOS.todosOsTitulares.codigo;
    seletor.dispatchEvent(new Event('change'));
    tela.detectChanges();
    expect(entradas?.temAlguma()).toBe(false);
    expect((tela.nativeElement as HTMLElement).querySelector('#banca-quorum-erro')).toBeNull();
    expect(
      (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#banca-quorum')
        ?.readOnly,
    ).toBe(true);
    tela.componentRef.setInput('regra', COLEGIADA);
    tela.detectChanges();
    expect(entradas?.temAlguma()).toBe(false);
    expect((tela.nativeElement as HTMLElement).querySelector('#banca-quorum-erro')).toBeNull();
  });
  it('limpa suplentes ao ocultar a regra e não recupera o erro', () => {
    const { tela, entradas } = montar();
    digitar(tela, 'suplentes', '2.5');
    expect(entradas?.temAlguma()).toBe(true);
    tela.componentRef.setInput('regra', null);
    tela.detectChanges();
    expect(entradas?.temAlguma()).toBe(false);
    tela.componentRef.setInput('regra', COLEGIADA);
    tela.detectChanges();
    expect((tela.nativeElement as HTMLElement).querySelector('#banca-suplentes-erro')).toBeNull();
  });
  it('mantém o comportamento da criação sem retificação', () => {
    const { tela } = montar(false);
    digitar(tela, 'quorum', '2.5');
    expect((tela.nativeElement as HTMLElement).querySelector('#banca-quorum-erro')).toBeNull();
  });
  it('limpa o quórum quando a regra muda externamente', () => {
    const { tela, entradas } = montar();
    digitar(tela, 'quorum', '2.5');
    tela.componentRef.setInput(
      'regra',
      comRegra({ encerramento: ENCERRAMENTOS.todosOsTitulares.codigo, quorum: '5' }),
    );
    tela.detectChanges();
    expect(entradas?.temAlguma()).toBe(false);
  });
});
