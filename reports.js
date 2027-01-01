// End-of-term reports. Uses the helpers defined in app.html.
const ordinal = t => ["", "1st", "2nd", "3rd"][t];
async function schoolRow() {
  const { data, error } = await db.from("schools").select("*").eq("id", school).single();
  if (error) throw error;
  return data;
}
const gradeOf = (bands, score) => [...bands].sort((a, b) => b[1] - a[1]).find(([, from]) => Math.round(score) >= from)?.[0] || "";
// Class work and exam, each scaled to its share of 100.
function weighted(r, weight) {
  const work = r.class_got / r.class_max * weight, exam = r.exam_got / r.exam_max * (100 - weight);
  return { work: Math.round(work * 10) / 10, exam: Math.round(exam * 10) / 10, total: Math.round((work + exam) * 10) / 10 };
}
function field(label, control) { const l = el("label", null, { className: "field" }); l.append(el("span", label), control); return l; }
const inputOf = (type, value, attrs = {}) => el("input", null, { type, value: value ?? "", ...attrs });

// ----- Teacher: choose the work, check the totals, hand the subject in -----
async function teacherReports() {
  const [m, sch, all, students, classes, results] = await Promise.all([mine(), schoolRow(), get("assessments"), get("students"), get("classes"), get("subject_results")]);
  if (!sch.term) return card("Term reports").append(el("small", "Your principal has not set the school year and term yet."));
  const c = card(`Term reports: ${ordinal(sch.term)} term, ${sch.school_year}`);
  c.append(steps("Choose the class and subject.", `Tick the class work that counts for ${sch.class_weight}%.`, `Choose the final exam, which counts for ${100 - sch.class_weight}%.`, "Check the totals, then send them to the principal."),
    el("p", "Work a student did not do counts as zero, including work you have not entered scores for.", { className: "secret" }));
  if (!m.pairs.size) return c.append(el("small", "You have not been assigned a class yet."));
  const pick = el("select"), body = el("div");
  pick.setAttribute("aria-label", "Class and subject");
  pick.append(el("option", "Choose class and subject", { value: "" }), ...[...m.pairs].map(([v, t]) => el("option", t, { value: v })));
  pick.onchange = () => { teacherReports.last = pick.value; draw(); };
  c.append(pick, body);
  async function draw() {
    body.replaceChildren();
    if (!pick.value) return;
    const [cls, sub] = pick.value.split("|"), mineHere = all.filter(a => a.class_id === cls && a.subject_id === sub && (a.kind === "exam" || a.published));
    const sent = results.find(r => r.class_id === cls && r.subject_id === sub && r.school_year === sch.school_year && r.term === sch.term);
    if (sent) body.append(el("p", `✓ Sent to the principal on ${nice(sent.submitted_at.slice(0, 10))}.`, { className: "secret" }), el("small", "Sending again replaces it, until the reports are released."));
    const list_ = el("div", null, { className: "scroll" }), boxes = [];
    mineHere.forEach(a => {
      const l = el("label", null, { className: "tick" }), box = el("input", null, { type: "checkbox", value: a.id });
      l.append(box, el("span", `${a.title} (${a.kind === "quiz" ? "online quiz" : "out of " + a.max_score})`)); list_.append(l); boxes.push([box, a]);
    });
    const exam = el("select"), preview = el("div"); exam.setAttribute("aria-label", "Final exam");
    exam.append(el("option", "Choose the final exam", { value: "" }), ...mineHere.filter(a => a.kind === "exam").map(a => el("option", `${a.title} (out of ${a.max_score})`, { value: a.id })));
    const title = inputOf("text", "", { placeholder: "Title, e.g. End of term exam" }), top = inputOf("number", "100", { min: "1" }), add_ = el("details", null, { className: "group" }), inner = el("div");
    add_.append(el("summary", "Final exam not in the list? Create it and upload the scores"), inner);
    inner.append(field("Exam title", title), field("Marked out of", top), wide("Create and enter the scores", async () => {
      if (!title.value.trim() || !(Number(top.value) > 0)) return say("Give the exam a title and what it is marked out of.");
      const { data, error } = await db.from("assessments").insert({ school_id: school, class_id: cls, subject_id: sub, title: title.value.trim(), kind: "exam", max_score: Number(top.value) }).select().single();
      if (error) return say(error.message);
      say("Enter or upload the scores, save, then come back to Reports."); openMarks(data);
    }));
    body.append(el("b", "Class work"), mineHere.length ? list_ : el("small", "No tests or published quizzes yet."), el("b", "Final exam"), exam, add_, wide("Check the totals", check), preview);
    async function check() {
      preview.replaceChildren();
      const work = boxes.filter(([b, a]) => b.checked && a.id !== exam.value).map(([, a]) => a), final = mineHere.find(a => a.id === exam.value);
      if (!work.length || !final) return say("Tick the class work and choose the final exam.");
      if (boxes.some(([b, a]) => b.checked && a.id === exam.value)) return say("Untick the final exam from the class work.");
      const ids = [...work, final].map(a => a.id);
      const [{ data: marks, error }, { data: qs, error: e2 }] = await Promise.all([db.from("marks").select("*").in("assessment_id", ids), db.from("questions").select("*").in("assessment_id", ids)]);
      if (error || e2) return say((error || e2).message);
      const max = a => a.kind === "quiz" ? qs.filter(q => q.assessment_id === a.id).reduce((t, q) => t + Number(q.points), 0) : Number(a.max_score);
      const score = (a, st) => marks.find(k => k.assessment_id === a.id && k.student_id === st.id);
      const box = el("div", null, { className: "scroll" }), zeros = [];
      enrolled(students).filter(x => x.class_id === cls).sort((a, b) => a.full_name.localeCompare(b.full_name)).forEach(st => {
        const missed = [...work, final].filter(a => !score(a, st));
        if (missed.length) zeros.push(`${st.full_name}: ${missed.map(a => a.title).join(", ")}`);
        const got = weighted({ class_got: work.reduce((t, a) => t + Number(score(a, st)?.score || 0), 0), class_max: work.reduce((t, a) => t + max(a), 0), exam_got: Number(score(final, st)?.score || 0), exam_max: max(final) }, sch.class_weight);
        const row = el("div", null, { className: "row total" });
        row.append(el("span", st.full_name), el("small", `Class ${got.work} + Exam ${got.exam}`), el("b", `${got.total} ${gradeOf(sch.grades, got.total)}`)); box.append(row);
      });
      preview.append(box);
      if (zeros.length) { const d = el("div", null, { className: "secret" }); d.append(el("b", `${zeros.length} student(s) get zero for something:`), ...zeros.map(t => el("div", t))); preview.append(d); }
      preview.append(wide("Send to the principal", async () => {
        if (!confirm(zeros.length ? `${zeros.length} student(s) will get zero for missing work. Send anyway?` : "Send these totals to the principal?")) return;
        if (await run(db.rpc("submit_subject", { c: cls, sub, work: work.map(a => a.id), exam: final.id }))) refresh();
      }));
    }
  }
  if (m.pairs.has(teacherReports.last)) { pick.value = teacherReports.last; draw(); }

  // The class teacher writes the comment on each report.
  for (const k of classes.filter(k => k.class_teacher === uid)) {
    const f = card(`Teacher's feedback: ${k.name}`), reports = await get("reports"), inputs = [];
    f.append(el("small", "You are the class teacher. Write a short comment for each report."));
    enrolled(students).filter(x => x.class_id === k.id).forEach(st => {
      const old = reports.find(r => r.student_id === st.id && r.school_year === sch.school_year && r.term === sch.term);
      const note = el("textarea", null, { value: old?.feedback || "", maxLength: 300, rows: 2, disabled: !!old?.released_at });
      const row = field(st.full_name, note); row.classList.add("row"); f.append(row); inputs.push([st, note, old?.feedback || ""]);
    });
    boxed(f, "Search by name");
    f.append(wide("Save feedback", async () => {
      const changed = inputs.filter(([, n, was]) => !n.disabled && n.value.trim() !== was);
      if (!changed.length) return say("Nothing new to save.");
      for (const [st, n] of changed) if (!await run(db.rpc("set_feedback", { student: st.id, note: n.value }))) return;
      await refresh(); say("Saved.");
    }));
  }
}

// ----- The report card -----
async function reportData() {
  const [sch, students, classes, subjects, results, reports] = await Promise.all([schoolRow(), get("students"), get("classes"), get("subjects"), get("subject_results"), get("reports")]);
  return { sch, students, classes, subjects, results, reports };
}
async function showReport(d, student, year, term) {
  const rep = d.reports.find(r => r.student_id === student.id && r.school_year === year && r.term === term);
  const mineAll = d.results.filter(r => r.student_id === student.id && r.school_year === year && r.term <= term);
  // Each term keeps the split it was released with.
  const weightOf = t => d.reports.find(r => r.student_id === student.id && r.school_year === year && r.term === t)?.class_weight ?? d.sch.class_weight;
  const { data: days } = await db.from("attendance").select("*").eq("student_id", student.id);
  const inTerm = (days || []).filter(a => a.student_id === student.id && year === d.sch.school_year && term === d.sch.term && a.day >= d.sch.term_start && a.day <= d.sch.term_end);
  const box = el("dialog", null, { id: "receipt", className: "reportcard" }), head = el("div", null, { className: "rhead" }), info = el("dl"), acts = el("div", null, { className: "ractions" });
  if (d.sch.logo) head.append(el("img", null, { src: d.sch.logo, alt: "School logo" }));
  head.append(el("h2", "REPORT CARD"), el("b", me.schools.name));
  [["Student name", student.full_name], ["Class", name(d.classes, rep?.class_id || student.class_id)], ["School year", year], ["Teacher's name", rep?.teacher_name || "—"], ["Sheet no.", `${student.id.slice(0, 4).toUpperCase()}-${term}`]]
    .forEach(([k, v]) => info.append(el("dt", k), el("dd", v)));
  const table = el("table"), tr = (cells, tag = "td") => { const r = el("tr"); cells.forEach(x => r.append(el(tag, String(x)))); table.append(r); };
  tr(["Subjects", "1st term", "2nd term", "3rd term", "Total", "Obtained", "Grade"], "th");
  const score = (sub, t) => { const r = mineAll.find(x => x.subject_id === sub && x.term === t); return r ? weighted(r, weightOf(t)).total : null; };
  [...new Set(mineAll.map(r => r.subject_id))].map(id => [id, name(d.subjects, id)]).sort((a, b) => a[1].localeCompare(b[1])).forEach(([id, label]) => {
    const got = [1, 2, 3].map(t => score(id, t)), have = got.filter(x => x !== null), sum = Math.round(have.reduce((a, b) => a + b, 0) * 10) / 10;
    tr([label, ...got.map(x => x ?? ""), have.length * 100, sum, gradeOf(d.sch.grades, sum / have.length)]);
  });
  const avg = [1, 2, 3].map(t => { const x = mineAll.filter(r => r.term === t).map(r => weighted(r, weightOf(t)).total); return x.length ? Math.round(x.reduce((a, b) => a + b, 0) / x.length * 10) / 10 : null; });
  const summary = el("table", null, { className: "summary" });
  [["Term", "1st", "2nd", "3rd"], ["Average score", ...avg.map(x => x ?? "")], ["Average grade", ...avg.map(x => x === null ? "" : gradeOf(d.sch.grades, x))]]
    .forEach((cells, i) => { const r = el("tr"); cells.forEach((x, j) => r.append(el(i && j ? "td" : "th", String(x)))); summary.append(r); });
  const scroll = el("div", null, { className: "tablewrap" }), lines = el("div", null, { className: "rbody" });
  scroll.append(table);
  lines.append(el("small", `Grades: ${[...d.sch.grades].sort((a, b) => b[1] - a[1]).map(([g, from]) => `${g} from ${from}`).join(", ")}`), summary,
    el("b", "Teacher's feedback"), el("p", rep?.feedback || "—", { className: "feedback" }),
    el("p", `Total school days: ${inTerm.length || "—"}`), el("p", `Attendance: ${inTerm.length ? inTerm.filter(a => a.status !== "absent").length + " day(s) present" : "—"}`));
  acts.append(button("Print or save as PDF", () => print()), button("Close", () => box.close()));
  box.append(head, info, scroll, lines, acts);
  box.onclose = () => { box.remove(); document.body.classList.remove("printing"); };
  document.body.append(box); document.body.classList.add("printing"); box.showModal();
}

// ----- Parents and students -----
async function familyReports() {
  const d = await reportData(), c = card("Report cards");
  const released = d.reports.filter(r => r.released_at).sort((a, b) => b.school_year.localeCompare(a.school_year) || b.term - a.term);
  if (!released.length) c.append(el("small", "No report has been released yet."));
  released.forEach(r => {
    const st = d.students.find(x => x.id === r.student_id);
    if (st) line(c, `${st.full_name}: ${ordinal(r.term)} term, ${r.school_year}`, button("View report", () => showReport(d, st, r.school_year, r.term)));
  });
}

// ----- Principal: settings, review and release -----
function logoData(file) {
  return new Promise((done, fail) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 200 / Math.max(img.width, img.height)), cv = el("canvas", null, { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); done(cv.toDataURL("image/png"));
    };
    img.onerror = () => fail(new Error("that picture could not be read")); img.src = url;
  });
}
async function principalReports() {
  const [d, members, links] = await Promise.all([reportData(), get("members"), get("teacher_assignments")]), { sch } = d;
  const s = card("Report settings"), year = inputOf("text", sch.school_year, { placeholder: "e.g. 2026/2027" }), term = el("select");
  [1, 2, 3].forEach(t => term.append(el("option", `${ordinal(t)} term`, { value: t, selected: sch.term === t })));
  const from = inputOf("date", sch.term_start), to = inputOf("date", sch.term_end), weight = inputOf("number", sch.class_weight, { min: "0", max: "100" }), share = el("small");
  const showShare = () => share.textContent = `Class work ${weight.value}%, final exam ${100 - Number(weight.value)}%.`;
  weight.oninput = showShare; showShare();
  const grades = sch.grades.map(([g, at]) => [g, inputOf("number", at, { min: "0", max: "100" })]), scale = el("div", null, { className: "scale" });
  grades.forEach(([g, i]) => scale.append(field(`${g} from`, i)));
  let logo = null;
  const logoBox = dropZone("logo", "School logo, a PNG or JPG picture (optional)", { types: ["png", "jpg", "jpeg"], multiple: false, onPick: async file => {
    logo = null; if (file) try { logo = await logoData(file); } catch (e) { say(e.message); }
  } });
  s.append(field("School year", year), field("Term", term), field("Term starts", from), field("Term ends", to), field("Class work counts for (%)", weight), share, el("b", "Lowest score for each grade"), scale, logoBox,
    wide("Save settings", async () => {
      const w = Number(weight.value);
      if (!(w >= 0 && w <= 100 && Number.isInteger(w))) return say("The class work share must be a whole number from 0 to 100.");
      if (!year.value.trim() || !from.value || !to.value) return say("Fill in the school year and the term dates.");
      if (await run(db.rpc("set_report_settings", { s: school, year_: year.value, term_: Number(term.value), starts: from.value, ends: to.value, weight: w, bands: grades.map(([g, i]) => [g, Number(i.value)]), logo_: logo }))) refresh();
    }));
  const t = card("Class teachers"); t.append(el("small", "The class teacher writes the feedback and is named on the report."));
  d.classes.forEach(k => {
    const pick = el("select"); pick.setAttribute("aria-label", "Class teacher of " + k.name);
    pick.append(el("option", "No class teacher", { value: "" }), ...members.filter(m => m.role === "teacher" && m.active !== false).map(m => el("option", m.full_name, { value: m.user_id, selected: k.class_teacher === m.user_id })));
    pick.onchange = async () => { await run(db.rpc("set_class_teacher", { c: k.id, person: pick.value || null })); };
    const row = field(k.name, pick); row.classList.add("row"); t.append(row);
  });
  if (!sch.term) return;
  const c = card(`Review and release: ${ordinal(sch.term)} term, ${sch.school_year}`);
  c.append(el("p", "Each teacher sees only their own classes and subjects, so the full report is brought together here for you to check before families see it.", { className: "secret" }));
  const now = r => r.school_year === sch.school_year && r.term === sch.term;
  [...d.classes].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).forEach(k => {
    const pupils = enrolled(d.students).filter(x => x.class_id === k.id).sort((a, b) => a.full_name.localeCompare(b.full_name));
    if (!pupils.length) return;
    const results = d.results.filter(r => now(r) && r.class_id === k.id), out = d.reports.some(r => now(r) && r.class_id === k.id && r.released_at);
    const taught = [...new Set(links.filter(l => l.class_id === k.id).map(l => l.subject_id))], missing = taught.filter(id => !results.some(r => r.subject_id === id));
    const g = el("details", null, { className: "group", open: opened.has("rep|" + k.id) }), head = el("summary"), body = el("div");
    head.append(el("span", k.name), badge(out ? "Released" : missing.length ? `${missing.length} subject(s) not sent` : "Ready to check", out ? "good" : "wait"));
    head.onclick = () => setTimeout(() => g.open ? opened.add("rep|" + k.id) : opened.delete("rep|" + k.id));
    if (missing.length) body.append(el("small", "Waiting for: " + missing.map(id => name(d.subjects, id)).join(", ")));
    const box = el("div", null, { className: "scroll" });
    pupils.forEach(st => {
      const mineNow = results.filter(r => r.student_id === st.id), avg = mineNow.length ? Math.round(mineNow.reduce((a, r) => a + weighted(r, sch.class_weight).total, 0) / mineNow.length * 10) / 10 : null;
      line(box, st.full_name, el("small", avg === null ? "Nothing yet" : `${mineNow.length} subject(s), average ${avg}`), ...(mineNow.length ? [button("View", () => showReport(d, st, sch.school_year, sch.term))] : []));
    });
    body.append(box);
    if (results.length) body.append(out
      ? button("Take these reports back", async () => { if (confirm(`Hide the ${k.name} reports from families so they can be corrected?`) && await run(db.rpc("release_reports", { c: k.id, go: false }))) refresh(); })
      : wide(`Release ${k.name} reports`, async () => {
        const warn = missing.length ? `These subjects have not been sent: ${missing.map(id => name(d.subjects, id)).join(", ")}. ` : "";
        if (confirm(`${warn}Release the ${k.name} reports to parents and students?`) && await run(db.rpc("release_reports", { c: k.id, go: true }))) refresh();
      }));
    g.append(head, body); c.append(g);
  });
}
