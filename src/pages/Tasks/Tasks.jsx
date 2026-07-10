import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../../firebase";
import "./Tasks.css";
import sprout from "../../assets/images/sprout.png";

const DAYS = [
  { short: "MON", num: 11 },
  { short: "TUE", num: 12 },
  { short: "WED", num: 13 },
  { short: "THU", num: 14 },
  { short: "FRI", num: 15 },
];

// ── Priority → colour mapping ──
const PRIORITY_COLOR = { Low: "low", Medium: "medium", High: "high" };

// ── Category → colour mapping ──
const CATEGORY_COLOR = {
  General: "general",
  Study: "study",
  Work: "work",
  Personal: "personal",
  Health: "health",
};

function Tasks() {
  const navigate = useNavigate();
  const [activeDay, setActiveDay] = useState(13);
  const [activeTab, setActiveTab] = useState("all");
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  // ── Add-Task form state ──
  const [showForm, setShowForm] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formPriority, setFormPriority] = useState("Medium");
  const [formCategory, setFormCategory] = useState("General");
  const [formDueDate, setFormDueDate] = useState("");
  const [formError, setFormError] = useState("");

  // ── Helper: get the tasks collection path for the current user ──
  function userTasksCollection() {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("No authenticated user found.");
    return collection(db, "users", uid, "tasks");
  }

  // ── Helper: get a reference to a specific task document for the current user ──
  function userTaskDoc(taskId) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("No authenticated user found.");
    return doc(db, "users", uid, "tasks", taskId);
  }

  // ── Load tasks from Firestore on mount ──
  useEffect(() => {
    loadTasks();
  }, []);

  // ── Fetch all tasks belonging to the current user ──
  async function loadTasks() {
    try {
      setLoading(true);
      const snapshot = await getDocs(userTasksCollection());
      const fetched = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setTasks(fetched);
    } catch (err) {
      console.error("Failed to load tasks:", err);
    } finally {
      setLoading(false);
    }
  }

  // ── Add a new task to the current user's sub-collection ──
  async function addTask(taskData) {
    try {
      const docRef = await addDoc(userTasksCollection(), {
        ...taskData,
        completed: false,
      });
      setTasks((prev) => [
        ...prev,
        { id: docRef.id, ...taskData, completed: false },
      ]);
    } catch (err) {
      console.error("Failed to add task:", err);
    }
  }

  // ── Helper: get a reference to the user's root document ──
  function userDoc() {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("No authenticated user found.");
    return doc(db, "users", uid);
  }

  // ── Toggle completed state, award XP only on first completion ──
  // Rules:
  //   • Completing a task (false → true) that has NOT yet had xpAwarded:true
  //     → reads current XP from users/{uid}, adds task.xp, writes back,
  //       then marks the task document with xpAwarded:true so it can never
  //       be awarded again, even if the user unchecks and re-checks.
  //   • Un-completing a task (true → false) never removes XP.
  async function toggleTask(id, currentCompleted) {
    try {
      // Find the task in local state so we know its xp and xpAwarded values
      const task = tasks.find((t) => t.id === id);
      if (!task) return;

      const newCompleted = !currentCompleted;

      // Build the update payload for the task document
      const taskUpdate = { completed: newCompleted };

      // Only award XP when marking as complete for the first time
      if (newCompleted && !task.xpAwarded) {
        // 1. Read the user's current XP from users/{uid}
        const userSnap = await getDoc(userDoc());
        const currentXp = userSnap.exists() ? (userSnap.data().xp ?? 0) : 0;
        const earnedXp = task.xp ?? 0;
        const newXp = currentXp + earnedXp;

        // 2. Write the updated XP back to users/{uid}
        await updateDoc(userDoc(), { xp: newXp });

        // 3. Mark the task as having had its XP awarded (permanent guard)
        taskUpdate.xpAwarded = true;
      }

      // 4. Update the task's completed (and optionally xpAwarded) field
      await updateDoc(userTaskDoc(id), taskUpdate);

      // 5. Sync local state
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, completed: newCompleted, xpAwarded: taskUpdate.xpAwarded ?? t.xpAwarded }
            : t
        )
      );
    } catch (err) {
      console.error("Failed to update task:", err);
    }
  }

  // ── Delete a task from the current user's sub-collection ──
  async function deleteTask(id) {
    try {
      await deleteDoc(userTaskDoc(id));
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error("Failed to delete task:", err);
    }
  }

  // ── FAB: open the Add Task form ──
  function handleFabClick() {
    setFormTitle("");
    setFormPriority("Medium");
    setFormCategory("General");
    setFormDueDate("");
    setFormError("");
    setShowForm(true);
  }

  // ── Form: save a new task to Firestore ──
  async function handleFormSave() {
    const trimmedTitle = formTitle.trim();
    if (!trimmedTitle) {
      setFormError("Task title cannot be empty.");
      return;
    }

    // Build due label from the date input
    let dueLabel = "No due date";
    if (formDueDate) {
      const [year, month, day] = formDueDate.split("-");
      dueLabel = `${parseInt(day)} ${new Date(formDueDate).toLocaleString("default", { month: "short" })} ${year}`;
    }

    const taskData = {
      title: trimmedTitle,
      priority: formPriority.toUpperCase(),
      priorityColor: PRIORITY_COLOR[formPriority],
      category: formCategory.toUpperCase(),
      categoryColor: CATEGORY_COLOR[formCategory],
      dueLabel,
      dueType: "date",
      xp: 25,
      completed: false,
      createdAt: serverTimestamp(),
    };

    try {
      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error("No authenticated user found.");
      await addDoc(collection(db, "users", uid, "tasks"), taskData);
      setShowForm(false);
      await loadTasks();
    } catch (err) {
      console.error("Failed to save task:", err);
      setFormError("Failed to save. Please try again.");
    }
  }

  // ── Form: close without saving ──
  function handleFormCancel() {
    setShowForm(false);
  }

  const filteredTasks = tasks.filter((t) => {
    if (activeTab === "pending") return !t.completed;
    if (activeTab === "completed") return t.completed;
    return true;
  });

  return (
    <div className="tasks-screen">
      {/* ── Top Bar ── */}
      <header className="tasks-topbar">
        <div className="tasks-topbar-logo">
          <div className="tasks-logo-icon">🌿</div>
          <span className="tasks-logo-text">Bloom</span>
        </div>

      </header>

      {/* ── Calendar Strip ── */}
      <section className="tasks-calendar-section">
        <div className="tasks-month-row">
          <span className="tasks-month-label">July</span>
          <div className="tasks-month-nav">
            <button className="tasks-nav-arrow">&#8249;</button>
            <button className="tasks-nav-arrow">&#8250;</button>
          </div>
        </div>
        <div className="tasks-day-strip">
          {DAYS.map((d) => (
            <button
              key={d.num}
              className={`tasks-day-btn${activeDay === d.num ? " active" : ""}`}
              onClick={() => setActiveDay(d.num)}
            >
              <span className="tasks-day-short">{d.short}</span>
              <span className="tasks-day-num">{d.num}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ── Filter Tabs ── */}
      <div className="tasks-tabs">
        {["all", "pending", "completed"].map((tab) => (
          <button
            key={tab}
            className={`tasks-tab-btn${activeTab === tab ? " active" : ""}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* ── Task Cards ── */}
      <div className="tasks-list">
        {loading ? (
          <p style={{ textAlign: "center", color: "#888", padding: "1rem" }}>
            Loading tasks…
          </p>
        ) : filteredTasks.length === 0 ? (
          /* ── Empty State ── */
          <div className="tasks-quote-block">
            <img src={sprout} alt="Sprout mascot" className="tasks-sprout-img" />
            <p className="tasks-quote-text">
              No tasks yet. Tap + to create your first task.
            </p>
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className={`tasks-card${task.completed ? " completed" : ""}`}
            >
              <div className="tasks-card-top">
                <button
                  className={`tasks-checkbox${task.completed ? " checked" : ""}`}
                  onClick={() => toggleTask(task.id, task.completed)}
                  aria-label={`Mark ${task.title} as ${task.completed ? "incomplete" : "complete"}`}
                >
                  {task.completed && (
                    <svg
                      width="11"
                      height="9"
                      viewBox="0 0 11 9"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-hidden="true"
                    >
                      <path
                        d="M1 4L4 7L10 1"
                        stroke="#ffffff"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </button>

                <div className="tasks-card-info">
                  <span className="tasks-card-title">{task.title}</span>
                  <div className="tasks-card-meta">
                    <span className={`tasks-priority-dot ${task.priorityColor}`}></span>
                    <span className={`tasks-priority-label ${task.priorityColor}`}>
                      {task.priority}
                    </span>
                    <span className={`tasks-category-tag ${task.categoryColor}`}>
                      {task.category}
                    </span>
                    <span className="tasks-due-label">
                      {task.dueType === "time" && (
                        <span className="tasks-due-icon">⏱</span>
                      )}
                      {task.dueType === "habit" && (
                        <span className="tasks-due-icon">📅</span>
                      )}
                      {task.dueType === "date" && (
                        <span className="tasks-due-icon">📅</span>
                      )}
                      {task.dueLabel}
                    </span>
                  </div>
                </div>

                <div className="tasks-card-right">
                  <div className="tasks-xp-badge">
                    <span className="tasks-xp-icon">🏅</span>
                    <span className="tasks-xp-text">+{task.xp} XP</span>
                  </div>
                  <button
                    className="tasks-delete-btn"
                    onClick={() => deleteTask(task.id)}
                    aria-label={`Delete ${task.title}`}
                  >
                    🗑
                  </button>
                </div>
              </div>

              {task.subtasks && (
                <div className="tasks-subtask-row">
                  <div className="tasks-subtask-bar-track">
                    <div
                      className="tasks-subtask-bar-fill"
                      style={{
                        width: `${(task.subtasks.done / task.subtasks.total) * 100}%`,
                      }}
                    ></div>
                  </div>
                  <span className="tasks-subtask-label">
                    {task.subtasks.done}/{task.subtasks.total} subtasks
                  </span>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* ── Motivational Quote + Sprout (shown when tasks exist) ── */}
      {!loading && filteredTasks.length > 0 && (
        <div className="tasks-quote-block">
          <img src={sprout} alt="Sprout mascot" className="tasks-sprout-img" />
          <p className="tasks-quote-text">
            "Focus on the process, and the growth will follow. Every small step
            counts toward a lush garden."
          </p>
        </div>
      )}

      {/* ── Add Task Form (overlay) ── */}
      {showForm && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(37,55,70,0.45)",
            zIndex: 300,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onClick={(e) => { if (e.target === e.currentTarget) handleFormCancel(); }}
        >
          <div
            className="tasks-card"
            style={{
              width: "100%",
              maxWidth: 390,
              borderRadius: 24,
              padding: "24px 20px 24px",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 800, color: "#253746", marginBottom: 2 }}>
              Add Task
            </h2>

            {/* Task Title */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: "#667085", textTransform: "uppercase", letterSpacing: 0.5 }}>
                Task Title
              </label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => { setFormTitle(e.target.value); setFormError(""); }}
                placeholder="Enter task title…"
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  borderRadius: 12,
                  border: formError ? "1.5px solid #f04438" : "1.5px solid #e4eaf0",
                  fontSize: 14,
                  color: "#253746",
                  background: "#f8fafc",
                  outline: "none",
                }}
              />
              {formError && (
                <span style={{ fontSize: 12, color: "#f04438" }}>{formError}</span>
              )}
            </div>

            {/* Priority */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: "#667085", textTransform: "uppercase", letterSpacing: 0.5 }}>
                Priority
              </label>
              <select
                value={formPriority}
                onChange={(e) => setFormPriority(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  borderRadius: 12,
                  border: "1.5px solid #e4eaf0",
                  fontSize: 14,
                  color: "#253746",
                  background: "#f8fafc",
                  outline: "none",
                }}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>

            {/* Category */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: "#667085", textTransform: "uppercase", letterSpacing: 0.5 }}>
                Category
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  borderRadius: 12,
                  border: "1.5px solid #e4eaf0",
                  fontSize: 14,
                  color: "#253746",
                  background: "#f8fafc",
                  outline: "none",
                }}
              >
                <option value="General">General</option>
                <option value="Study">Study</option>
                <option value="Work">Work</option>
                <option value="Personal">Personal</option>
                <option value="Health">Health</option>
              </select>
            </div>

            {/* Due Date */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: "#667085", textTransform: "uppercase", letterSpacing: 0.5 }}>
                Due Date
              </label>
              <input
                type="date"
                value={formDueDate}
                onChange={(e) => setFormDueDate(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  borderRadius: 12,
                  border: "1.5px solid #e4eaf0",
                  fontSize: 14,
                  color: "#253746",
                  background: "#f8fafc",
                  outline: "none",
                }}
              />
            </div>

            {/* Action buttons */}
            <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
              <button
                className="tasks-tab-btn"
                onClick={handleFormCancel}
                style={{ flex: 1, padding: "12px 0", fontSize: 14 }}
              >
                Cancel
              </button>
              <button
                className="tasks-tab-btn active"
                onClick={handleFormSave}
                style={{ flex: 1, padding: "12px 0", fontSize: 14 }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── FAB ── */}
      <button className="tasks-fab" aria-label="Add task" onClick={handleFabClick}>
        <span className="tasks-fab-icon">+</span>
      </button>

      {/* ── Bottom Navigation ── */}
      <nav className="tasks-bottom-nav">
        <button className="tasks-nav-item" onClick={() => navigate("/dashboard")}>
          <span className="tasks-nav-icon">🏠</span>
          <span className="tasks-nav-label">HOME</span>
        </button>
        <button className="tasks-nav-item active">
          <span className="tasks-nav-icon-wrap">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="11" fill="#2e6b58" />
              <path
                d="M7.5 12.5l3 3 6-6"
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="tasks-nav-label active-label">TASKS</span>
        </button>
        <button className="tasks-nav-item" onClick={() => navigate("/focus")}>
          <span className="tasks-nav-icon">⏱</span>
          <span className="tasks-nav-label">FOCUS</span>
        </button>
        <button className="tasks-nav-item" onClick={() => navigate("/rewards")}>
          <span className="tasks-nav-icon">🎁</span>
          <span className="tasks-nav-label">REWARDS</span>
        </button>
        <button className="tasks-nav-item" onClick={() => navigate("/profile")}>
          <span className="tasks-nav-icon">👤</span>
          <span className="tasks-nav-label">PROFILE</span>
        </button>
      </nav>
    </div>
  );
}

export default Tasks;
