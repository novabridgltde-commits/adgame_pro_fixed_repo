import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import * as XLSX from "xlsx";

/**
 * Service d'exportation Analytics — AdGame Pro
 * Gère les exports PDF (visuel) et Excel (données)
 */

/**
 * Exporter un élément HTML en PDF
 * @param {string} elementId - ID de l'élément à capturer
 * @param {string} filename - Nom du fichier de sortie
 */
export async function exportToPdf(elementId, filename = "Rapport_Analytics.pdf") {
  const element = document.getElementById(elementId);
  if (!element) return;

  try {
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#0a0a0a", // Couleur de fond sombre du dashboard
    });

    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "px",
      format: [canvas.width, canvas.height],
    });

    pdf.addImage(imgData, "PNG", 0, 0, canvas.width, canvas.height);
    pdf.save(filename);
    return true;
  } catch (error) {
    console.error("[exportService] PDF Export Error:", error);
    throw error;
  }
}

/**
 * Exporter des données JSON en Excel
 * @param {Array} data - Données à exporter
 * @param {string} sheetName - Nom de la feuille
 * @param {string} filename - Nom du fichier de sortie
 */
export function exportToExcel(data, sheetName = "Analytics", filename = "Donnees_Analytics.xlsx") {
  try {
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    XLSX.writeFile(workbook, filename);
    return true;
  } catch (error) {
    console.error("[exportService] Excel Export Error:", error);
    throw error;
  }
}

/**
 * Préparer les données pour l'export Excel (Aplatissement)
 * @param {Object} stats - Données analytics du backend
 */
export function prepareExcelData(stats) {
  if (!stats) return [];

  const rows = [];

  // 1. Performance par Jeu
  if (stats.gamePerformance) {
    stats.gamePerformance.forEach(game => {
      rows.push({
        Type: "Performance Jeu",
        Nom: game.title,
        Vues: game.views,
        Participations: game.plays,
        Taux_Conversion: `${game.conversionRate}%`,
        Date_Extraction: new Date().toLocaleDateString()
      });
    });
  }

  // 2. Funnel
  if (stats.funnel) {
    stats.funnel.forEach(step => {
      rows.push({
        Type: "Funnel Conversion",
        Etape: step.label,
        Valeur: step.value,
        Date_Extraction: new Date().toLocaleDateString()
      });
    });
  }

  return rows;
}
