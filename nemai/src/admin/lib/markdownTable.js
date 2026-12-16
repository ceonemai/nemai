// GitHub-flavoured markdown tables <-> a 2D array of cell strings (first row is the header).

const escapeCell = (value) => String(value ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>").trim();

export function tableToMarkdown(rows) {
  if (!rows.length || !rows[0].length) return "";
  const width = Math.max(...rows.map((row) => row.length));
  const pad = (row) => Array.from({ length: width }, (_, i) => escapeCell(row[i]));
  const line = (cells) => `| ${cells.join(" | ")} |`;
  const [header, ...body] = rows;
  return [line(pad(header).map((c, i) => c || `Column ${i + 1}`)), line(Array(width).fill("---")), ...body.map((row) => line(pad(row)))].join("\n");
}

function splitRow(line) {
  let text = line.trim();
  if (text.startsWith("|")) text = text.slice(1);
  if (text.endsWith("|") && !text.endsWith("\\|")) text = text.slice(0, -1);
  const cells = [];
  let current = "";
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "\\" && text[i + 1] === "|") {
      current += "|";
      i += 1;
    } else if (text[i] === "|") {
      cells.push(current.trim());
      current = "";
    } else current += text[i];
  }
  cells.push(current.trim());
  return cells.map((cell) => cell.replace(/<br\s*\/?>/gi, "\n"));
}

const isDivider = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);

export function markdownToTable(text) {
  const lines = text.split("\n").filter((line) => line.trim());
  if (lines.length < 2 || !isDivider(lines[1])) return null;
  return [splitRow(lines[0]), ...lines.slice(2).map(splitRow)];
}

// Finds the table block around a cursor position, so "Table" can edit an existing table.
export function findTableAt(value, position) {
  const lines = value.split("\n");
  let offset = 0;
  let lineIndex = 0;
  for (; lineIndex < lines.length; lineIndex += 1) {
    if (position <= offset + lines[lineIndex].length) break;
    offset += lines[lineIndex].length + 1;
  }
  const isRow = (i) => i >= 0 && i < lines.length && lines[i].trim().startsWith("|");
  if (!isRow(lineIndex)) return null;
  let start = lineIndex;
  let end = lineIndex;
  while (isRow(start - 1)) start -= 1;
  while (isRow(end + 1)) end += 1;
  const block = lines.slice(start, end + 1).join("\n");
  const rows = markdownToTable(block);
  if (!rows) return null;
  const from = lines.slice(0, start).reduce((sum, line) => sum + line.length + 1, 0);
  return { rows, from, to: from + block.length };
}
