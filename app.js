// ════════════════════════════════════════════════
// CONFIGURACIÓN
// ════════════════════════════════════════════════
const API_BASE_URL = "https://parcial2-19328.azurewebsites.net";

// ════════════════════════════════════════════════
// ESTADO GLOBAL
// ════════════════════════════════════════════════
let allPatients = [];
let editingId   = null;
let deletingId  = null;

// ════════════════════════════════════════════════
// INICIALIZACIÓN
// ════════════════════════════════════════════════
document.addEventListener("DOMContentLoaded", loadPatients);

// ════════════════════════════════════════════════
// GET /api/Pacientes  →  cargar lista completa
// ════════════════════════════════════════════════
async function loadPatients() {
  showLoading(true);
  try {
    const res  = await fetch(`${API_BASE_URL}/api/Pacientes`);
    const body = await res.json();
    if (!res.ok) throw new ApiError(res.status, body);

    // Si la API devuelve el array dentro de una propiedad ajusta aquí:
    // ej: allPatients = body.data;
    allPatients = Array.isArray(body) ? body : body.data ?? [];

    renderPatients(allPatients);
  } catch (err) {
    handleGlobalError(err, "No se pudo cargar la lista de pacientes.");
  } finally {
    showLoading(false);
  }
}

// ════════════════════════════════════════════════
// RENDERIZAR CARDS
// ════════════════════════════════════════════════
function renderPatients(list) {
  const grid  = document.getElementById("patientsGrid");
  const empty = document.getElementById("emptyState");
  grid.innerHTML = "";

  if (list.length === 0) {
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");
  list.forEach(p => grid.appendChild(buildCard(p)));
}

function buildCard(p) {
  const sev      = Number(p.nivelGravedad);
  const sevMap   = { 1: "Muy Leve", 2: "Leve", 3: "Moderado", 4: "Grave", 5: "Crítico" };
  const sevColor = getComputedStyle(document.documentElement)
                     .getPropertyValue(`--sev-${sev}`).trim() || "#64748b";

  const statusClass = {
    "Atendido": "atendido",
    "En espera": "en-espera",
    "Derivado":  "derivado",
  }[p.estado] || "en-espera";

  const fecha = p.fechaIngreso
    ? new Date(p.fechaIngreso).toLocaleString("es-GT", { dateStyle: "medium", timeStyle: "short" })
    : "–";

  const card = document.createElement("article");
  card.className = "patient-card";
  card.dataset.severity = sev;
  card.innerHTML = `
    <div class="card-header">
      <div>
        <div class="card-id">${esc(p.idPaciente)}</div>
        <div class="card-name">${esc(p.nombrePaciente)}</div>
      </div>
      <span class="badge-status ${statusClass}">${esc(p.estado)}</span>
    </div>
    <div class="card-body">
      <div class="card-field">
        <span class="card-label">Gravedad</span>
        <span class="card-value severity-badge">
          <span class="severity-dot" style="background:${sevColor}"></span>
          ${sev} – ${sevMap[sev] ?? "?"}
        </span>
      </div>
      <div class="card-field">
        <span class="card-label">Carnet Médico</span>
        <span class="card-value">${esc(p.carnetMedico)}</span>
      </div>
      <div class="card-field" style="grid-column:1/-1">
        <span class="card-label">Fecha de Ingreso</span>
        <span class="card-value">${fecha}</span>
      </div>
    </div>
    <div class="card-footer">
      <button class="btn-icon btn-edit"   onclick="openModal('${esc(p.idPaciente)}')">✏ Editar</button>
      <button class="btn-icon btn-delete" onclick="openDeleteModal('${esc(p.idPaciente)}', '${esc(p.nombrePaciente)}')">🗑 Eliminar</button>
    </div>
  `;
  return card;
}

// ════════════════════════════════════════════════
// FILTROS (lado cliente)
// ════════════════════════════════════════════════
function filterPatients() {
  const search   = document.getElementById("searchInput").value.toLowerCase();
  const status   = document.getElementById("statusFilter").value;
  const severity = document.getElementById("severityFilter").value;

  const filtered = allPatients.filter(p => {
    const matchSearch   = !search   || p.nombrePaciente.toLowerCase().includes(search) || p.idPaciente.toLowerCase().includes(search);
    const matchStatus   = !status   || p.estado === status;
    const matchSeverity = !severity || String(p.nivelGravedad) === severity;
    return matchSearch && matchStatus && matchSeverity;
  });

  renderPatients(filtered);
}

// ════════════════════════════════════════════════
// MODAL CREAR / EDITAR
// ════════════════════════════════════════════════
async function openModal(id = null) {
  editingId = id;
  clearFormErrors();
  document.getElementById("formError").classList.add("hidden");
  document.getElementById("modalTitle").textContent = id ? "Editar Paciente" : "Nuevo Paciente";
  document.getElementById("submitBtn").textContent  = id ? "Actualizar" : "Guardar";

  // Campos solo visibles al editar (el backend los genera/fija al crear)
  const showEditOnly = !!id;
  document.getElementById("field-idPaciente").classList.toggle("hidden", !showEditOnly);
  document.getElementById("field-fechaIngreso").classList.toggle("hidden", !showEditOnly);
  document.getElementById("field-estado").classList.toggle("hidden", !showEditOnly);

  if (id) {
    // GET /api/Pacientes/{id}  →  datos frescos del servidor para editar
    try {
      const res  = await fetch(`${API_BASE_URL}/api/Pacientes/${encodeURIComponent(id)}`);
      const body = await res.json();
      if (!res.ok) throw new ApiError(res.status, body);

      const p = body;
      const idField = document.getElementById("idPaciente");
      idField.value         = p.idPaciente;
      idField.readOnly      = true;
      idField.style.opacity = ".6";

      document.getElementById("nombrePaciente").value = p.nombrePaciente;
      document.getElementById("nivelGravedad").value  = p.nivelGravedad;
      document.getElementById("estado").value         = p.estado;
      document.getElementById("carnetMedico").value   = p.carnetMedico;
      document.getElementById("fechaIngreso").value   = toDatetimeLocal(p.fechaIngreso);
    } catch (err) {
      showToast("No se pudieron cargar los datos del paciente.", "error");
      return;
    }
  } else {
    document.getElementById("patientForm").reset();
  }

  document.getElementById("modal").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modal").classList.add("hidden");
  editingId = null;
}

function handleOverlayClick(e) {
  if (e.target.id === "modal") closeModal();
}

// ════════════════════════════════════════════════
// POST /api/Pacientes        →  crear
// PUT  /api/Pacientes/{id}   →  editar
// ════════════════════════════════════════════════
async function submitForm(e) {
  e.preventDefault();
  clearFormErrors();

  // Al crear: el backend fija estado="En espera", genera ID y fecha
  const data = {
    nombrePaciente: document.getElementById("nombrePaciente").value.trim(),
    nivelGravedad:  Number(document.getElementById("nivelGravedad").value),
    carnetMedico:   document.getElementById("carnetMedico").value,
  };

  if (editingId) {
    data.idPaciente   = document.getElementById("idPaciente").value.trim();
    data.fechaIngreso = document.getElementById("fechaIngreso").value;
    data.estado       = document.getElementById("estado").value;
  }

  const clientErrors = validateForm(data, !!editingId);
  if (Object.keys(clientErrors).length) { showFieldErrors(clientErrors); return; }

  const btn = document.getElementById("submitBtn");
  btn.disabled    = true;
  btn.textContent = "Guardando…";

  try {
    let res, body;

    if (editingId) {
      // PUT /api/Pacientes/{id}
      res  = await fetch(`${API_BASE_URL}/api/Pacientes/${encodeURIComponent(editingId)}`, {
        method:  "PUT",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(data),
      });
    } else {
      // POST /api/Pacientes
      res  = await fetch(`${API_BASE_URL}/api/Pacientes`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(data),
      });
    }

    // Intenta parsear la respuesta (puede ser vacía en 204)
    body = res.status !== 204 ? await res.json().catch(() => ({})) : {};

    if (!res.ok) {
      handleApiFormError(res.status, body);
      return;
    }

    showToast(editingId ? "Paciente actualizado correctamente." : "Paciente creado correctamente.", "success");
    closeModal();
    await loadPatients();   // recarga la lista desde el servidor
  } catch (err) {
    if (err instanceof ApiError) {
      handleApiFormError(err.status, err.body);
    } else {
      showFormError("Error de red. Verifica tu conexión e intenta de nuevo.");
    }
  } finally {
    btn.disabled    = false;
    btn.textContent = editingId ? "Actualizar" : "Guardar";
  }
}

// ════════════════════════════════════════════════
// DELETE /api/Pacientes/{id}
// ════════════════════════════════════════════════
function openDeleteModal(id, name) {
  deletingId = id;
  document.getElementById("deletePatientName").textContent = name;
  document.getElementById("deleteError").classList.add("hidden");
  document.getElementById("deleteModal").classList.remove("hidden");
}

function closeDeleteModal() {
  document.getElementById("deleteModal").classList.add("hidden");
  deletingId = null;
}

function handleDeleteOverlayClick(e) {
  if (e.target.id === "deleteModal") closeDeleteModal();
}

async function confirmDelete() {
  if (!deletingId) return;

  const btn = document.getElementById("confirmDeleteBtn");
  btn.disabled    = true;
  btn.textContent = "Eliminando…";

  try {
    // DELETE /api/Pacientes/{id}
    const res = await fetch(`${API_BASE_URL}/api/Pacientes/${encodeURIComponent(deletingId)}`, {
      method: "DELETE",
    });

    if (!res.ok) {
      const body  = await res.json().catch(() => ({}));
      const errEl = document.getElementById("deleteError");
      errEl.textContent = body.mensaje || body.message || `Error ${res.status}: no se pudo eliminar el paciente.`;
      errEl.classList.remove("hidden");
      return;
    }

    showToast("Paciente eliminado correctamente.", "success");
    closeDeleteModal();
    await loadPatients();   // recarga la lista desde el servidor
  } catch {
    const errEl = document.getElementById("deleteError");
    errEl.textContent = "Error de red. Verifica tu conexión e intenta de nuevo.";
    errEl.classList.remove("hidden");
  } finally {
    btn.disabled    = false;
    btn.textContent = "Eliminar";
  }
}

// ════════════════════════════════════════════════
// VALIDACIONES (cliente)
// ════════════════════════════════════════════════
function validateForm(data, isEdit = false) {
  const errors    = {};
  const idPattern = /^PAC-\d{4}-\d{3,}$/;

  if (isEdit) {
    if (!data.idPaciente)
      errors.idPaciente = "El ID del paciente es requerido.";
    else if (!idPattern.test(data.idPaciente))
      errors.idPaciente = "Formato inválido. Usa PAC-YYYY-NNN (ej: PAC-2026-001).";

    if (!data.fechaIngreso)
      errors.fechaIngreso = "La fecha de ingreso es requerida.";

    if (!data.estado)
      errors.estado = "El estado es requerido.";
  }

  if (!data.nombrePaciente)
    errors.nombrePaciente = "El nombre es requerido.";
  else if (data.nombrePaciente.length < 3)
    errors.nombrePaciente = "El nombre debe tener al menos 3 caracteres.";

  if (!data.nivelGravedad || data.nivelGravedad < 1 || data.nivelGravedad > 5)
    errors.nivelGravedad = "Selecciona un nivel de gravedad entre 1 y 5.";

  if (!data.carnetMedico)
    errors.carnetMedico = "Selecciona un carnet médico.";

  return errors;
}

// ════════════════════════════════════════════════
// MANEJO DE ERRORES DEL BACKEND
// ════════════════════════════════════════════════

// Interpreta la respuesta de error del servidor.
// El backend devuelve: { mensaje: "..." }
function handleApiFormError(status, body) {
  const msg = body?.mensaje || body?.message || "";

  if (status === 400 || status === 422) {
    if (body?.errors && typeof body.errors === "object") {
      showFieldErrors(body.errors);
    } else {
      showFormError(msg || "Los datos enviados no son válidos.");
    }
  } else if (status === 401) {
    showFormError(msg || "Carnet del médico no autorizado.");
  } else if (status === 409) {
    showFormError(msg || "Ya existe un paciente con ese ID.");
  } else if (status === 404) {
    showFormError(msg || "El paciente no fue encontrado.");
  } else if (status === 403) {
    showFormError(msg || "No tienes permisos para realizar esta acción.");
  } else if (status >= 500) {
    showFormError("Error interno del servidor. Intenta más tarde.");
  } else {
    showFormError(msg || `Error inesperado (${status}).`);
  }
}

function handleGlobalError(err, fallbackMsg) {
  const msg = err?.mensaje || err?.message || fallbackMsg;
  showToast(msg, "error");
}

// ════════════════════════════════════════════════
// UI HELPERS
// ════════════════════════════════════════════════
function showFieldErrors(errors) {
  Object.entries(errors).forEach(([field, msg]) => {
    const span  = document.getElementById(`err-${field}`);
    const input = document.getElementById(field);
    if (span)  span.textContent = msg;
    if (input) input.classList.add("invalid");
  });
}

function showFormError(msg) {
  const el = document.getElementById("formError");
  el.textContent = msg;
  el.classList.remove("hidden");
}

function clearFormErrors() {
  document.querySelectorAll(".field-error").forEach(el => (el.textContent = ""));
  document.querySelectorAll(".invalid").forEach(el => el.classList.remove("invalid"));
}

let toastTimer;
function showToast(msg, type = "info") {
  const toast    = document.getElementById("toast");
  toast.textContent = msg;
  toast.className   = `toast ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 3500);
}

function showLoading(show) {
  document.getElementById("loadingSpinner").classList.toggle("hidden", !show);
  document.getElementById("patientsGrid").classList.toggle("hidden", show);
  document.getElementById("emptyState").classList.add("hidden");
}

// ════════════════════════════════════════════════
// UTILIDADES
// ════════════════════════════════════════════════
function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function toDatetimeLocal(isoStr) {
  if (!isoStr) return "";
  const d   = new Date(isoStr);
  const pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

class ApiError extends Error {
  constructor(status, body) {
    super(body?.message || `HTTP ${status}`);
    this.status = status;
    this.body   = body;
  }
}
