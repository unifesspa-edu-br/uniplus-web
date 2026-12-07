import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from './tokens';

interface ModeloPublicadoNaLista {
  readonly nome: string;
  readonly descricao: string | null;
  readonly codigoDoTipoDeDocumento: string;
  readonly arquivos: readonly {
    readonly formato: { readonly codigo: string; readonly rotulo: string };
    readonly tamanhoBytes: number;
    readonly urlDownload: string;
  }[];
}

export interface ModeloPublicoDeDocumento {
  readonly nome: string;
  readonly codigoDoTipoDeDocumento: string;
  readonly formatos: readonly string[];
}

function modeloPublico(modelo: ModeloPublicadoNaLista): ModeloPublicoDeDocumento {
  return {
    nome: modelo.nome,
    codigoDoTipoDeDocumento: modelo.codigoDoTipoDeDocumento,
    formatos: modelo.arquivos.map((arquivo) => arquivo.formato.rotulo),
  };
}

@Injectable({ providedIn: 'root' })
export class ModelosDeDocumentoPublicosApi {
  private readonly http = inject(HttpClient);
  readonly endereco = `${inject(CONFIGURACAO_BASE_PATH)}/api/configuracao/modelos-documento`;

  listar(): Observable<ApiResult<readonly ModeloPublicoDeDocumento[]>> {
    return this.http
      .get<ApiResult<readonly ModeloPublicadoNaLista[]>>(this.endereco)
      .pipe(
        map((resultado) =>
          resultado.ok ? { ...resultado, data: resultado.data.map(modeloPublico) } : resultado,
        ),
      );
  }
}
