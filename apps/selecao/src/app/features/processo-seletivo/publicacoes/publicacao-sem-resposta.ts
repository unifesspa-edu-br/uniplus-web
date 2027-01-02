import { ChaveDeSubstituicao } from '@uniplus/shared-core/http';
import type { ArquivosDaPublicacao } from '@uniplus/shared-data/envio-de-documentos';
import type { EnvioDaPublicacao } from './envio-da-publicacao';
import type { FormularioDaPublicacao } from './formulario-da-publicacao';
import type { ModoDaPublicacao } from './modo-da-publicacao';

export interface PublicacaoSemResposta {
  readonly chave: ChaveDeSubstituicao;
  readonly envio: EnvioDaPublicacao;
  readonly valores: ReturnType<FormularioDaPublicacao['getRawValue']>;
  readonly principal: ReturnType<ArquivosDaPublicacao['principal']['arquivos']>;
  readonly anexos: ReturnType<ArquivosDaPublicacao['anexos']['arquivos']>;
}

export class PublicacoesSemResposta {
  private readonly pedidos = new Map<string, PublicacaoSemResposta>();

  obter(processo: string, modo: ModoDaPublicacao | null): PublicacaoSemResposta | undefined {
    return this.pedidos.get(this.identificador(processo, modo));
  }

  prepararFormulario(
    processo: string,
    modo: ModoDaPublicacao | null,
    formulario: FormularioDaPublicacao,
    arquivos: ArquivosDaPublicacao,
  ): PublicacaoSemResposta | undefined {
    arquivos.descartar();
    formulario.enable({ emitEvent: false });
    const pendente = this.obter(processo, modo);
    if (pendente) restaurarPublicacao(pendente, formulario, arquivos);
    return pendente;
  }

  guardar(processo: string, modo: ModoDaPublicacao | null, pedido: PublicacaoSemResposta): void {
    this.pedidos.set(this.identificador(processo, modo), pedido);
  }

  retirar(processo: string, modo: ModoDaPublicacao | null): void {
    this.pedidos.delete(this.identificador(processo, modo));
  }

  private identificador(processo: string, modo: ModoDaPublicacao | null): string {
    if (modo?.tipo === 'previsto')
      return JSON.stringify([processo, modo.tipo, modo.item.id, modo.corrigido?.id ?? null]);
    if (modo?.tipo === 'correcao') return JSON.stringify([processo, modo.tipo, modo.ato.id]);
    if (modo?.tipo === 'chamada') {
      const { faseId, chamadaId, produtoId } = modo.chamada;
      return JSON.stringify([processo, modo.tipo, faseId, chamadaId, produtoId]);
    }
    return JSON.stringify([processo, modo?.tipo]);
  }
}

export function restaurarPublicacao(
  pendente: PublicacaoSemResposta,
  formulario: FormularioDaPublicacao,
  arquivos: ArquivosDaPublicacao,
): void {
  formulario.reset(pendente.valores);
  formulario.disable({ emitEvent: false });
  arquivos.principal.arquivos.set(pendente.principal);
  arquivos.anexos.arquivos.set(pendente.anexos);
}

export function dadosDaPublicacaoSemResposta(
  chave: ChaveDeSubstituicao,
  envio: EnvioDaPublicacao,
  formulario: FormularioDaPublicacao,
  arquivos: ArquivosDaPublicacao,
): PublicacaoSemResposta {
  return {
    chave,
    envio,
    valores: formulario.getRawValue(),
    principal: arquivos.principal.arquivos(),
    anexos: arquivos.anexos.arquivos(),
  };
}
