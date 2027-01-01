// Secretary's work: admissions, student records, admission letters and fee reminders. Uses the helpers in app.html.
const longDate = d => d ? new Date(d.slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "";
const recordFields = [["admission_no", "Admission number", "text"], ["admitted_on", "Date admitted", "date"], ["date_of_birth", "Date of birth", "date"], ["gender", "Gender", ["Male", "Female"]],
  ["address", "Home address", "text"], ["previous_school", "Previous school", "text"], ["guardian_name", "Parent or guardian", "text"], ["guardian_phone", "Parent's phone", "tel"]];
function recordInputs(box, old = {}) {
  const inputs = recordFields.map(([key, label, type]) => {
    let i;
    if (Array.isArray(type)) { i = el("select"); i.append(el("option", "Choose", { value: "" }), ...type.map(t => el("option", t, { value: t, selected: old[key] === t }))); }
    else i = el("input", null, { type, value: old[key] ?? "" });
    box.append(field(label, i)); return [key, i];
  });
  return () => Object.fromEntries(inputs.map(([k, i]) => [k, i.value.trim()]));
}

// One or more letters, each on its own printed page.
async function showLetters(letters) {
  const sch = await schoolRow(), box = el("dialog", null, { id: "receipt", className: "letters" }), acts = el("div", null, { className: "ractions" });
  letters.forEach(({ title, paragraphs, signer }) => {
    const page = el("div", null, { className: "letter" }), head = el("div", null, { className: "rhead" });
    if (sch.logo) head.append(el("img", null, { src: sch.logo, alt: "School logo" }));
    head.append(el("h2", me.schools.name));
    const body = el("div", null, { className: "rbody" });
    body.append(el("small", longDate(new Date().toISOString())), el("b", title), ...paragraphs.map(t => el("p", t)), el("p", "Yours faithfully,"), el("p", "______________________"), el("p", signer));
    page.append(head, body); box.append(page);
  });
  acts.append(button("Print or save as PDF", () => print()), button("Close", () => box.close()));
  box.append(acts);
  box.onclose = () => { box.remove(); document.body.classList.remove("printing"); };
  document.body.append(box); document.body.classList.add("printing"); box.showModal();
}
const admissionLetter = (st, rec, cls) => ({ title: `Admission of ${st.full_name}`, signer: "Head of School", paragraphs: [
  `Dear ${rec?.guardian_name || "Parent or Guardian"},`,
  `We are pleased to confirm that ${st.full_name} has been admitted to ${cls} at ${me.schools.name}${rec?.admitted_on ? ` with effect from ${longDate(rec.admitted_on)}` : ""}.`,
  ...(rec?.admission_no ? [`Admission number: ${rec.admission_no}.`] : []),
  "Please keep this letter and quote the admission number whenever you write to the school.",
  "We look forward to working with you."] });
const reminderLetter = (st, bills, cls, rec) => ({ title: `School fees reminder: ${st.full_name}, ${cls}`, signer: "Accountant / Secretary", paragraphs: [
  `Dear ${rec?.guardian_name || "Parent or Guardian"},`,
  "Our records show that the following fees are still to be paid:",
  ...bills.map(b => `${b.item}: ${money(b.balance)}${b.due_on ? `, due ${longDate(b.due_on)}` : ""}`),
  `Total: ${money(bills.reduce((t, b) => t + Number(b.balance), 0))}`,
  "Kindly make payment at the school office or in the parent portal. If you have paid recently, please bring your receipt so that we can check. Thank you."] });

async function recordsTab() {
  const [students, classes, records] = await Promise.all([get("students"), get("classes"), get("student_records")]);
  const recordOf = id => records.find(r => r.student_id === id), cls = x => name(classes, x.class_id);
  const a = card("Admit a new student"), full = el("input", null, { type: "text", autocomplete: "off" }), pick = el("select"), box = el("div");
  pick.append(el("option", "Choose class", { value: "" }), ...classes.map(k => el("option", k.name, { value: k.id })));
  a.append(field("Student's full name", full), field("Class", pick), box);
  const read = recordInputs(box, { admitted_on: new Date().toISOString().slice(0, 10) });
  a.append(wide("Admit student", async () => {
    if (!full.value.trim() || !pick.value) return say("Give the student's name and class.");
    if (await run(db.rpc("admit_student", { s: school, student_name: full.value, class: pick.value, d: read() }))) refresh();
  }));
  a.append(el("small", "Logins for parents and students are still created by the principal under People."));

  const c = card("Student records");
  folded(c, [...enrolled(students)].sort((x, y) => x.full_name.localeCompare(y.full_name)), cls, x => `${x.length} student(s)`, st => {
    const rec = recordOf(st.id);
    return fileRow(c, st.full_name, rec?.admission_no ? `Admission no. ${rec.admission_no}` : "",
      button(rec ? "Open record" : "Add record", () => editRecord(st, rec)),
      button("Admission letter", () => showLetters([admissionLetter(st, rec, cls(st))])));
  });
}
function editRecord(st, rec) {
  const box = el("dialog", null, { className: "editor" }), form_ = el("div"), acts = el("div", null, { className: "ractions" });
  box.append(el("h2", st.full_name), form_);
  const read = recordInputs(form_, rec);
  acts.append(button("Save", async () => { if (await run(db.rpc("save_record", { student: st.id, d: read() }))) { box.close(); refresh(); } }), button("Close", () => box.close()));
  box.append(acts); box.onclose = () => box.remove(); document.body.append(box); box.showModal();
}

async function lettersTab() {
  const [students, classes, { balances }, records] = await Promise.all([get("students"), get("classes"), fees(), get("student_records")]);
  const c = card("Fee reminder letters");
  const owing = st => balances.filter(b => b.student_id === st.id && Number(b.balance) > 0);
  const debtors = enrolled(students).filter(st => owing(st).length).sort((x, y) => x.full_name.localeCompare(y.full_name));
  if (!debtors.length) return c.append(el("small", "Nobody owes any fees."));
  const letter = st => reminderLetter(st, owing(st), name(classes, st.class_id), records.find(r => r.student_id === st.id));
  const which = el("select"); which.setAttribute("aria-label", "Class");
  which.append(el("option", "Every class", { value: "" }), ...classes.map(k => el("option", k.name, { value: k.id })));
  c.append(which, wide("Print all reminders", () => {
    const list_ = debtors.filter(st => !which.value || st.class_id === which.value);
    if (!list_.length) return say("Nobody in that class owes anything.");
    showLetters(list_.map(letter));
  }));
  folded(c, debtors, st => name(classes, st.class_id), x => `${x.length} owing`, st =>
    line(c, `${st.full_name}: ${money(owing(st).reduce((t, b) => t + Number(b.balance), 0))}`, button("Letter", () => showLetters([letter(st)]))).parentElement);
}
