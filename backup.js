// The principal's own copy of the school's records: one spreadsheet file per kind, in one zip. Uses the helpers in app.html.

// The database hands out at most 1000 rows at a time, so keep asking until there are no more.
async function everyRow(table, order, ours) {
  const rows = [];
  for (;;) {
    let q = db.from(table).select("*");
    if (ours) q = q.eq("school_id", school);
    for (const column of order) q = q.order(column);
    const { data, error } = await q.range(rows.length, rows.length + 999);
    if (error) throw new Error(error.message);
    if (!data.length) return rows;
    rows.push(...data);
  }
}
const csvText = (head, rows) => "\ufeff" + [head, ...rows].map(r => r.map(x =>
  `"${String(x ?? "").replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`).join(",")).join("\r\n");
// A plain zip without compression.
function zipFiles(files) {
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = bytes => { let c = ~0; for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const record = (size, fields) => { const v = new DataView(new ArrayBuffer(size)); fields.forEach(([at, n, wide]) => wide ? v.setUint32(at, n, true) : v.setUint16(at, n, true)); return new Uint8Array(v.buffer); };
  const body = [], index = []; let at = 0, indexSize = 0;
  for (const [name_, text] of files) {
    const n = new TextEncoder().encode(name_), data = new TextEncoder().encode(text), sum = crc(data);
    body.push(record(30, [[0, 0x04034b50, 1], [4, 20], [6, 0x800], [12, 33], [14, sum, 1], [18, data.length, 1], [22, data.length, 1], [26, n.length]]), n, data);
    index.push(record(46, [[0, 0x02014b50, 1], [4, 20], [6, 20], [8, 0x800], [14, 33], [16, sum, 1], [20, data.length, 1], [24, data.length, 1], [28, n.length], [42, at, 1]]), n);
    at += 30 + n.length + data.length; indexSize += 46 + n.length;
  }
  const end = record(22, [[0, 0x06054b50, 1], [8, files.length], [10, files.length], [12, indexSize, 1], [16, at, 1]]);
  return new Blob([...body, ...index, end], { type: "application/zip" });
}

async function schoolBackup() {
  const kinds = [ // file name, table, order, whether the table carries the school's id
    ["students", "students", ["id"], true], ["student records", "student_records", ["student_id"], true], ["staff parents and logins", "members", ["user_id"], true],
    ["parent links", "guardians", ["parent_id", "student_id"], true], ["classes", "classes", ["id"], true], ["subjects", "subjects", ["id"], true],
    ["teaching", "teacher_assignments", ["id"], true], ["attendance", "attendance", ["day", "student_id"], true], ["fees", "invoices", ["id"], true],
    ["payments", "payments", ["id"], true], ["assessments", "assessments", ["id"], true], ["marks", "marks", ["assessment_id", "student_id"], false],
    ["term results", "subject_results", ["student_id", "subject_id", "school_year", "term"], true], ["report cards", "reports", ["student_id", "school_year", "term"], true],
    ["announcements", "announcements", ["id"], true], ["lessons", "materials", ["id"], true], ["files to teachers", "shared_files", ["id"], true]];
  const data = {};
  for (const [, table, order, ours] of kinds) data[table] = await everyRow(table, order, ours);

  // Names in place of the database's internal codes.
  const by = (rows, key, label) => new Map(rows.map(r => [r[key], label(r)]));
  const students = by(data.students, "id", r => r.full_name), people = by(data.members, "user_id", r => r.full_name);
  const classes = by(data.classes, "id", r => r.name), subjects = by(data.subjects, "id", r => r.name);
  const fee = by(data.invoices, "id", r => `${r.item} - ${students.get(r.student_id) || ""}`);
  const work = by(data.assessments, "id", r => `${r.title} (${classes.get(r.class_id) || ""}, ${subjects.get(r.subject_id) || ""})`);
  data.marks = data.marks.filter(m => work.has(m.assessment_id));
  const codes = { student_id: ["student", students], class_id: ["class", classes], subject_id: ["subject", subjects], invoice_id: ["fee", fee], assessment_id: ["assessment", work],
    parent_id: ["parent", people], teacher_id: ["teacher", people], class_teacher: ["class teacher", people], marked_by: ["marked by", people], recorded_by: ["recorded by", people], reversed_by: ["reversed by", people] };
  const hidden = ["id", "school_id", "user_id", "logo", "import_key", "file_path"];

  const files = kinds.map(([file, table]) => {
    const rows = data[table], columns = rows.length ? Object.keys(rows[0]).filter(k => !hidden.includes(k)) : [];
    const head = columns.map(k => codes[k]?.[0] || k.replace(/_/g, " "));
    return [`${file}.csv`, csvText(head.length ? head : ["nothing recorded yet"], rows.map(r => columns.map(k => codes[k] ? codes[k][1].get(r[k]) || "" : r[k])))];
  });
  const day = new Date().toISOString().slice(0, 10), school_ = me.schools.name.replace(/[^\p{L}\p{N} ]/gu, "").trim() || "School";
  const a = el("a", null, { href: URL.createObjectURL(zipFiles(files)), download: `${school_} backup ${day}.zip` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function backupCard() {
  const c = card("Back up your records");
  c.append(el("small", "Saves your students, fees, payments, attendance and results to your device, as spreadsheet files in one folder. Uploaded lessons and files are not included. Keep it somewhere private."));
  const go = wide("Download school data", async () => {
    go.disabled = true; say("Collecting your records…");
    try { await schoolBackup(); say("Backup downloaded."); } catch (e) { say("Could not back up: " + e.message); }
    go.disabled = false;
  });
  c.append(go);
}
