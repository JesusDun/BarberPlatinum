(function () {
    const loginPanel = document.getElementById("loginPanel");
    const dashboardPanel = document.getElementById("dashboardPanel");
    const loginForm = document.getElementById("loginForm");
    const setupForm = document.getElementById("setupForm");
    const appointmentsBody = document.getElementById("appointmentsBody");
    const statusFilter = document.getElementById("statusFilter");
    const loginMessage = document.getElementById("loginMessage");
    const setupMessage = document.getElementById("setupMessage");
    const dashboardMessage = document.getElementById("dashboardMessage");
    const emptyState = document.getElementById("emptyState");
    let csrfToken = "";
    let appointments = [];
    const statuses = [
        ["pendiente", "Pendiente"],
        ["confirmada", "Confirmada"],
        ["completada", "Completada"],
        ["cancelada", "Cancelada"]
    ];

    function showMessage(element, message, isError) {
        element.textContent = message || "";
        element.classList.toggle("is-error", Boolean(isError));
        element.classList.toggle("is-success", Boolean(message) && !isError);
    }

    function getAppointmentStatus(appointment) {
        return typeof appointment.estado === "string" && appointment.estado.trim()
            ? appointment.estado.trim()
            : "__sin_estado__";
    }

    function updateAppointmentSummary() {
        const counts = appointments.reduce(function (summary, appointment) {
            const status = getAppointmentStatus(appointment);
            summary.total += 1;
            if (Object.prototype.hasOwnProperty.call(summary, status)) {
                summary[status] += 1;
            }
            return summary;
        }, { total: 0, pendiente: 0, confirmada: 0, completada: 0 });

        document.getElementById("totalCount").textContent = counts.total;
        document.getElementById("pendingCount").textContent = counts.pendiente;
        document.getElementById("confirmedCount").textContent = counts.confirmada;
        document.getElementById("completedCount").textContent = counts.completada;
    }

    async function request(url, options) {
        const response = await fetch(url, Object.assign({
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }
        }, options || {}));
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || "No se pudo completar la solicitud.");
        }
        return data;
    }

    function renderAppointments() {
        updateAppointmentSummary();
        const filtered = appointments.filter(function (appointment) {
            return !statusFilter.value || appointment.estado === statusFilter.value;
        });
        appointmentsBody.replaceChildren();
        emptyState.hidden = filtered.length > 0;

        filtered.forEach(function (appointment) {
            const row = document.createElement("tr");
            const values = [
                `${appointment.fecha} · ${String(appointment.hora_inicio).slice(0, 5)}–${String(appointment.hora_fin).slice(0, 5)}`,
                appointment.nombre_cliente,
                appointment.servicio,
                appointment.barbero,
                `$${Number(appointment.precio).toFixed(2)}`
            ];

            values.forEach(function (value) {
                const cell = document.createElement("td");
                cell.textContent = value === null || value === undefined ? "" : String(value);
                row.appendChild(cell);
            });

            const statusCell = document.createElement("td");
            const select = document.createElement("select");
            select.className = "status-select";
            select.setAttribute("aria-label", `Estado de la cita ${appointment.id}`);
            statuses.forEach(function (status) {
                const option = document.createElement("option");
                option.value = status[0];
                option.textContent = status[1];
                select.appendChild(option);
            });
            const currentStatus = getAppointmentStatus(appointment);
            if (!statuses.some(function (status) { return status[0] === currentStatus; })) {
                const option = document.createElement("option");
                option.value = currentStatus;
                option.textContent = currentStatus === "__sin_estado__"
                    ? "Sin estado registrado"
                    : `Estado no reconocido: ${currentStatus}`;
                select.appendChild(option);
            }
            select.value = currentStatus;
            statusCell.appendChild(select);
            row.appendChild(statusCell);

            const actionCell = document.createElement("td");
            const saveButton = document.createElement("button");
            saveButton.className = "row-save-button";
            saveButton.type = "button";
            saveButton.textContent = "Guardar";
            saveButton.disabled = select.value === currentStatus;
            select.addEventListener("change", function () {
                saveButton.disabled = select.value === currentStatus;
            });
            saveButton.addEventListener("click", function () {
                updateStatus(appointment, select, saveButton);
            });
            actionCell.appendChild(saveButton);
            row.appendChild(actionCell);
            appointmentsBody.appendChild(row);
        });
    }

    async function loadAppointments() {
        showMessage(dashboardMessage, "Cargando citas...", false);
        try {
            const data = await request("./api/admin_citas.php", { method: "GET", headers: {} });
            appointments = data.appointments;
            renderAppointments();
            showMessage(dashboardMessage, `${appointments.length} cita(s) registradas.`, false);
        } catch (error) {
            showMessage(dashboardMessage, error.message, true);
            if (error.message === "Inicia sesión para continuar.") {
                dashboardPanel.hidden = true;
                loginPanel.hidden = false;
            }
        }
    }

    async function updateStatus(appointment, select, button) {
        button.disabled = true;
        button.classList.add("is-saving");
        button.textContent = "Guardando...";
        select.disabled = true;
        showMessage(dashboardMessage, "", false);
        try {
            await request("./api/admin_citas.php", {
                method: "POST",
                body: JSON.stringify({ id: appointment.id, status: select.value })
            });
            appointment.estado = select.value;
            showMessage(dashboardMessage, "Estado actualizado.", false);
            renderAppointments();
        } catch (error) {
            showMessage(dashboardMessage, error.message, true);
            button.classList.remove("is-saving");
            button.textContent = "Guardar";
            select.disabled = false;
            button.disabled = select.value === getAppointmentStatus(appointment);
        }
    }

    async function initialize() {
        loginPanel.hidden = true;
        dashboardPanel.hidden = true;
        try {
            const response = await fetch("./api/admin_auth.php", { credentials: "same-origin" });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || "No se pudo iniciar el panel.");
            }
            csrfToken = data.csrfToken;
            if (data.authenticated) {
                document.getElementById("welcomeMessage").textContent = `Sesión de ${data.username}.`;
                dashboardPanel.hidden = false;
                await loadAppointments();
                return;
            }
            loginPanel.hidden = false;
            setupForm.hidden = !(data.setupRequired && data.setupAvailable);
            if (data.setupRequired && !data.setupAvailable) {
                showMessage(loginMessage, "La tabla está lista, pero la cuenta inicial se configura desde localhost o con BP_ADMIN_SETUP_KEY.", false);
            }
        } catch (error) {
            loginPanel.hidden = false;
            showMessage(loginMessage, error.message, true);
        }
    }

    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const button = loginForm.querySelector('button[type="submit"]');
        button.disabled = true;
        showMessage(loginMessage, "", false);
        try {
            const data = await request("./api/admin_auth.php", {
                method: "POST",
                body: JSON.stringify({
                    action: "login",
                    login: document.getElementById("loginUser").value,
                    password: document.getElementById("loginPassword").value
                })
            });
            csrfToken = data.csrfToken;
            loginForm.reset();
            loginPanel.hidden = true;
            dashboardPanel.hidden = false;
            document.getElementById("welcomeMessage").textContent = `Sesión de ${data.username}.`;
            await loadAppointments();
        } catch (error) {
            showMessage(loginMessage, error.message, true);
        } finally {
            button.disabled = false;
        }
    });

    setupForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const button = setupForm.querySelector('button[type="submit"]');
        button.disabled = true;
        showMessage(setupMessage, "", false);
        try {
            await request("./api/admin_setup.php", {
                method: "POST",
                body: JSON.stringify({
                    username: document.getElementById("setupUsername").value,
                    email: document.getElementById("setupEmail").value,
                    password: document.getElementById("setupPassword").value,
                    setupKey: document.getElementById("setupKey").value
                })
            });
            setupForm.reset();
            setupForm.hidden = true;
            showMessage(loginMessage, "Cuenta creada. Inicia sesión con tus datos.", false);
        } catch (error) {
            showMessage(setupMessage, error.message, true);
        } finally {
            button.disabled = false;
        }
    });

    document.getElementById("logoutButton").addEventListener("click", async function () {
        try {
            const data = await request("./api/admin_auth.php", {
                method: "POST",
                body: JSON.stringify({ action: "logout" })
            });
            csrfToken = data.csrfToken;
            dashboardPanel.hidden = true;
            loginPanel.hidden = false;
            showMessage(loginMessage, "Sesión cerrada.", false);
        } catch (error) {
            showMessage(dashboardMessage, error.message, true);
        }
    });

    document.getElementById("refreshButton").addEventListener("click", loadAppointments);
    statusFilter.addEventListener("change", renderAppointments);
    initialize();
}());
