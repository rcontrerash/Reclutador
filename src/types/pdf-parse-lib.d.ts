// @types/pdf-parse solo declara el módulo raíz. Importamos la ruta interna
// para evitar el side-effect de lectura de un PDF de prueba al importar el index.
declare module "pdf-parse/lib/pdf-parse.js" {
  interface PdfParseResult {
    text: string;
    numpages: number;
    info: unknown;
    metadata: unknown;
    version: string;
  }
  function pdfParse(dataBuffer: Buffer): Promise<PdfParseResult>;
  export default pdfParse;
}
