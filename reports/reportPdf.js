function toWinAnsiHex(input) {
  const special = {
    '€': 128, '‚': 130, 'ƒ': 131, '„': 132, '…': 133, '†': 134, '‡': 135,
    'ˆ': 136, '‰': 137, 'Š': 138, '‹': 139, 'Œ': 140, 'Ž': 142, '‘': 145,
    '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '˜': 152,
    '™': 153, 'š': 154, '›': 155, 'œ': 156, 'ž': 158, 'Ÿ': 159,
  };
  const normalized = String(input || '').replace(/\r?\n/g, ' ').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, (char) => {
    if (special[char]) return char;
    if (char === '✓') return 'si';
    return char.normalize('NFD').replace(/[\u0300-\u036f]/g, '') || ' ';
  });
  return Array.from(normalized).map((char) => {
    const code = special[char] || char.codePointAt(0) || 32;
    return code.toString(16).padStart(2, '0');
  }).join('');
}

function wrapText(value, maxChars) {
  const words = String(value || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? current + ' ' + word : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

function textCommand(text, x, y, size, bold) {
  const font = bold ? 'F2' : 'F1';
  return 'BT /' + font + ' ' + size + ' Tf ' + x + ' ' + y + ' Td <' + toWinAnsiHex(text) + '> Tj ET';
}

function createWeeklyReportPdf(input) {
  const pages = [[]];
  let pageIndex = 0;
  let y = 748;
  const addPage = () => {
    pages[pageIndex].push(textCommand('Fuego Nuevo · Reporte semanal · Continuación', 42, 756, 9, true));
    pageIndex += 1;
    pages.push([]);
    y = 730;
  };
  const addLine = (value, options = {}) => {
    const size = options.size || 9;
    const bold = Boolean(options.bold);
    const indent = options.indent || 42;
    const spacing = options.spacing || 14;
    for (const line of wrapText(value, size >= 13 ? 74 : 88)) {
      if (y < 58) addPage();
      pages[pageIndex].push(textCommand(line, indent, y, size, bold));
      y -= spacing;
    }
  };

  addLine(input.title, { size: 18, bold: true, spacing: 24 });
  addLine(input.periodLabel, { size: 10, spacing: 18 });
  addLine('Periodo reportado: lunes a sábado. Las fechas se guardan desde la actualización; no se adjuntan respuestas abiertas de meditación.', { size: 8, spacing: 20 });
  addLine('Miembros incluidos: ' + input.entries.length, { size: 9, bold: true, spacing: 19 });

  for (const entry of input.entries) {
    if (y < 135) addPage();
    pages[pageIndex].push('0.82 G 0.6 w 42 ' + (y - 6) + ' m 570 ' + (y - 6) + ' l S 0 G');
    addLine(entry.memberName + ' · ' + (entry.areaName || 'Sin área') + ' · ' + entry.accessStatus, { size: 11, bold: true, spacing: 17 });
    addLine('Devocional: ' + (entry.planTitle || 'Sin devocional asignado'), { indent: 54, spacing: 13 });
    const done = entry.completedDays.length
      ? entry.completedDays.map((day) => day.dateLabel + ' (día ' + day.dayNumber + ': ' + day.title + ')').join('; ')
      : 'Ningún día marcado como completado durante este periodo.';
    addLine('Días realizados: ' + done, { indent: 54, spacing: 13 });
    addLine('Meditación: respuestas completas en ' + entry.meditationCompleted + ' de ' + entry.meditationTotal + ' días con preguntas. No se muestran las respuestas.', { indent: 54, spacing: 13 });
    addLine('Comprensión: ' + entry.comprehensionCorrect + ' correctas de ' + entry.comprehensionAnswered + ' respuestas contestadas esta semana.', { indent: 54, spacing: 13 });
    y -= 10;
  }

  pages.forEach((page, index) => {
    page.push(textCommand('Página ' + (index + 1) + ' de ' + pages.length, 500, 28, 8, false));
  });

  const objects = [];
  const pageObjectIds = pages.map((_, index) => 3 + index * 2);
  const fontRegularId = 3 + pages.length * 2;
  const fontBoldId = fontRegularId + 1;
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push('<< /Type /Pages /Kids [' + pageObjectIds.map((id) => id + ' 0 R').join(' ') + '] /Count ' + pages.length + ' >>');

  pages.forEach((page, index) => {
    const pageId = pageObjectIds[index];
    const contentId = pageId + 1;
    const content = page.join('\n') + '\n';
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ' + fontRegularId + ' 0 R /F2 ' + fontBoldId + ' 0 R >> >> /Contents ' + contentId + ' 0 R >>');
    objects.push('<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream');
  });
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
  });
  const xrefOffset = pdf.length;
  pdf += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
  for (let index = 1; index <= objects.length; index += 1) {
    pdf += String(offsets[index]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefOffset + '\n%%EOF';
  return Buffer.from(pdf, 'ascii');
}

module.exports = { createWeeklyReportPdf };
