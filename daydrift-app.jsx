import { useState, useEffect, useRef } from "react";

const STORAGE_KEY = "daydrift-v1";

const getToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const toKey = (date) =>
  date instanceof Date ? date.toISOString().split("T")[0] : date;

const fromKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const get14Days = () => {
  const days = [];
  const today = getToday();
  for (let i = -2; i <= 11; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    days.push(d);
  }
  return days;
};

const rollForward = (data, todayKey) => {
  const newDays = JSON.parse(JSON.stringify(data.days || {}));
  const today = fromKey(todayKey);
  if (!newDays[todayKey]) newDays[todayKey] = { todos: [], notes: "" };

  Object.keys(newDays).forEach((key) => {
    if (fromKey(key) >= today) return;
    const day = newDays[key];
    const incomplete = (day.todos || []).filter((t) => !t.done);
    const notes = (day.notes || "").trim();
    if (incomplete.length === 0 && !notes) return;

    const existing = new Set((newDays[todayKey].todos || []).map((t) => t.id));
    incomplete.forEach((todo) => {
      if (!existing.has(todo.id)) {
        newDays[todayKey].todos.push({ ...todo, rolledOver: true });
      }
    });
    if (notes) {
      const cur = (newDays[todayKey].notes || "").trim();
      if (!cur.includes(notes)) {
        newDays[todayKey].notes = cur ? `${cur}\n\n↩ ${notes}` : `↩ ${notes}`;
      }
    }
    newDays[key] = {
      ...day,
      todos: (day.todos || []).filter((t) => t.done),
      notes: "",
    };
  });

  return { ...data, days: newDays };
};

const seedData = () => {
  const today = getToday();
  const todayKey = toKey(today);
  const tmr = new Date(today); tmr.setDate(today.getDate() + 1);
  const tmr2 = new Date(today); tmr2.setDate(today.getDate() + 3);

  return {
    days: {
      [todayKey]: {
        todos: [
          { id: "t1", text: "Review quarterly report", done: false },
          { id: "t2", text: "Call dentist to reschedule", done: true },
          { id: "t3", text: "Pick up dry cleaning", done: false },
          { id: "t4", text: "Reply to Sarah's email re: timeline", done: false },
        ],
        notes: "Standup at 10am · Lunch with Marcus\nRemember to follow up on the proposal draft before EOD",
      },
      [toKey(tmr)]: {
        todos: [
          { id: "t5", text: "Submit expense report", done: false },
          { id: "t6", text: "Yoga class 7pm", done: false },
        ],
        notes: "",
      },
      [toKey(tmr2)]: {
        todos: [{ id: "t7", text: "Book flights for conference", done: false }],
        notes: "Mom's birthday – don't forget!",
      },
    },
    misc: [
      { id: "m1", text: "Coffee beans (dark roast)", done: false },
      { id: "m2", text: "AA batteries (8-pack)", done: false },
      { id: "m3", text: "Printer ink – black cartridge", done: true },
      { id: "m4", text: "Hand soap refill", done: false },
      { id: "m5", text: "New sponges", done: false },
    ],
    lastOpened: todayKey,
  };
};

const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export default function DayDrift() {
  const [data, setData] = useState(null);
  const [selectedKey, setSelectedKey] = useState(toKey(getToday()));
  const [newTodo, setNewTodo] = useState("");
  const [newMisc, setNewMisc] = useState("");
  const [notesDraft, setNotesDraft] = useState("");
  const [editingNotes, setEditingNotes] = useState(false);
  const [activeTab, setActiveTab] = useState("day");
  const [loaded, setLoaded] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [importDate, setImportDate] = useState(toKey(getToday()));
  const [importPreview, setImportPreview] = useState([]);
  const [importDone, setImportDone] = useState(false);
  const stripRef = useRef(null);
  const todayRef = useRef(null);

  const days14 = get14Days();
  const todayKey = toKey(getToday());

  useEffect(() => {
    async function load() {
      try {
        const result = await window.storage.get(STORAGE_KEY);
        if (result) {
          let stored = JSON.parse(result.value);
          if (stored.lastOpened !== todayKey) {
            stored = rollForward(stored, todayKey);
            stored.lastOpened = todayKey;
          }
          setData(stored);
        } else {
          setData(seedData());
        }
      } catch {
        setData(seedData());
      }
      setLoaded(true);
    }
    load();
  }, []);

  useEffect(() => {
    if (!loaded || !data) return;
    window.storage.set(STORAGE_KEY, JSON.stringify(data)).catch(() => {});
  }, [data, loaded]);

  useEffect(() => {
    if (todayRef.current && stripRef.current) {
      todayRef.current.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [loaded]);

  const currentDay = data?.days?.[selectedKey] || { todos: [], notes: "" };
  const todos = currentDay.todos || [];
  const incompleteTodos = todos.filter((t) => !t.done);
  const doneTodos = todos.filter((t) => t.done);

  const updateDay = (updater) => {
    setData((d) => {
      const day = d.days?.[selectedKey] || { todos: [], notes: "" };
      return { ...d, days: { ...d.days, [selectedKey]: updater(day) } };
    });
  };

  const addTodo = (e) => {
    e.preventDefault();
    if (!newTodo.trim()) return;
    updateDay((day) => ({
      ...day,
      todos: [...(day.todos || []), { id: Date.now().toString(), text: newTodo.trim(), done: false }],
    }));
    setNewTodo("");
  };

  const toggleTodo = (id) =>
    updateDay((day) => ({
      ...day,
      todos: day.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    }));

  const deleteTodo = (id) =>
    updateDay((day) => ({ ...day, todos: day.todos.filter((t) => t.id !== id) }));

  const saveNotes = () => {
    updateDay((day) => ({ ...day, notes: notesDraft }));
    setEditingNotes(false);
  };

  const startEditNotes = () => {
    setNotesDraft(currentDay.notes || "");
    setEditingNotes(true);
  };

  const addMisc = (e) => {
    e.preventDefault();
    if (!newMisc.trim()) return;
    setData((d) => ({
      ...d,
      misc: [...(d.misc || []), { id: Date.now().toString(), text: newMisc.trim(), done: false }],
    }));
    setNewMisc("");
  };

  const toggleMisc = (id) =>
    setData((d) => ({ ...d, misc: d.misc.map((m) => (m.id === id ? { ...m, done: !m.done } : m)) }));

  const deleteMisc = (id) =>
    setData((d) => ({ ...d, misc: d.misc.filter((m) => m.id !== id) }));

  const handleImportTextChange = (val) => {
    setImportText(val);
    setImportDone(false);
    const lines = val.split("\n").map(l => l.trim()).filter(Boolean);
    setImportPreview(lines);
  };

  const commitImport = () => {
    if (importPreview.length === 0) return;
    setData((d) => {
      const existing = d.days?.[importDate] || { todos: [], notes: "" };
      const newTodos = importPreview.map((text, i) => ({
        id: `imp-${Date.now()}-${i}`,
        text,
        done: false,
      }));
      return {
        ...d,
        days: {
          ...d.days,
          [importDate]: {
            ...existing,
            todos: [...(existing.todos || []), ...newTodos],
          },
        },
      };
    });
    setImportDone(true);
    setSelectedKey(importDate);
    setActiveTab("day");
    setTimeout(() => {
      setShowImport(false);
      setImportText("");
      setImportPreview([]);
      setImportDone(false);
    }, 900);
  };

  const getTodoCount = (key) => {
    const day = data?.days?.[key];
    if (!day) return 0;
    return (day.todos || []).filter((t) => !t.done).length;
  };

  const selDate = fromKey(selectedKey);
  const isToday = selectedKey === todayKey;
  const isPast = fromKey(selectedKey) < fromKey(todayKey);

  if (!data) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: "#FAF8F2", fontFamily: "'Playfair Display', serif", color: "#C86B3A", fontSize: "1.1rem", letterSpacing: "0.05em" }}>
        Loading your day…
      </div>
    );
  }

  const miscPending = (data.misc || []).filter((m) => !m.done).length;
  const miscDone = (data.misc || []).filter((m) => m.done).length;

  return (
    <div style={{ minHeight: "100vh", background: "#FAF8F2", fontFamily: "'DM Sans', sans-serif", color: "#1C1614" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=DM+Sans:wght@300;400;500;600&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::selection { background: #F2D9C8; }
        ::-webkit-scrollbar { height: 3px; width: 3px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #D8CBBF; border-radius: 10px; }

        .day-pill {
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          padding: 10px 14px;
          border-radius: 14px;
          cursor: pointer;
          transition: all 0.15s ease;
          position: relative;
          min-width: 58px;
        }
        .day-pill:hover { background: #F0E9DF; }
        .day-pill.today { background: #C86B3A; color: white; }
        .day-pill.selected:not(.today) { background: #EFE6DB; }
        .day-pill.past { opacity: 0.55; }
        .day-name { font-size: 10px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
        .day-num { font-family: 'Playfair Display', serif; font-size: 18px; font-weight: 600; line-height: 1; }
        .day-dot { width: 5px; height: 5px; border-radius: 50%; background: #C86B3A; }
        .day-pill.today .day-dot { background: rgba(255,255,255,0.7); }
        .day-dot-count {
          font-size: 9px;
          font-weight: 700;
          background: #C86B3A;
          color: white;
          border-radius: 99px;
          padding: 1px 5px;
          min-width: 16px;
          text-align: center;
        }
        .day-pill.today .day-dot-count { background: rgba(255,255,255,0.3); }

        .tab-btn {
          padding: 7px 18px;
          border-radius: 99px;
          border: none;
          background: transparent;
          color: #9A8A7E;
          font-family: 'DM Sans', sans-serif;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.15s;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .tab-btn.active { background: #1C1614; color: white; }
        .tab-btn:not(.active):hover { background: #EFE6DB; color: #1C1614; }

        .todo-item {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 10px 0;
          border-bottom: 1px solid #EEE7DE;
          group: "";
          animation: slideIn 0.2s ease;
        }
        .todo-item:last-child { border-bottom: none; }
        @keyframes slideIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }

        .check-btn {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          border: 2px solid #D8CBBF;
          background: none;
          cursor: pointer;
          flex-shrink: 0;
          margin-top: 1px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.15s;
        }
        .check-btn:hover { border-color: #C86B3A; }
        .check-btn.done { background: #C86B3A; border-color: #C86B3A; }
        .check-icon { color: white; font-size: 10px; }

        .todo-text {
          flex: 1;
          font-size: 14px;
          line-height: 1.45;
          color: #1C1614;
          transition: all 0.2s;
        }
        .todo-text.done { text-decoration: line-through; color: #B0A49A; }

        .rolled-badge {
          font-size: 9px;
          background: #F5EBE3;
          color: #C86B3A;
          border-radius: 4px;
          padding: 1px 5px;
          font-weight: 600;
          letter-spacing: 0.05em;
        }

        .del-btn {
          opacity: 0;
          border: none;
          background: none;
          color: #C0B4AC;
          cursor: pointer;
          font-size: 15px;
          padding: 0 2px;
          transition: all 0.15s;
          line-height: 1;
        }
        .todo-item:hover .del-btn { opacity: 1; }
        .del-btn:hover { color: #C86B3A; }

        .add-input {
          width: 100%;
          background: none;
          border: none;
          border-bottom: 2px solid #EEE7DE;
          padding: 10px 0;
          font-family: 'DM Sans', sans-serif;
          font-size: 14px;
          color: #1C1614;
          outline: none;
          transition: border-color 0.2s;
        }
        .add-input:focus { border-bottom-color: #C86B3A; }
        .add-input::placeholder { color: #C0B4AC; }

        .notes-area {
          width: 100%;
          background: none;
          border: none;
          font-family: 'DM Sans', sans-serif;
          font-size: 14px;
          color: #1C1614;
          outline: none;
          resize: none;
          line-height: 1.65;
          min-height: 100px;
        }
        .notes-area::placeholder { color: #C8B8AB; }

        .misc-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 0;
          border-bottom: 1px solid #EEE7DE;
        }
        .misc-item:last-child { border-bottom: none; }
        .misc-item:hover .del-btn { opacity: 1; }
        .check-btn.square { border-radius: 5px; }

        .save-btn {
          padding: 6px 16px;
          border-radius: 8px;
          background: #C86B3A;
          color: white;
          border: none;
          font-family: 'DM Sans', sans-serif;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
        }
        .save-btn:hover { background: #B55E30; }

        .section-card {
          background: white;
          border-radius: 18px;
          padding: 20px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.05), 0 0 0 1px rgba(0,0,0,0.04);
        }
      `}</style>

      {/* HEADER */}
      <div style={{ background: "white", borderBottom: "1px solid #EEE7DE", padding: "0 20px", position: "sticky", top: 0, zIndex: 10 }}>
        <div style={{ maxWidth: 640, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 0 12px" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
              <span style={{ fontFamily: "'Playfair Display', serif", fontSize: "22px", fontWeight: 600, color: "#1C1614", letterSpacing: "-0.02em" }}>
                DayDrift
              </span>
              <span style={{ fontSize: 11, color: "#9A8A7E", fontWeight: 500, letterSpacing: "0.06em", textTransform: "uppercase" }}>
                planner
              </span>
            </div>
            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 13, color: "#9A8A7E", fontStyle: "italic", display: "flex", alignItems: "center", gap: 10 }}>
              <button
                onClick={() => { setShowImport(true); setImportDate(toKey(getToday())); setImportText(""); setImportPreview([]); setImportDone(false); }}
                style={{ background: "#F2ECE4", border: "none", borderRadius: 8, padding: "6px 12px", fontSize: 12, color: "#C86B3A", fontFamily: "'DM Sans', sans-serif", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 5 }}
              >
                <span style={{ fontSize: 14 }}>⬆</span> Import
              </button>
              {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
            </div>
          </div>

          {/* DATE STRIP */}
          <div ref={stripRef} style={{ display: "flex", gap: 4, overflowX: "auto", paddingBottom: 14, scrollbarWidth: "thin" }}>
            {days14.map((d) => {
              const key = toKey(d);
              const isT = key === todayKey;
              const isSel = key === selectedKey;
              const isPt = d < fromKey(todayKey);
              const count = getTodoCount(key);
              const hasNotes = !!(data.days?.[key]?.notes);
              return (
                <div
                  key={key}
                  ref={isT ? todayRef : null}
                  className={`day-pill ${isT ? "today" : ""} ${isSel && !isT ? "selected" : ""} ${isPt && !isT ? "past" : ""}`}
                  onClick={() => { setSelectedKey(key); setEditingNotes(false); setActiveTab("day"); }}
                >
                  <span className="day-name" style={{ color: isT ? "rgba(255,255,255,0.8)" : "#9A8A7E" }}>
                    {DAYS_SHORT[d.getDay()]}
                  </span>
                  <span className="day-num">{d.getDate()}</span>
                  {count > 0 ? (
                    <span className="day-dot-count">{count}</span>
                  ) : hasNotes ? (
                    <div className="day-dot" />
                  ) : (
                    <div style={{ height: 5 }} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* MAIN */}
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "20px 20px 80px" }}>
        {/* DATE HEADING */}
        <div style={{ marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 28, fontWeight: 600, color: "#1C1614", letterSpacing: "-0.02em", lineHeight: 1 }}>
              {isToday ? "Today" : DAYS_SHORT[selDate.getDay()]}
              {!isToday && (
                <span style={{ fontFamily: "'Playfair Display', serif", fontStyle: "italic", fontWeight: 400, color: "#9A8A7E", marginLeft: 8, fontSize: 22 }}>
                  {MONTHS[selDate.getMonth()]} {selDate.getDate()}
                </span>
              )}
            </h1>
            {isToday && (
              <div style={{ fontFamily: "'Playfair Display', serif", fontStyle: "italic", fontSize: 14, color: "#9A8A7E", marginTop: 2 }}>
                {MONTHS[selDate.getMonth()]} {selDate.getDate()}, {selDate.getFullYear()}
              </div>
            )}
          </div>
          {incompleteTodos.length > 0 && (
            <div style={{ background: "#FFF3EC", borderRadius: 99, padding: "4px 12px", fontSize: 12, color: "#C86B3A", fontWeight: 600 }}>
              {incompleteTodos.length} left
            </div>
          )}
        </div>

        {/* TABS */}
        <div style={{ display: "flex", gap: 6, marginBottom: 20, background: "#F2ECE4", borderRadius: 12, padding: 4 }}>
          <button className={`tab-btn ${activeTab === "day" ? "active" : ""}`} onClick={() => setActiveTab("day")} style={{ flex: 1, justifyContent: "center" }}>
            <span>📋</span> Tasks & Notes
          </button>
          <button className={`tab-btn ${activeTab === "misc" ? "active" : ""}`} onClick={() => setActiveTab("misc")} style={{ flex: 1, justifyContent: "center" }}>
            <span>🛒</span> Supplies
            {miscPending > 0 && (
              <span style={{ background: "#C86B3A", color: "white", borderRadius: 99, fontSize: 10, padding: "1px 6px", marginLeft: 2 }}>
                {miscPending}
              </span>
            )}
          </button>
        </div>

        {activeTab === "day" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* TODOS */}
            <div className="section-card">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, fontWeight: 600, color: "#1C1614" }}>
                  Tasks
                </h2>
                {isPast && incompleteTodos.length === 0 && todos.length === 0 && (
                  <span style={{ fontSize: 11, color: "#B0A49A", fontStyle: "italic" }}>No tasks this day</span>
                )}
              </div>

              {/* Incomplete todos */}
              {incompleteTodos.length > 0 && (
                <div>
                  {incompleteTodos.map((todo) => (
                    <div className="todo-item" key={todo.id}>
                      <button className="check-btn" onClick={() => toggleTodo(todo.id)} />
                      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 3 }}>
                        <span className="todo-text">{todo.text}</span>
                        {todo.rolledOver && <span className="rolled-badge">↩ rolled over</span>}
                      </div>
                      <button className="del-btn" onClick={() => deleteTodo(todo.id)}>×</button>
                    </div>
                  ))}
                </div>
              )}

              {/* Done todos */}
              {doneTodos.length > 0 && (
                <div style={{ marginTop: incompleteTodos.length ? 10 : 0 }}>
                  {incompleteTodos.length > 0 && (
                    <div style={{ fontSize: 10, color: "#B0A49A", letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 600, marginBottom: 6 }}>
                      Done
                    </div>
                  )}
                  {doneTodos.map((todo) => (
                    <div className="todo-item" key={todo.id} style={{ opacity: 0.7 }}>
                      <button className="check-btn done" onClick={() => toggleTodo(todo.id)}>
                        <span className="check-icon">✓</span>
                      </button>
                      <span className="todo-text done">{todo.text}</span>
                      <button className="del-btn" onClick={() => deleteTodo(todo.id)}>×</button>
                    </div>
                  ))}
                </div>
              )}

              {/* Add todo */}
              <form onSubmit={addTodo} style={{ marginTop: todos.length > 0 ? 14 : 0 }}>
                <input
                  className="add-input"
                  value={newTodo}
                  onChange={(e) => setNewTodo(e.target.value)}
                  placeholder="+ Add a task…"
                />
              </form>
            </div>

            {/* NOTES */}
            <div className="section-card">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, fontWeight: 600, color: "#1C1614" }}>
                  Notes
                </h2>
                {!editingNotes ? (
                  <button
                    onClick={startEditNotes}
                    style={{ fontSize: 12, color: "#C86B3A", background: "none", border: "none", cursor: "pointer", fontWeight: 500 }}
                  >
                    {currentDay.notes ? "Edit" : "Add note"}
                  </button>
                ) : (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      onClick={() => setEditingNotes(false)}
                      style={{ fontSize: 12, color: "#9A8A7E", background: "none", border: "none", cursor: "pointer" }}
                    >
                      Cancel
                    </button>
                    <button className="save-btn" onClick={saveNotes}>Save</button>
                  </div>
                )}
              </div>

              {editingNotes ? (
                <textarea
                  className="notes-area"
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Jot down anything for this day…"
                  autoFocus
                  rows={5}
                />
              ) : currentDay.notes ? (
                <div
                  style={{ fontSize: 14, lineHeight: 1.65, color: "#4A3D35", whiteSpace: "pre-wrap", cursor: "text" }}
                  onClick={startEditNotes}
                >
                  {currentDay.notes}
                </div>
              ) : (
                <div
                  style={{ fontSize: 14, color: "#C8B8AB", fontStyle: "italic", cursor: "text" }}
                  onClick={startEditNotes}
                >
                  Nothing noted yet — tap to add…
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "misc" && (
          <div className="section-card">
            <div style={{ marginBottom: 16 }}>
              <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, fontWeight: 600, color: "#1C1614", marginBottom: 4 }}>
                Supplies & Shopping
              </h2>
              <p style={{ fontSize: 12, color: "#9A8A7E" }}>
                {miscPending} item{miscPending !== 1 ? "s" : ""} to get · {miscDone} picked up
              </p>
            </div>

            {(data.misc || []).filter((m) => !m.done).map((item) => (
              <div className="misc-item" key={item.id}>
                <button className="check-btn square" onClick={() => toggleMisc(item.id)} />
                <span style={{ flex: 1, fontSize: 14, color: "#1C1614" }}>{item.text}</span>
                <button className="del-btn" onClick={() => deleteMisc(item.id)}>×</button>
              </div>
            ))}

            {miscDone > 0 && (
              <>
                <div style={{ fontSize: 10, color: "#B0A49A", letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 600, margin: "12px 0 4px" }}>
                  Picked up
                </div>
                {(data.misc || []).filter((m) => m.done).map((item) => (
                  <div className="misc-item" key={item.id} style={{ opacity: 0.65 }}>
                    <button className="check-btn square done" onClick={() => toggleMisc(item.id)}>
                      <span className="check-icon">✓</span>
                    </button>
                    <span style={{ flex: 1, fontSize: 14, color: "#B0A49A", textDecoration: "line-through" }}>{item.text}</span>
                    <button className="del-btn" onClick={() => deleteMisc(item.id)}>×</button>
                  </div>
                ))}
              </>
            )}

            <form onSubmit={addMisc} style={{ marginTop: 14 }}>
              <input
                className="add-input"
                value={newMisc}
                onChange={(e) => setNewMisc(e.target.value)}
                placeholder="+ Add item or supply…"
              />
            </form>
          </div>
        )}
      </div>

      {/* IMPORT MODAL */}
      {showImport && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(28,22,20,0.45)", zIndex: 100, display: "flex", alignItems: "flex-end", justifyContent: "center", padding: "0 0 0 0" }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowImport(false); }}
        >
          <div style={{ background: "#FAF8F2", borderRadius: "24px 24px 0 0", width: "100%", maxWidth: 640, padding: 24, boxShadow: "0 -8px 40px rgba(0,0,0,0.15)", animation: "slideUp 0.25s ease" }}>
            <style>{`@keyframes slideUp { from { transform: translateY(60px); opacity: 0; } to { transform: none; opacity: 1; } }`}</style>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
              <div>
                <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 600, color: "#1C1614" }}>Bulk Import Tasks</h2>
                <p style={{ fontSize: 12, color: "#9A8A7E", marginTop: 3 }}>Paste one task per line — assign them all to a day</p>
              </div>
              <button onClick={() => setShowImport(false)} style={{ background: "#EEE7DE", border: "none", borderRadius: "50%", width: 32, height: 32, fontSize: 18, cursor: "pointer", color: "#9A8A7E", display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
            </div>

            {/* Date picker */}
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: "#9A8A7E", letterSpacing: "0.08em", textTransform: "uppercase", display: "block", marginBottom: 8 }}>
                Assign to date
              </label>
              <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }}>
                {get14Days().filter(d => fromKey(toKey(d)) >= fromKey(todayKey)).map((d) => {
                  const key = toKey(d);
                  const isT = key === todayKey;
                  const isSel = key === importDate;
                  return (
                    <button
                      key={key}
                      onClick={() => setImportDate(key)}
                      style={{
                        flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 2,
                        padding: "8px 12px", borderRadius: 12, border: "none", cursor: "pointer",
                        background: isSel ? "#C86B3A" : "#F2ECE4",
                        color: isSel ? "white" : "#1C1614",
                        transition: "all 0.15s",
                      }}
                    >
                      <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.7 }}>
                        {isT ? "Today" : DAYS_SHORT[d.getDay()]}
                      </span>
                      <span style={{ fontFamily: "'Playfair Display', serif", fontSize: 16, fontWeight: 600 }}>{d.getDate()}</span>
                      <span style={{ fontSize: 9, opacity: 0.6 }}>{MONTHS[d.getMonth()]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Paste area */}
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: "#9A8A7E", letterSpacing: "0.08em", textTransform: "uppercase", display: "block", marginBottom: 8 }}>
                Paste tasks (one per line)
              </label>
              <textarea
                value={importText}
                onChange={(e) => handleImportTextChange(e.target.value)}
                placeholder={"Review quarterly report\nCall dentist\nPick up dry cleaning\nReply to Sarah's email"}
                autoFocus
                rows={6}
                style={{
                  width: "100%", background: "white", border: "1px solid #EEE7DE", borderRadius: 12,
                  padding: "12px 14px", fontFamily: "'DM Sans', sans-serif", fontSize: 14,
                  color: "#1C1614", outline: "none", resize: "none", lineHeight: 1.6,
                  boxSizing: "border-box",
                }}
                onFocus={(e) => { e.target.style.borderColor = "#C86B3A"; }}
                onBlur={(e) => { e.target.style.borderColor = "#EEE7DE"; }}
              />
            </div>

            {/* Preview */}
            {importPreview.length > 0 && (
              <div style={{ marginBottom: 16, background: "white", borderRadius: 12, padding: "12px 14px", border: "1px solid #EEE7DE" }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "#9A8A7E", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8 }}>
                  Preview — {importPreview.length} task{importPreview.length !== 1 ? "s" : ""} →&nbsp;
                  <span style={{ color: "#C86B3A" }}>
                    {importDate === todayKey ? "Today" : `${DAYS_SHORT[fromKey(importDate).getDay()]} ${MONTHS[fromKey(importDate).getMonth()]} ${fromKey(importDate).getDate()}`}
                  </span>
                </div>
                {importPreview.map((t, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", borderBottom: i < importPreview.length - 1 ? "1px solid #F2ECE4" : "none" }}>
                    <div style={{ width: 18, height: 18, borderRadius: "50%", border: "2px solid #D8CBBF", flexShrink: 0 }} />
                    <span style={{ fontSize: 13, color: "#4A3D35" }}>{t}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Import button */}
            <button
              onClick={commitImport}
              disabled={importPreview.length === 0}
              style={{
                width: "100%", padding: "14px", borderRadius: 14, border: "none",
                background: importDone ? "#6CAF7A" : importPreview.length > 0 ? "#C86B3A" : "#EEE7DE",
                color: importPreview.length > 0 || importDone ? "white" : "#B0A49A",
                fontFamily: "'DM Sans', sans-serif", fontSize: 15, fontWeight: 600,
                cursor: importPreview.length > 0 ? "pointer" : "default",
                transition: "all 0.2s",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              }}
            >
              {importDone ? (
                <><span>✓</span> {importPreview.length} tasks added!</>
              ) : (
                <>{importPreview.length > 0 ? `Add ${importPreview.length} task${importPreview.length !== 1 ? "s" : ""}` : "Paste tasks above to import"}</>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ROLL-FORWARD LEGEND */}
      <div style={{ position: "fixed", bottom: 20, right: 20, background: "white", borderRadius: 12, padding: "8px 14px", boxShadow: "0 2px 12px rgba(0,0,0,0.1)", fontSize: 11, color: "#9A8A7E", display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ background: "#F5EBE3", color: "#C86B3A", borderRadius: 4, padding: "1px 5px", fontSize: 9, fontWeight: 700 }}>↩</span>
        Incomplete tasks roll forward daily
      </div>
    </div>
  );
}
