// The database hands out at most 1000 rows per request. This asks again until it has them all,
// so that no list or total in the app is silently cut short.
const ROW_ORDER = { members: "school_id,user_id", guardians: "parent_id,student_id", student_records: "student_id", attendance: "student_id,day",
  attempts: "assessment_id,student_id", marks: "assessment_id,student_id", answer_keys: "question_id", subject_results: "student_id,subject_id,school_year,term",
  reports: "student_id,school_year,term", "rpc/student_contacts": "student_id,parent_name" };
async function allRows(input, init = {}) {
  const url = new URL(input), table = url.pathname.split("/rest/v1/")[1], asked = url.searchParams;
  const list = table && ((init.method || "GET") === "GET" || table === "rpc/student_contacts");
  // Requests for one row, or for a chosen number of rows, go through as they are.
  if (!list || asked.has("limit") || asked.has("offset") || (new Headers(init.headers).get("Accept") || "").includes("pgrst.object")) return fetch(input, init);
  // Pages only join up properly when the rows come in a fixed order.
  const have = asked.get("order") ? asked.get("order").split(",") : [];
  const more = (ROW_ORDER[table] || "id").split(",").filter(k => !have.some(o => o.split(".")[0] === k));
  asked.set("order", [...have, ...more].join(","));
  const rows = [];
  for (;;) {
    asked.set("offset", rows.length); asked.set("limit", 1000);
    const reply = await fetch(url.toString(), init);
    if (!reply.ok) return reply;
    const part = await reply.json();
    rows.push(...part);
    if (part.length < 1000) return new Response(JSON.stringify(rows), { status: 200, headers: { "Content-Type": "application/json" } });
  }
}
