import { AbstractControl, FormArray, FormGroup } from '@angular/forms';
import {
  type CausaDeCampo,
  type ProblemDetails,
  type ProblemValidationError,
  distribuirCausas,
  paginaDoErro,
  separarCausas,
  textoDasCausas,
} from '@uniplus/shared-core/http';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

/** As recusas da API presas ao controle; vazia quando o controle não tem recusa do servidor. */
export function recusasDoControle(controle: AbstractControl): readonly RecusaDoCampo[] {
  const backend = controle.errors?.['backend'] as { recusas: readonly RecusaDoCampo[] } | undefined;
  return backend?.recusas ?? [];
}

/**
 * Acrescenta ao controle a recusa que a API devolveu para o campo, junto das que já estavam ali.
 * O erro `backend` guarda a lista; `mensagemDeErroDoControle` apresenta o texto e o controle é
 * tocado para a mensagem aparecer. A recusa igual a uma já presa (mesmo código e mensagem) não
 * se repete.
 */
export function marcarRecusaDoServidor(
  controle: AbstractControl,
  codigo: string,
  mensagem: string,
  pagina: string | null = null,
): void {
  const presentes = recusasDoControle(controle);
  const repetida = presentes.some((r) => r.codigo === codigo && r.mensagem === mensagem);
  const recusas = repetida ? presentes : [...presentes, { codigo, mensagem, pagina }];
  controle.setErrors({ backend: { recusas } });
  controle.markAsTouched();
}

/**
 * A recusa do servidor vale para o envio que a causou: a causa pode ter sido corrigida em outro
 * campo, então ao reenviar só a validação local barra e quem confere de novo é a API. Sem
 * `emitEvent`, o descarte não passa por `valueChanges` como se fosse uma edição.
 */
export function descartarRecusasDoServidor(controle: AbstractControl): void {
  if (controle instanceof FormGroup || controle instanceof FormArray) {
    Object.values(controle.controls).forEach(descartarRecusasDoServidor);
  } else if (controle.hasError('backend')) {
    controle.updateValueAndValidity({ emitEvent: false });
  }
}

/** Descarta as recusas anteriores e mostra os erros locais antes do envio. */
export function validarParaEnvio(formulario: AbstractControl): boolean {
  descartarRecusasDoServidor(formulario);
  if (!formulario.invalid) return true;
  formulario.markAllAsTouched();
  return false;
}

/** Marca no campo correspondente um conflito de unicidade. */
export function marcarConflitoNoCampo<TNome extends string>(
  problema: Pick<ProblemDetails, 'code'>,
  mensagem: string,
  formulario: { readonly controls: Record<TNome, AbstractControl> },
  campoPorConflito: ReadonlyMap<string, TNome>,
): boolean {
  const campo = campoPorConflito.get(problema.code);
  if (campo === undefined) return false;
  marcarRecusaDoServidor(formulario.controls[campo], problema.code, mensagem);
  return true;
}

/**
 * Tira do controle só as recusas do servidor de um dos códigos dados e mantém as demais, que
 * seguem valendo para o campo. Sem `emitEvent`, como o descarte do envio.
 */
export function descartarRecusasDoServidorPorCodigo(
  controle: AbstractControl,
  codigos: ReadonlySet<string>,
): void {
  const restantes = recusasDoControle(controle).filter((recusa) => !codigos.has(recusa.codigo));
  if (restantes.length === recusasDoControle(controle).length) return;
  controle.updateValueAndValidity({ emitEvent: false });
  if (restantes.length > 0) {
    controle.setErrors(
      { ...controle.errors, backend: { recusas: restantes } },
      { emitEvent: false },
    );
  }
}

/** As mensagens das causas gerais do problema em um só texto; `null` quando não há causa geral. */
export function textoDaCausaGeral(problema: ProblemDetails): string | null {
  return textoDasCausas(separarCausas(problema.errors).gerais);
}

/**
 * O texto das causas que a tela não marcou em campo. Na falha do servidor (5xx) fica o texto que a
 * tela sempre mostrou nesse caso: as causas sem campo, na ordem e sem tirar repetição.
 */
export function textoDasDemaisCausas(
  problema: ProblemDetails,
  demais: ReadonlyArray<Pick<ProblemValidationError, 'message'>>,
): string | null {
  if (problema.status < 500) return textoDasCausas(demais);
  const gerais = separarCausas(problema.errors).gerais;
  return gerais.length === 0 ? null : gerais.map((causa) => causa.message).join(' ');
}

/**
 * A resposta traz causas que a tela pode mostrar: recusa abaixo de 500 com `errors` não vazio. As
 * causas de uma falha do servidor (5xx) não marcam campo nem ocupam o resumo; fica o texto genérico.
 */
export function temCausasDeRecusa(problema: Pick<ProblemDetails, 'status' | 'errors'>): boolean {
  return problema.status < 500 && (problema.errors?.length ?? 0) > 0;
}

/**
 * Marca no formulário todas as recusas de cada campo que a tela conhece, com a página que explica
 * o código, e devolve o texto da área geral: as causas sem campo e as de campo sem controle, com o
 * texto da API. Devolve `null` quando todas as causas foram aos campos.
 */
export function aplicarRecusasDoProblema<TNome extends string>(
  problema: ProblemDetails,
  formulario: { readonly controls: Record<TNome, AbstractControl> },
  controleDoCampo: (campoDoServidor: string) => TNome | null,
): string | null {
  if (!temCausasDeRecusa(problema)) return null;
  const { porCampo, gerais } = distribuirCausas(problema.errors, controleDoCampo);
  porCampo.forEach((causas, nome) =>
    marcarCausasNoControle(formulario.controls[nome], causas, problema),
  );
  return textoDasCausas(gerais);
}

/** Marca no controle todas as causas do campo dele, cada uma com a página que explica o código. */
export function marcarCausasNoControle(
  controle: AbstractControl,
  causas: readonly CausaDeCampo[],
  problema: ProblemDetails,
): void {
  for (const { code, message } of causas) {
    marcarRecusaDoServidor(controle, code, message, paginaDoErro(problema, code));
  }
}
