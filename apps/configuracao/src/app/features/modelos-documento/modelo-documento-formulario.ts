import type { ModeloDeDocumentoDto } from '@uniplus/shared-data/configuracao';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import {
  ateCaracteres,
  controlNameFromBackendField,
  aplicarRecusasDoProblema,
  temCausasDeRecusa,
  nullIfBlank,
  obrigatorioNaoEmBranco,
} from '../../shared/formulario';
import { focarPrimeiroCampoInvalido } from '../../shared/foco';
import type { ProblemDetails } from '@uniplus/shared-core/http';

export const LIMITE_NOME_MODELO = 200;
export const LIMITE_DESCRICAO_MODELO = 1000;
export const AJUDA_NOME_MODELO = `Até ${LIMITE_NOME_MODELO} caracteres.`;
export const AJUDA_DESCRICAO_MODELO = `Até ${LIMITE_DESCRICAO_MODELO.toLocaleString('pt-BR')} caracteres. Preenchimento opcional.`;
const ZONA_DE_ARQUIVO = '.uni-uploader__drop';

export interface DadosDoFormularioDoModelo {
  nome: FormControl<string>;
  descricao: FormControl<string>;
  tipoDeDocumentoId: FormControl<string>;
}

export function criarFormularioDoModelo(): FormGroup<DadosDoFormularioDoModelo> {
  return new FormGroup({
    nome: new FormControl('', {
      nonNullable: true,
      validators: [obrigatorioNaoEmBranco, ateCaracteres(LIMITE_NOME_MODELO)],
    }),
    descricao: new FormControl('', {
      nonNullable: true,
      validators: [ateCaracteres(LIMITE_DESCRICAO_MODELO)],
    }),
    tipoDeDocumentoId: controleDoTipo(),
  });
}

function controleDoTipo(): FormControl<string> {
  return new FormControl('', { nonNullable: true, validators: [Validators.required] });
}

export function camposDoModelo(modelo: ModeloDeDocumentoDto) {
  return {
    nome: modelo.nome,
    descricao: modelo.descricao ?? '',
    tipoDeDocumentoId: modelo.tipoDeDocumento.id,
  };
}

export function dadosDoModelo(form: FormGroup<DadosDoFormularioDoModelo>) {
  const dados = form.getRawValue();
  return { ...dados, nome: dados.nome.trim(), descricao: nullIfBlank(dados.descricao) };
}

const CAMPOS = new Set<keyof DadosDoFormularioDoModelo>(['nome', 'descricao', 'tipoDeDocumentoId']);

function controleDoCampoDoServidor(campo: string): keyof DadosDoFormularioDoModelo | null {
  return controlNameFromBackendField<keyof DadosDoFormularioDoModelo>(campo, CAMPOS);
}

export function falhaDoModelo(
  problema: ProblemDetails,
  form: FormGroup<DadosDoFormularioDoModelo>,
): string | null {
  return temCausasDeRecusa(problema)
    ? aplicarRecusasDoProblema(problema, form, controleDoCampoDoServidor)
    : null;
}

export function erroVisivelDoModelo(
  problema: ProblemDetails | null,
  titulo: string | null,
  falhaDoFormulario: string | null,
): string | null {
  return problema && temCausasDeRecusa(problema) ? falhaDoFormulario : titulo;
}

export function tratarFalhaDoFormulario(
  problema: ProblemDetails | null,
  form: FormGroup<DadosDoFormularioDoModelo>,
  foco: { raiz: HTMLElement; incluirArquivo?: boolean },
): string | null {
  const mensagem = problema ? falhaDoModelo(problema, form) : null;
  if (form.invalid) focarErroDoModelo(foco.raiz, foco.incluirArquivo);
  return mensagem;
}

function focarZona(raiz: HTMLElement): void {
  raiz.querySelector<HTMLElement>(ZONA_DE_ARQUIVO)?.focus();
}

export function focarZonaDeArquivo(raiz: HTMLElement): void {
  setTimeout(() => focarZona(raiz));
}

export function focarErroDoModelo(raiz: HTMLElement, incluirArquivo = false): void {
  setTimeout(() => {
    if (!focarPrimeiroCampoInvalido(raiz) && incluirArquivo) focarZona(raiz);
  });
}
