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
import { identificadorDaData } from './campos-da-retificacao';
import type { EntradasInvalidasDaRetificacao } from './entradas-invalidas-da-retificacao';

type GrupoDasDatas = FormGroup<{
  inicio: FormControl<DataDigitada>;
  fim: FormControl<DataDigitada>;
}>;
const CAMPOS = ['inicio', 'fim'] as const;

export class FormularioDasDatas {
  readonly formulario = new FormRecord<GrupoDasDatas>({});
  private readonly inscricoes = new Map<string, Subscription>();
  private readonly partes = new Map<string, DatasDaParte>();

  constructor(
    private readonly aoAlterar: (parte: DatasDaParte, campo: CampoDaData, texto: string) => void,
    private readonly entradas: EntradasInvalidasDaRetificacao,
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
    const anterior = this.partes.get(chaveDaParte(parte));
    if (anterior && anterior.posicao !== parte.posicao) this.limparParte(anterior);
    this.partes.set(chaveDaParte(parte), parte);
    const grupo = this.grupo(parte);
    for (const campo of CAMPOS) this.acompanharCampo(parte, campo, grupo.controls[campo]);
  }

  private acompanharCampo(
    parte: DatasDaParte,
    campo: CampoDaData,
    controle: FormControl<DataDigitada>,
  ): void {
    this.registrar(parte, campo, controle.value);
    if (
      !dataInvalida(controle.value) &&
      instanteDoTexto(controle.value.texto) !== instanteDaParte(parte[campo])
    )
      controle.setValue(valorDaParte(parte[campo]), { emitEvent: false });
  }

  private acrescentar(parte: DatasDaParte): void {
    this.partes.set(chaveDaParte(parte), parte);
    const grupo = new FormGroup({
      inicio: controleDaData(parte.inicio),
      fim: controleDaData(parte.fim),
    });
    const inscricao = new Subscription();
    for (const campo of CAMPOS) inscricao.add(this.inscrever(parte, campo, grupo));
    this.inscricoes.set(chaveDaParte(parte), inscricao);
    this.formulario.addControl(chaveDaParte(parte), grupo, { emitEvent: false });
  }

  private inscrever(parte: DatasDaParte, campo: CampoDaData, grupo: GrupoDasDatas): Subscription {
    return grupo.controls[campo].valueChanges.subscribe((valor) => {
      const atual = this.partes.get(chaveDaParte(parte)) ?? parte;
      this.registrar(atual, campo, valor);
      if (!dataInvalida(valor)) this.aoAlterar(atual, campo, valor.texto);
    });
  }

  private retirar(chave: string): void {
    const parte = this.partes.get(chave);
    if (parte) this.limparParte(parte);
    this.partes.delete(chave);
    this.inscricoes.get(chave)?.unsubscribe();
    this.inscricoes.delete(chave);
    this.formulario.removeControl(chave, { emitEvent: false });
  }

  private registrar(parte: DatasDaParte, campo: CampoDaData, valor: DataDigitada): void {
    const id = identificadorDaData(parte, campo);
    if (dataInvalida(valor)) this.entradas.marcar(id, 'Complete a data e a hora.');
    else this.entradas.limpar(id);
  }

  private limparParte(parte: DatasDaParte): void {
    for (const campo of CAMPOS) this.entradas.limpar(identificadorDaData(parte, campo));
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
