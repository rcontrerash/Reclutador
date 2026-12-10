"use client";

// Botón que abre el diálogo de impresión del navegador.
// Con "Guardar como PDF" el reclutador exporta el informe en limpio
// (la hoja @media print oculta menú y botones).
export default function BotonImprimir() {
  return (
    <button type="button" className="btn no-print" onClick={() => window.print()}>
      Exportar / Imprimir PDF
    </button>
  );
}
