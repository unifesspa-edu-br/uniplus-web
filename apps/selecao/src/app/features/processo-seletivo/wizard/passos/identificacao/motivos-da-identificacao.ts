import {
  motivoDoCadastroInicialCongelado,
  motivoDosCamposDeclarados,
} from '../../shared/motivo-da-indisponibilidade/motivo-do-cadastro-inicial';
import type { CampoDaIdentificacao } from './recusas-da-criacao';

export function motivosDaIdentificacao() {
  const declarados = motivoDosCamposDeclarados();
  const congelado = motivoDoCadastroInicialCongelado('identificacao-aviso-ja-criado', declarados);
  return {
    doCampo: (campo: CampoDaIdentificacao): string | null =>
      campo === 'identificadorLegivel' || campo === 'localidade' ? declarados() : congelado(),
  };
}
