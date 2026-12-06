import { DestroyRef, Injectable, computed, inject } from '@angular/core';
import { defer } from 'rxjs';
import { TiposDocumentoApi, type TipoDocumentoDto } from '@uniplus/shared-data/configuracao';
import { acompanharLeitura } from '@uniplus/shared-ui/components';
import { ProblemI18nService } from '@uniplus/shared-core/http';
import { listaDeReferencia, motivoDaFalha } from '../../shared/lista-de-referencia';

export const ROTULO_TIPO_DE_DOCUMENTO = 'Tipo de documento';
export const BUSCA_TIPO_DE_DOCUMENTO = 'Buscar por nome ou código';
export const TITULO_FALHA_TIPOS = 'Não foi possível carregar os tipos de documento';
export const CARREGANDO_TIPOS = 'Carregando tipos de documento.';

@Injectable()
export class TiposParaModelosService {
  private readonly api = inject(TiposDocumentoApi);
  private readonly lookup = listaDeReferencia<TipoDocumentoDto>(
    (cursor) => defer(() => this.api.listar({ cursor })),
    inject(DestroyRef),
  );
  private readonly motivo = motivoDaFalha(this.lookup);
  private readonly problemas = inject(ProblemI18nService);
  readonly tipos = this.lookup.opcoes;
  readonly carregando = this.lookup.pendente;
  readonly erro = this.lookup.falhou;
  readonly indisponivel = computed(() => this.carregando() || this.erro());
  readonly leitura = acompanharLeitura({
    assunto: 'tipos de documento',
    falha: computed(() =>
      this.erro() ? (this.motivo() ?? this.problemas.semResposta().title) : null,
    ),
    pendente: this.carregando,
    recarregar: () => {
      this.lookup.tentarDeNovo();
    },
    destino: () =>
      document.querySelector<HTMLElement>('[role=combobox]:not(:disabled)') ??
      document.querySelector<HTMLElement>('h1[tabindex]'),
  });
  readonly grupos = computed(() => [
    {
      label: 'Tipos de documento',
      options: this.tipos().map((tipo) => ({
        value: tipo.id,
        label: `${tipo.nome} (${tipo.codigo})`,
      })),
    },
  ]);

  carregar(): void {
    this.lookup.recarregar();
  }
}
