import { apontaODocumento, ehCampoDeDocumento } from './envio-de-documentos';
import type { ErroDoServidor } from './formulario-do-candidato.model';
import type { DocumentoNaTela } from './regras-de-documentos';

/**
 * As recusas do documento que nenhum envio dele mostra, como a do que ainda não é exigido. `comEnvio`
 * traz os campos que têm envio próprio no cartão.
 */
export function recusasSemEnvio(
  erros: readonly ErroDoServidor[],
  documento: DocumentoNaTela,
  comEnvio: readonly string[],
): readonly ErroDoServidor[] {
  const [exigenciaId, ocorrencia] = documento.chave.split(':');
  const ocorrenciaId = documento.juntado || !ocorrencia ? null : ocorrencia;
  return erros.filter(
    ({ campo }) =>
      ehCampoDeDocumento(campo) &&
      !comEnvio.includes(campo) &&
      apontaODocumento(campo, { exigenciaId, ocorrenciaId }),
  );
}
