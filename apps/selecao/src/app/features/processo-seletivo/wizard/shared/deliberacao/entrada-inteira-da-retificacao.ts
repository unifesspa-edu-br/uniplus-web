import { inject, signal, type WritableSignal } from '@angular/core';
import { RetificacaoEmEdicao } from '../../../retificacao/retificacao-em-edicao';
import { entradasInvalidasDoComponente } from '../../../retificacao/entradas-invalidas-do-componente';
import { lerInteiro } from '../ler-inteiro';

export function entradaInteiraDaRetificacao() {
  const edicao = inject(RetificacaoEmEdicao, { optional: true });
  const entradas = entradasInvalidasDoComponente(edicao?.entradasInvalidas);
  const erro = signal('');
  return {
    erro,
    validar(id: string, valor: string): boolean {
      if (!edicao) return true;
      const mensagem = mensagemDeInteiro(valor, erro);
      if (mensagem) entradas.marcar(id, mensagem);
      else entradas.limpar(id);
      return !mensagem;
    },
  };
}

function mensagemDeInteiro(valor: string, erro: WritableSignal<string>): string {
  const numero = lerInteiro(valor);
  const mensagem =
    valor !== '' && (Number.isNaN(numero) || numero > 2147483647)
      ? 'Informe um número inteiro válido.'
      : '';
  erro.set(mensagem);
  return mensagem;
}
