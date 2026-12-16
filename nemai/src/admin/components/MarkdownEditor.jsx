import { useId, useState } from "react";
import { Button, Dialog } from "./ui";
import { IconLink, IconList, IconListNum, IconQuote, IconTable, IconPlus, IconTrash } from "./Icons";
import { findTableAt, tableToMarkdown } from "../lib/markdownTable";

// Markdown with a formatting toolbar. Markdown is what the website already renders
// (react-markdown + GFM), so whatever is typed here shows up the same way in public.
export default function MarkdownEditor({ value, onChange, rows = 8, placeholder, ariaLabel, id, invalid }) {
  const [table, setTable] = useState(null); // { rows, from, to } while the table dialog is open
  const [link, setLink] = useState(null); // { text, url, from, to }
  const autoId = useId();
  const inputId = id || autoId;
  const textarea = () => window.document.getElementById(inputId);

  const replace = (from, to, text, selectFrom, selectTo) => {
    const next = value.slice(0, from) + text + value.slice(to);
    onChange(next);
    requestAnimationFrame(() => {
      const el = textarea();
      if (!el) return;
      el.focus();
      el.setSelectionRange(selectFrom ?? from + text.length, selectTo ?? from + text.length);
    });
  };

  const selection = () => {
    const el = textarea();
    return { from: el?.selectionStart ?? value.length, to: el?.selectionEnd ?? value.length };
  };

  const wrap = (before, after = before, fallback = "text") => {
    const { from, to } = selection();
    const picked = value.slice(from, to) || fallback;
    replace(from, to, `${before}${picked}${after}`, from + before.length, from + before.length + picked.length);
  };

  // Prefix every selected line (lists, quotes, headings).
  const prefixLines = (makePrefix) => {
    let { from, to } = selection();
    from = value.lastIndexOf("\n", from - 1) + 1;
    const lineEnd = value.indexOf("\n", to);
    to = lineEnd === -1 ? value.length : lineEnd;
    const lines = value.slice(from, to).split("\n");
    const text = lines.map((line, i) => `${makePrefix(i)}${line.replace(/^(\s*([-*]|\d+\.|>|#{1,6})\s+)/, "")}`).join("\n");
    replace(from, to, text, from, from + text.length);
  };

  const openTable = () => {
    const { from } = selection();
    const existing = findTableAt(value, from);
    if (existing) setTable(existing);
    else setTable({ rows: [["Column 1", "Column 2"], ["", ""]], from: null, to: null });
  };

  // Takes the table being edited as an argument instead of closing over state:
  // the React Compiler would otherwise read table.from on every render, when
  // no table dialog is open and table is null.
  const saveTable = (target, rowsValue) => {
    const markdown = tableToMarkdown(rowsValue);
    if (target.from === null) {
      const { from, to } = selection();
      const before = value.slice(0, from);
      const lead = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
      replace(from, to, `${lead}${markdown}\n\n`);
    } else {
      replace(target.from, target.to, markdown);
    }
    setTable(null);
  };

  const saveLink = (target) => {
    // Pasting a full link after a typed "https://" would otherwise give "https://https://…".
    const url = target.url.trim().replace(/^(?:https?:\/\/)+(?=https?:\/\/)/i, "");
    const text = target.text.trim() || url;
    replace(target.from, target.to, `[${text}](${url})`);
    setLink(null);
  };

  const openLink = () => {
    const { from, to } = selection();
    setLink({ text: value.slice(from, to), url: "", from, to });
  };

  const tools = [
    { label: "Heading", text: "H", onClick: () => prefixLines(() => "### ") },
    { label: "Bold", text: "B", className: "is-bold", onClick: () => wrap("**", "**", "bold text") },
    { label: "Italic", text: "I", className: "is-italic", onClick: () => wrap("*", "*", "italic text") },
    { label: "Bulleted list", icon: <IconList />, onClick: () => prefixLines(() => "- ") },
    { label: "Numbered list", icon: <IconListNum />, onClick: () => prefixLines((i) => `${i + 1}. `) },
    { label: "Quote", icon: <IconQuote />, onClick: () => prefixLines(() => "> ") },
    { label: "Link", icon: <IconLink />, onClick: openLink },
    { label: "Table (insert, or edit the table at the cursor)", icon: <IconTable />, onClick: openTable },
  ];

  const onKeyDown = (event) => {
    if (!(event.metaKey || event.ctrlKey)) return;
    if (event.key === "b") { event.preventDefault(); wrap("**", "**", "bold text"); }
    if (event.key === "i") { event.preventDefault(); wrap("*", "*", "italic text"); }
    if (event.key === "k") { event.preventDefault(); openLink(); }
  };

  return (
    <div className={`ap-md ${invalid ? "is-invalid" : ""}`}>
      <div className="ap-md-toolbar" role="toolbar" aria-label="Formatting">
        {tools.map((tool) => (
          <button key={tool.label} type="button" className={`ap-md-tool ${tool.className || ""}`} title={tool.label} aria-label={tool.label} onClick={tool.onClick}>
            {tool.icon || tool.text}
          </button>
        ))}
        <span className="ap-md-hint">Markdown</span>
      </div>
      <textarea
        id={inputId}
        className="ap-md-input"
        value={value}
        rows={rows}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />

      {table && <TableDialog target={table} onCancel={() => setTable(null)} onSave={saveTable} />}
      {link && <LinkDialog target={link} onCancel={() => setLink(null)} onSave={saveLink} />}
    </div>
  );
}

function LinkDialog({ target, onCancel, onSave }) {
  const [text, setText] = useState(target.text);
  const [url, setUrl] = useState(target.url);
  const valid = /^(https?:\/\/[^\s]+|mailto:[^\s]+|\/[^\s]*)$/.test(url.trim());
  return (
    <Dialog
      open
      title="Insert link"
      size="sm"
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel}>Cancel</Button>
          <Button variant="primary" disabled={!valid} onClick={() => onSave({ ...target, text, url })}>Insert link</Button>
        </>
      }
    >
      <div className="ap-form-grid">
        <label className="ap-field">
          <span>Text</span>
          <input className="ap-input" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <label className="ap-field">
          <span>URL</span>
          <input className="ap-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://… or mailto:…" autoFocus />
        </label>
      </div>
    </Dialog>
  );
}

function TableDialog({ target, onCancel, onSave }) {
  const isNew = target.from === null;
  const [rows, setRows] = useState(() => target.rows.map((row) => [...row]));
  const width = Math.max(...rows.map((row) => row.length));
  const set = (r, c, text) => setRows((list) => list.map((row, ri) => (ri === r ? Array.from({ length: width }, (_, ci) => (ci === c ? text : row[ci] ?? "")) : row)));
  const addRow = () => setRows((list) => [...list, Array(width).fill("")]);
  const addColumn = () => setRows((list) => list.map((row, ri) => [...row, ri === 0 ? `Column ${width + 1}` : ""]));
  const removeRow = (r) => setRows((list) => list.filter((_, ri) => ri !== r));
  const removeColumn = (c) => setRows((list) => list.map((row) => row.filter((_, ci) => ci !== c)));

  return (
    <Dialog
      open
      size="lg"
      title={isNew ? "Insert table" : "Edit table"}
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel}>Cancel</Button>
          <Button variant="primary" onClick={() => onSave(target, rows)} disabled={width < 1 || rows.length < 1}>
            {isNew ? "Insert table" : "Update table"}
          </Button>
        </>
      }
    >
      <p className="ap-dialog-text">The first row is the header. Press Enter for a line break inside a cell.</p>
      <div className="ap-table-editor">
        <table>
          <thead>
            <tr>
              {Array.from({ length: width }, (_, c) => (
                <th key={c}>
                  <button type="button" className="ap-icon-btn" aria-label={`Remove column ${c + 1}`} title="Remove column" disabled={width <= 1} onClick={() => removeColumn(c)}>
                    <IconTrash />
                  </button>
                </th>
              ))}
              <th aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r} className={r === 0 ? "is-header" : ""}>
                {Array.from({ length: width }, (_, c) => (
                  <td key={c}>
                    <textarea
                      rows={1}
                      value={row[c] ?? ""}
                      aria-label={`${r === 0 ? "Header" : `Row ${r}`}, column ${c + 1}`}
                      onChange={(e) => set(r, c, e.target.value)}
                    />
                  </td>
                ))}
                <td className="ap-table-row-actions">
                  <button type="button" className="ap-icon-btn" aria-label={`Remove row ${r + 1}`} title="Remove row" disabled={r === 0 || rows.length <= 1} onClick={() => removeRow(r)}>
                    <IconTrash />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ap-inline-actions">
        <Button size="sm" icon={<IconPlus />} onClick={addRow}>Row</Button>
        <Button size="sm" icon={<IconPlus />} onClick={addColumn}>Column</Button>
      </div>
    </Dialog>
  );
}
