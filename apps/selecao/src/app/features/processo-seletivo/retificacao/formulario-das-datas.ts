import { FormControl, FormGroup, FormRecord } from '@angular/forms';
import { Subscription } from 'rxjs';
import { instanteEmUtc } from '../wizard/documento/instante-em-utc';
import { campoDoInstante } from '../wizard/shared/fuso-institucional';
import type { DataDigitada } from './data-digitada.directive';
import {
  ponteiroDaParte,
  type CampoDaData,
  type DatasDaParte,
  type IdentificacaoDaData,
} from './datas-da-retificacao';
import type { FaltaDoCampo } from './falta-do-campo';

type GrupoDasDatas = FormGroup<{
  inicio: FormControl<DataDigitada>;
  fim: FormControl<DataDigitada>;
}>;
const CAMPOS = ['inicio', 'fim'] as const;

export class FormularioDasDatas {
  readonly formulario = new FormRecord<GrupoDasDatas>({});
  private readonly inscricoes = new Map<string, Subscription>();

  constructor(
    private readonly aoAlterar: (parte: DatasDaParte, campo: CampoDaData, texto: string) => void,
  ) {}

  grupo(parte: DatasDaParte): GrupoDasDatas {
    return this.formulario.controls[chaveDaParte(parte)];
  }

  redefinir(partes: readonly DatasDaParte[]): void {
    for (const chave of Object.keys(this.formulario.controls)) this.retirar(chave);
    for (const parte of partes) this.acrescentar(parte);
    this.formulario.updateValueAndValidity();
  }

  acompanhar(partes: readonly DatasDaParte[]): void {
    const chaves = new Set(partes.map(chaveDaParte));
    for (const chave of Object.keys(this.formulario.controls))
      if (!chaves.has(chave)) this.retirar(chave);
    for (const parte of partes) this.acompanharParte(parte);
    this.formulario.updateValueAndValidity();
  }

  incompletas(partes: readonly DatasDaParte[]): IdentificacaoDaData[] {
    return partes.flatMap((parte) =>
      CAMPOS.filter((campo) => dataInvalida(this.grupo(parte).controls[campo].value)).map(
        (campo) => ({ parte, campo }),
      ),
    );
  }

  faltas(partes: readonly DatasDaParte[]): FaltaDoCampo[] {
    return this.incompletas(partes).map(({ parte, campo }) => ({
      campo: `${ponteiroDaParte(parte)}/${campo}`,
      mensagem: 'Complete a data e a hora.',
      mostraAntesDoEnvio: false,
    }));
  }

  private acompanharParte(parte: DatasDaParte): void {
    if (!this.formulario.controls[chaveDaParte(parte)]) return this.acrescentar(parte);
    const grupo = this.grupo(parte);
    for (const campo of CAMPOS) {
      const controle = grupo.controls[campo];
      if (
        !dataInvalida(controle.value) &&
        instanteDoTexto(controle.value.texto) !== instanteDaParte(parte[campo])
      )
        controle.setValue(valorDaParte(parte[campo]), { emitEvent: false });
    }
  }

  private acrescentar(parte: DatasDaParte): void {
    const grupo = new FormGroup({
      inicio: controleDaData(parte.inicio),
      fim: controleDaData(parte.fim),
    });
    const inscricao = new Subscription();
    for (const campo of CAMPOS)
      inscricao.add(
        grupo.controls[campo].valueChanges.subscribe((valor) => {
          if (!dataInvalida(valor)) this.aoAlterar(parte, campo, valor.texto);
        }),
      );
    this.inscricoes.set(chaveDaParte(parte), inscricao);
    this.formulario.addControl(chaveDaParte(parte), grupo, { emitEvent: false });
  }

  private retirar(chave: string): void {
    this.inscricoes.get(chave)?.unsubscribe();
    this.inscricoes.delete(chave);
    this.formulario.removeControl(chave, { emitEvent: false });
  }
}

function chaveDaParte(parte: DatasDaParte): string {
  return `${parte.parte}:${parte.chave}`;
}
function valorDaParte(valor: string | null | undefined): DataDigitada {
  return { texto: valor ? campoDoInstante(valor) : '', incompleta: false };
}
function controleDaData(valor: string | null | undefined): FormControl<DataDigitada> {
  return new FormControl(valorDaParte(valor), { nonNullable: true });
}
function instanteDoTexto(texto: string): number | null {
  const instante = texto ? instanteEmUtc(texto) : undefined;
  return instante ? Date.parse(instante) : null;
}
function instanteDaParte(valor: string | null | undefined): number | null {
  return valor ? Date.parse(valor) : null;
}
function dataInvalida(valor: DataDigitada): boolean {
  return valor.incompleta || (valor.texto !== '' && instanteEmUtc(valor.texto) === undefined);
}
