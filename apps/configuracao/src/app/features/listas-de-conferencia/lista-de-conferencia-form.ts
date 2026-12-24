import { Injectable } from '@angular/core';
import { AbstractControl, FormArray, FormControl, FormGroup } from '@angular/forms';
import type {
  CriarListaDeConferenciaCommand,
  EdicaoDaListaDeConferenciaInput,
  ItemDaListaDeConferenciaInput,
  ListaDeConferenciaView,
} from '@uniplus/shared-data/configuracao';
import { formatoDaChaveValido, novaChave } from '@uniplus/shared-utils';
import { validadoresDoCodigo } from '../../shared/codigo-de-cadastro';
import {
  ateCaracteres,
  controleDeTexto,
  nullIfBlank,
  obrigatorioNaoEmBranco,
  validarParaEnvio,
} from '../../shared/formulario';
import { trocarDeLugar, type TrocaDeLugar } from '../../shared/ordem/trocar-de-lugar';

export const LIMITE_DO_CODIGO = 60;
export const LIMITE_DO_NOME = 200;
export const LIMITE_DA_DESCRICAO = 1000;
export const LIMITE_DO_TEXTO = 500;

const CAMPO_DA_RECUSA =
  /^(?:itens\[(\d+)\]\.)?(codigo|nome|descricao|chave|texto|condicoes)(?:\[|$)/i;

export type CondicoesDoItem = ItemDaListaDeConferenciaInput['condicoes'];

export type FormDoItem = FormGroup<{
  /** Identifica o item na tela: a chave se repete e muda enquanto é digitada. */
  local: FormControl<number>;
  chave: FormControl<string>;
  texto: FormControl<string>;
  /** As condições gravadas, devolvidas como vieram. */
  condicoes: FormControl<CondicoesDoItem>;
}>;

function formatoDaChave({ value }: AbstractControl<string>) {
  return value !== '' && !formatoDaChaveValido(value) ? { pattern: true } : null;
}

function itemDoPedido(grupo: FormDoItem): ItemDaListaDeConferenciaInput {
  const { chave, texto, condicoes } = grupo.getRawValue();
  return { chave, texto: texto.trim(), ...(condicoes?.length ? { condicoes } : {}) };
}

/** O formulário de uma lista: a identificação e os itens, na ordem em que são gravados. */
@Injectable()
export class FormularioDaLista {
  private ultimoLocal = 0;
  readonly itens = new FormArray<FormDoItem>([]);
  readonly form = new FormGroup({
    codigo: controleDeTexto(obrigatorioNaoEmBranco, ...validadoresDoCodigo(LIMITE_DO_CODIGO)),
    nome: controleDeTexto(obrigatorioNaoEmBranco, ateCaracteres(LIMITE_DO_NOME)),
    descricao: controleDeTexto(ateCaracteres(LIMITE_DA_DESCRICAO)),
    itens: this.itens,
  });

  preencher(lista: ListaDeConferenciaView): void {
    this.itens.clear();
    for (const { chave, texto, condicoes } of lista.itens) {
      this.itens.push(this.grupoDoItem(chave, texto, condicoes));
    }
    const { codigo, nome, descricao } = lista;
    this.form.patchValue({ codigo, nome, descricao: descricao ?? '' });
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }

  /** Acrescenta um item em branco e devolve o identificador dele na tela. */
  incluir(): number {
    const grupo = this.grupoDoItem('', '');
    this.itens.push(grupo);
    return grupo.controls.local.value;
  }

  retirar(indice: number): void {
    this.itens.removeAt(indice);
  }

  mover(indice: number, sentido: -1 | 1): TrocaDeLugar | null {
    const grupo = this.itens.at(indice);
    const ordem = this.itens.controls.map((item) => String(item.controls.local.value));
    const troca = trocarDeLugar(ordem, String(grupo.controls.local.value), sentido);
    if (troca === null) return null;
    this.itens.removeAt(indice);
    this.itens.insert(indice + sentido, grupo);
    return troca;
  }

  /**
   * Confere o que falta e o que está fora do formato. A repetição de código e de chave fica com a
   * API, que a recusa junto das demais, com o código e a página de cada uma.
   */
  conferir(): boolean {
    return validarParaEnvio(this.form);
  }

  comandoDeCriacao(): CriarListaDeConferenciaCommand {
    return { codigo: this.form.controls.codigo.value, ...this.edicao() };
  }

  edicao(): EdicaoDaListaDeConferenciaInput {
    const { nome, descricao } = this.form.getRawValue();
    return {
      nome: nome.trim(),
      descricao: nullIfBlank(descricao),
      itens: this.itens.controls.map(itemDoPedido),
    };
  }

  /** Os controles que recebem recusa da API, pelo nome que {@link campoDaRecusa} devolve. */
  controlesComRecusa(): Record<string, AbstractControl> {
    const { codigo, nome, descricao } = this.form.controls;
    const dosItens = this.itens.controls.flatMap(({ controls }, i) => [
      [`itens.${i}.chave`, controls.chave],
      [`itens.${i}.texto`, controls.texto],
      [`itens.${i}.condicoes`, controls.condicoes],
    ]);
    return { codigo, nome, descricao, ...Object.fromEntries(dosItens) };
  }

  campoDaRecusa(campo: string): string | null {
    const partes = CAMPO_DA_RECUSA.exec(campo);
    if (partes === null) return null;
    const [, indice, nome] = partes;
    const caminho = indice === undefined ? '' : `itens.${indice}.`;
    const controle = `${caminho}${nome.toLowerCase()}`;
    return controle in this.controlesComRecusa() ? controle : null;
  }

  private grupoDoItem(chave: string, texto: string, condicoes?: CondicoesDoItem): FormDoItem {
    const grupo: FormDoItem = new FormGroup({
      local: new FormControl((this.ultimoLocal += 1), { nonNullable: true }),
      chave: controleDeTexto(obrigatorioNaoEmBranco, formatoDaChave),
      texto: controleDeTexto(obrigatorioNaoEmBranco, ateCaracteres(LIMITE_DO_TEXTO)),
      condicoes: new FormControl<CondicoesDoItem>(condicoes, { nonNullable: true }),
    });
    grupo.patchValue({ chave, texto });
    this.sugerirChave(grupo);
    return grupo;
  }

  /** A chave é sugerida a partir do texto enquanto a pessoa não escreve outra. */
  private sugerirChave(grupo: FormDoItem): void {
    const { chave, texto } = grupo.controls;
    let sugestao = '';
    texto.valueChanges.subscribe((valor) => {
      if (chave.value !== '' && chave.value !== sugestao) return;
      const tomadas = new Set(this.outrasChaves(chave));
      sugestao = valor.trim() === '' ? '' : novaChave({ tipo: 'item', nome: valor, tomadas });
      chave.setValue(sugestao);
    });
  }

  private outrasChaves(chave: AbstractControl): string[] {
    return this.itens.controls
      .filter((item) => item.controls.chave !== chave)
      .map((item) => item.controls.chave.value);
  }
}
