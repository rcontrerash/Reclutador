import mammoth from "mammoth";

// Extrae texto plano de un CV en PDF o Word (.docx). Devuelve el texto
// normalizado. Lanza error si el formato no es soportado o viene vacío.
export async function extraerTexto(
  buffer: Buffer,
  nombreArchivo: string,
): Promise<string> {
  const ext = nombreArchivo.toLowerCase().split(".").pop() ?? "";

  let texto = "";
  if (ext === "pdf") {
    // unpdf usa una versión moderna de pdf.js: soporta PDFs con xref/object
    // streams (formato 1.5+) que librerías antiguas rechazan con
    // "Invalid PDF structure".
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const { text } = await extractText(pdf, { mergePages: true });
    texto = Array.isArray(text) ? text.join("\n") : text ?? "";
  } else if (ext === "docx") {
    const res = await mammoth.extractRawText({ buffer });
    texto = res.value ?? "";
  } else if (ext === "txt" || ext === "md") {
    texto = buffer.toString("utf8");
  } else {
    throw new Error(
      `Formato no soportado: .${ext}. Sube el CV en PDF, DOCX o TXT.`,
    );
  }

  texto = texto.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (texto.length < 30) {
    throw new Error(
      "No se pudo extraer texto legible del archivo (¿es un PDF escaneado como imagen?).",
    );
  }
  return texto;
}
