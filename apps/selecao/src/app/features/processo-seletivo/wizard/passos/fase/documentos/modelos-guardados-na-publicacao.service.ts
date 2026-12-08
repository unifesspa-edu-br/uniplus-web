import { Injectable, computed, inject } from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  SituacaoDoProcessoSeletivoCodigo,
  certamePublicadoRequest,
  type CertamePublicadoDto,
  type ExigenciaDocumentalCertameDto,
  type ModeloDocumentalCertameDto,
} from '@uniplus/shared-data/selecao';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';

export function modeloGuardado(
  exigencias: readonly ExigenciaDocumentalCertameDto[],
  nome: string | null,
): ModeloDocumentalCertameDto | null | undefined {
  const modelos = exigencias
    .filter((exigencia) => nome !== null && exigencia.rotulo === nome)
    .map((exigencia) => exigencia.modelo);
  if (modelos.length === 0) return undefined;
  const primeiro = modelos[0];
  return modelos.every((modelo) => mesmaPublicacao(primeiro, modelo)) ? primeiro : undefined;
}

function mesmaPublicacao(
  a: ModeloDocumentalCertameDto | null,
  b: ModeloDocumentalCertameDto | null,
): boolean {
  if (a === null || b === null) return a === b;
  const enderecos = (modelo: ModeloDocumentalCertameDto) =>
    modelo.arquivos.map((arquivo) => arquivo.urlDownload).sort();
  return a.nome === b.nome && JSON.stringify(enderecos(a)) === JSON.stringify(enderecos(b));
}

@Injectable()
export class ModelosGuardadosNaPublicacao {
  readonly store = inject(ProcessoSeletivoStore);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  readonly processoCancelado = computed(
    () =>
      this.store.remoteSnapshot()?.situacao?.codigo === SituacaoDoProcessoSeletivoCodigo.CANCELADO,
  );
  readonly certame = useApiResource<CertamePublicadoDto>(() => {
    const id = this.store.remoteSnapshot()?.id;
    return !this.processoCancelado() && this.store.processoForaDeRascunho() && id
      ? certamePublicadoRequest(this.basePath, id)
      : undefined;
  });
}
