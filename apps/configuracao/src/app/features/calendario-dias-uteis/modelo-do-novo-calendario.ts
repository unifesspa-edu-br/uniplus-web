import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { LeituraDoCalendario } from './leitura-do-calendario';

const PARAMETRO_DA_ORIGEM = 'copiarDe';

export function parametrosDaOrigem(id: string): Record<string, string> {
  return { [PARAMETRO_DA_ORIGEM]: id };
}

export function anuncioDaCopia(versao: string, total: number): string {
  const dias = total === 1 ? 'dia não útil' : 'dias não úteis';
  return `Calendário ${versao} copiado: ${total} ${dias}. Informe a nova versão e ajuste o período.`;
}

@Injectable()
export class ModeloDoNovoCalendario {
  private readonly route = inject(ActivatedRoute);
  readonly origem = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get(PARAMETRO_DA_ORIGEM) || null)),
    {
      initialValue: null,
    },
  );
  private readonly leitura = new LeituraDoCalendario(this.origem);
  private readonly recurso = this.leitura.recurso;

  readonly copiando = computed(() => !!this.origem());
  readonly carregando = this.recurso.isLoading;
  readonly calendario = this.recurso.data;
  readonly naoEncontrado = this.leitura.naoEncontrado;
  readonly mensagemDeErro = this.leitura.mensagemDeErro;

  tentarNovamente(): void {
    this.leitura.tentarNovamente();
  }
}
