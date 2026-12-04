import type { AcaoDoEditor } from './atalhos-do-editor';

export interface BotaoDeFormatacao {
  comando: AcaoDoEditor;
  rotulo: string;
  icon: string;
  texto?: string;
  atalho?: string;
}
export const BOTOES_DE_FORMATACAO: BotaoDeFormatacao[] = [
  { comando: 'desfazer', rotulo: 'Desfazer', icon: 'pi-undo', atalho: 'Z' },
  { comando: 'refazer', rotulo: 'Refazer', icon: 'pi-replay', atalho: 'Shift+Z' },
  { comando: 'titulo', rotulo: 'Título H1', icon: '', texto: 'H1' },
  { comando: 'subtitulo', rotulo: 'Subtítulo H2', icon: '', texto: 'H2' },
  { comando: 'negrito', rotulo: 'Negrito', icon: '', texto: 'B', atalho: 'B' },
  { comando: 'italico', rotulo: 'Itálico', icon: '', texto: 'I', atalho: 'I' },
  { comando: 'lista', rotulo: 'Lista com marcadores', icon: 'pi-list' },
  { comando: 'numerada', rotulo: 'Lista numerada', icon: 'pi-sort-numeric-down' },
  { comando: 'link', rotulo: 'Link', icon: 'pi-link', atalho: 'K' },
  { comando: 'tabela', rotulo: 'Tabela', icon: 'pi-table' },
];
export const BOTOES_DE_DESTAQUE: BotaoDeFormatacao[] = [
  { comando: 'informacao', rotulo: 'Informação', icon: 'pi-info-circle' },
  { comando: 'erro', rotulo: 'Erro', icon: 'pi-times-circle' },
  { comando: 'atencao', rotulo: 'Atenção', icon: 'pi-exclamation-triangle' },
  { comando: 'sucesso', rotulo: 'Sucesso', icon: 'pi-check-circle' },
];
