import { FormControl, FormGroup, Validators } from '@angular/forms';
import { AtualizarModalidadeCommand, ModalidadeDto } from '@uniplus/shared-data/configuracao';
import {
  controlNameFromBackendField,
  nullIfBlank,
  obrigatorioNaoEmBranco,
} from '../../shared/formulario';

export const NOME_TAMANHO_MAXIMO = 200;
export const DESCRICAO_TAMANHO_MAXIMO = 300;
export const BASE_LEGAL_TAMANHO_MAXIMO = 500;

export interface ModalidadeForm {
  nome: FormControl<string>;
  descricao: FormControl<string>;
  baseLegal: FormControl<string>;
}

export type ValoresDaModalidade = ReturnType<FormGroup<ModalidadeForm>['getRawValue']>;

export function criarFormularioDeModalidade(): FormGroup<ModalidadeForm> {
  return new FormGroup<ModalidadeForm>({
    nome: new FormControl('', {
      nonNullable: true,
      validators: [obrigatorioNaoEmBranco, Validators.maxLength(NOME_TAMANHO_MAXIMO)],
    }),
    descricao: campoOpcional(DESCRICAO_TAMANHO_MAXIMO),
    baseLegal: campoOpcional(BASE_LEGAL_TAMANHO_MAXIMO),
  });
}

function campoOpcional(limite: number): FormControl<string> {
  return new FormControl('', { nonNullable: true, validators: [Validators.maxLength(limite)] });
}

export function valoresDaModalidade(modalidade: ModalidadeDto): ValoresDaModalidade {
  return {
    nome: modalidade.nome,
    descricao: modalidade.descricao ?? '',
    baseLegal: modalidade.baseLegal ?? '',
  };
}

export function comandoDeAtualizacao(
  id: string,
  valores: ValoresDaModalidade,
): AtualizarModalidadeCommand {
  return {
    id,
    nome: valores.nome.trim(),
    descricao: nullIfBlank(valores.descricao),
    baseLegal: nullIfBlank(valores.baseLegal),
  };
}

export function controleDoCampoDoServidor(campo: string): keyof ModalidadeForm | null {
  return controlNameFromBackendField<keyof ModalidadeForm>(
    campo,
    new Set(['nome', 'descricao', 'baseLegal']),
  );
}
