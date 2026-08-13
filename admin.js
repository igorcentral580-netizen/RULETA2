// admin.js
const API_URL = "https://script.google.com/macros/s/AKfycbw3EPOV97sP_9-Fyz_ZiBnNRsI9zu8PWGFukF-WO-gKx1a-6hLVIH6BSn_wskt_7RspkA/exec";
let adminToken = localStorage.getItem("dadosbet_admin_token");
let currentSearch = "";

const loginScreen = document.getElementById("loginScreen");
const adminScreen = document.getElementById("adminScreen");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const loginButton = document.getElementById("loginButton");

document.addEventListener("DOMContentLoaded", function() {
    if (adminToken) { abrirAdmin(); }
});

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    loginError.textContent = "";
    const usuario = document.getElementById("adminUser").value.trim();
    const password = document.getElementById("adminPassword").value;

    if (!usuario || !password) {
        loginError.textContent = "Completá usuario y contraseña.";
        return;
    }

    loginButton.disabled = true;
    loginButton.textContent = "VERIFICANDO...";

    try {
        const response = await apiRequest({ action: "adminLogin", usuario: usuario, password: password });
        if (!response.success) {
            loginError.textContent = response.error || "No se pudo iniciar sesión.";
            return;
        }
        adminToken = response.token;
        localStorage.setItem("dadosbet_admin_token", adminToken);
        localStorage.setItem("dadosbet_admin_user", response.usuario);
        abrirAdmin();
    } catch (error) {
        console.error(error);
        loginError.textContent = "Error de conexión con el servidor.";
    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "INGRESAR";
    }
});

async function abrirAdmin() {
    loginScreen.classList.add("hidden");
    adminScreen.classList.remove("hidden");
    const usuario = localStorage.getItem("dadosbet_admin_user");
    document.getElementById("adminUsername").textContent = usuario ? "👤 " + usuario : "";
    await carregarTudo();
}

async function carregarTudo() {
    try {
        await Promise.all([ carregarDashboard(), carregarPremios(), carregarParticipantes() ]);
        document.getElementById("lastUpdate").textContent = "Actualizado: " + new Date().toLocaleTimeString("es-AR");
    } catch (error) {
        console.error(error);
        if (error.unauthorized) { logout(); }
    }
}

async function carregarDashboard() {
    const data = await apiRequest({ action: "adminDashboard", token: adminToken });
    if (!data.success) { tratarRespostaAdmin(data); return; }
    const stats = data.stats;
    document.getElementById("totalParticipantes").textContent = stats.participantes;
    document.getElementById("totalPremios").textContent = stats.premiosEntregados;
    document.getElementById("ultimoPremio").textContent = stats.ultimoPremio || "-";
    document.getElementById("ultimaFecha").textContent = stats.ultimaFecha || "-";
}

async function carregarParticipantes() {
    const data = await apiRequest({ action: "adminParticipantes", token: adminToken, busca: currentSearch });
    if (!data.success) { tratarRespostaAdmin(data); return; }
    renderParticipants(data.participantes);
}

function renderParticipants(participantes) {
    const tbody = document.getElementById("participantsTable");
    const message = document.getElementById("tableMessage");
    tbody.innerHTML = "";

    if (!participantes || participantes.length === 0) {
        message.textContent = "No hay participaciones para mostrar.";
        return;
    }
    message.textContent = "";

    participantes.forEach(function(item) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${escapeHTML(item.fecha)}</td>
            <td><strong>${escapeHTML(item.nombre)}</strong></td>
            <td>${escapeHTML(item.email)}</td>
            <td><span class="premio-badge">${escapeHTML(item.premio)}</span></td>
            <td>${escapeHTML(item.ip || "-")}</td>
            <td>${escapeHTML(item.dispositivo || "-")}</td>
            <td><span class="estado">${escapeHTML(item.estado || "NUEVO")}</span></td>
        `;
        tbody.appendChild(tr);
    });
}

async function carregarPremios() {
    const data = await apiRequest({ action: "adminPremios", token: adminToken });
    if (!data.success) { tratarRespostaAdmin(data); return; }
    renderPremios(data.premios);
}

function renderPremios(premios) {
    const container = document.getElementById("premiosContainer");
    container.innerHTML = "";
    let total = 0;

    premios.forEach(function(premio) {
        if (premio.activo === "SI") { total += Number(premio.probabilidad); }
        const card = document.createElement("div");
        card.className = "prize-card";
        card.innerHTML = `
            <h3>${escapeHTML(premio.nombre)}</h3>
            <p>${escapeHTML(premio.descripcion)}</p>
            <div class="prize-controls">
                <input type="number" min="0" max="100" step="1" value="${Number(premio.probabilidad)}" id="prob-${escapeHTML(premio.id)}">
                <span>%</span>
                <button class="save-prize" data-id="${escapeHTML(premio.id)}">Guardar</button>
            </div>
            <label class="toggle">
                <input type="checkbox" id="active-${escapeHTML(premio.id)}" ${premio.activo === "SI" ? "checked" : ""}>
                Premio activo
            </label>
        `;
        container.appendChild(card);
    });

    actualizarTotalVisual(total);
    document.querySelectorAll(".save-prize").forEach(function(button) {
        button.addEventListener("click", function() { salvarPremio(button.dataset.id); });
    });
}

async function salvarPremio(id) {
    const input = document.getElementById("prob-" + id);
    const checkbox = document.getElementById("active-" + id);
    const probabilidad = Number(input.value);

    if (isNaN(probabilidad) || probabilidad < 0 || probabilidad > 100) {
        alert("La probabilidad debe estar entre 0 y 100.");
        return;
    }

    try {
        const data = await apiRequest({ action: "adminActualizarPremio", token: adminToken, id: id, probabilidad: probabilidad, activo: checkbox.checked });
        if (!data.success) { alert(data.error || "No se pudo actualizar el premio."); return; }
        alert("Premio actualizado correctamente.");
        await carregarPremios();
    } catch (error) {
        console.error(error);
        alert("Error de conexión.");
    }
}

function actualizarTotalVisual(total) {
    const element = document.getElementById("probabilityTotal");
    element.textContent = "Total: " + total + "%";
    if (Math.abs(total - 100) < 0.001) { element.style.color = "#7bd88f"; } 
    else { element.style.color = "#ff6565"; }
}

document.getElementById("searchButton").addEventListener("click", async function() {
    currentSearch = document.getElementById("searchInput").value.trim();
    await carregarParticipantes();
});

document.getElementById("searchInput").addEventListener("keydown", async function(event) {
    if (event.key === "Enter") {
        currentSearch = this.value.trim();
        await carregarParticipantes();
    }
});

document.getElementById("refreshButton").addEventListener("click", async function() {
    this.disabled = true;
    this.textContent = "Actualizando...";
    await carregarTudo();
    this.disabled = false;
    this.textContent = "↻ Actualizar";
});

document.getElementById("logoutButton").addEventListener("click", async function() {
    try { await apiRequest({ action: "adminLogout", token: adminToken }); } catch (error) { console.warn(error); }
    logout();
});

function logout() {
    localStorage.removeItem("dadosbet_admin_token");
    localStorage.removeItem("dadosbet_admin_user");
    adminToken = null;
    adminScreen.classList.add("hidden");
    loginScreen.classList.remove("hidden");
    document.getElementById("adminPassword").value = "";
}

async function apiRequest(payload) {
    const response = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
    return await response.json();
}

function tratarRespostaAdmin(data) {
    if (data && data.unauthorized) {
        alert("Tu sesión expiró. Volvé a iniciar sesión.");
        logout();
    }
}

function escapeHTML(value) {
    return String(value ?? '').replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}