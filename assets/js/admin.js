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
    const manualAppointmentForm = document.getElementById("manualAppointmentForm");
    const manualAppointmentMessage = document.getElementById("manualAppointmentMessage");
    const manualService = document.getElementById("manualService");
    const manualBarber = document.getElementById("manualBarber");
    const manualDate = document.getElementById("manualDate");
    const manualTime = document.getElementById("manualTime");
    const newAppointmentAlert = document.getElementById("newAppointmentAlert");
    let csrfToken = "";
    let appointments = [];
    let knownAppointmentIds = null;
    let appointmentRequestInFlight = false;
    let appointmentPollTimer = null;
    let appointmentAlertTimer = null;
    let slotRequestNumber = 0;
    let manualCatalogLoaded = false;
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

    function appointmentTimestamp(appointment) {
        return new Date(`${appointment.fecha}T${String(appointment.hora_inicio).slice(0, 8)}`).getTime();
    }

    function isUpcomingAppointment(appointment) {
        const status = getAppointmentStatus(appointment);
        return (status === "pendiente" || status === "confirmada") &&
            appointmentTimestamp(appointment) >= Date.now();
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
            if (statusFilter.value === "all") {
                return true;
            }
            if (statusFilter.value === "upcoming") {
                return isUpcomingAppointment(appointment);
            }
            return appointment.estado === statusFilter.value;
        }).sort(function (first, second) {
            return appointmentTimestamp(first) - appointmentTimestamp(second);
        });
        appointmentsBody.replaceChildren();
        emptyState.hidden = filtered.length > 0;
        emptyState.querySelector("strong").textContent = statusFilter.value === "upcoming"
            ? "No hay citas activas próximas"
            : "No se encontraron citas";
        if (statusFilter.value === "upcoming" && appointments.length > 0) {
            emptyState.querySelector("small").textContent =
                `${appointments.length} cita(s) están en el historial. Selecciona “Todas (historial)” para consultarlas.`;
        } else {
            emptyState.querySelector("small").textContent = statusFilter.value === "upcoming"
                ? "Las citas canceladas, completadas y pasadas siguen disponibles en el historial."
                : "Prueba con otro filtro o registra una nueva cita.";
        }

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

    function showNewAppointmentAlert(newAppointments) {
        const firstAppointment = newAppointments[0];
        const message = newAppointments.length === 1
            ? `Nueva cita: ${firstAppointment.nombre_cliente}, ${firstAppointment.fecha} a las ${String(firstAppointment.hora_inicio).slice(0, 5)}.`
            : `Hay ${newAppointments.length} nuevas citas por revisar.`;
        document.getElementById("newAppointmentAlertText").textContent = message;
        newAppointmentAlert.hidden = false;
        window.clearTimeout(appointmentAlertTimer);
        appointmentAlertTimer = window.setTimeout(function () {
            newAppointmentAlert.hidden = true;
        }, 12000);
    }

    async function loadAppointments(options) {
        const settings = options || {};
        if (appointmentRequestInFlight) {
            return;
        }
        appointmentRequestInFlight = true;
        if (!settings.silent) {
            showMessage(dashboardMessage, "Cargando citas...", false);
        }
        try {
            const data = await request("./api/citas_administrador.php", { method: "GET", headers: {} });
            appointments = data.appointments;
            const nextKnownIds = new Set(appointments.map(function (appointment) {
                return String(appointment.id);
            }));
            if (knownAppointmentIds !== null && settings.notify) {
                const newAppointments = appointments.filter(function (appointment) {
                    return !knownAppointmentIds.has(String(appointment.id));
                });
                if (newAppointments.length) {
                    showNewAppointmentAlert(newAppointments);
                }
            }
            knownAppointmentIds = nextKnownIds;
            renderAppointments();
            if (!settings.silent) {
                showMessage(dashboardMessage, `${appointments.length} cita(s) registradas.`, false);
            }
        } catch (error) {
            showMessage(dashboardMessage, error.message, true);
            if (error.message === "Inicia sesión para continuar.") {
                dashboardPanel.hidden = true;
                loginPanel.hidden = false;
            }
        } finally {
            appointmentRequestInFlight = false;
        }
    }

    function setSelectMessage(select, message) {
        select.replaceChildren();
        const option = document.createElement("option");
        option.value = "";
        option.textContent = message;
        select.appendChild(option);
    }

    function localDateString() {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function populateSelect(select, items, labelForItem) {
        setSelectMessage(select, "Selecciona una opción...");
        items.forEach(function (item) {
            const option = document.createElement("option");
            option.value = item.id;
            option.textContent = labelForItem(item);
            select.appendChild(option);
        });
    }

    async function loadManualCatalog() {
        if (manualCatalogLoaded) {
            return;
        }
        try {
            const results = await Promise.all([
                request("./api/obtener_servicios.php", { method: "GET", headers: {} }),
                request("./api/obtener_barberos.php", { method: "GET", headers: {} })
            ]);
            if (!Array.isArray(results[0]) || !Array.isArray(results[1])) {
                throw new Error("No se pudo cargar el catálogo de servicios y barberos.");
            }
            populateSelect(manualService, results[0], function (service) {
                return `${service.nombre} · $${Number(service.precio).toFixed(2)}`;
            });
            populateSelect(manualBarber, results[1], function (barber) {
                return barber.especialidad ? `${barber.nombre} · ${barber.especialidad}` : barber.nombre;
            });
            manualCatalogLoaded = true;
        } catch (error) {
            setSelectMessage(manualService, "No se pudieron cargar los servicios");
            setSelectMessage(manualBarber, "No se pudieron cargar los barberos");
            showMessage(manualAppointmentMessage, error.message, true);
        }
    }

    function isPastSlot(date, time) {
        return new Date(`${date}T${time}`).getTime() <= Date.now();
    }

    async function loadManualSlots() {
        const requestNumber = ++slotRequestNumber;
        const serviceId = manualService.value;
        const barberId = manualBarber.value;
        const date = manualDate.value;
        manualTime.disabled = true;
        if (!serviceId || !barberId || !date) {
            setSelectMessage(manualTime, "Elige servicio, barbero y fecha");
            return;
        }

        setSelectMessage(manualTime, "Buscando horarios...");
        showMessage(manualAppointmentMessage, "", false);
        try {
            const params = new URLSearchParams({
                servicio: serviceId,
                barbero: barberId,
                fecha: date
            });
            const slots = await request(`./api/obtener_horarios.php?${params.toString()}`, {
                method: "GET",
                headers: {}
            });
            if (requestNumber !== slotRequestNumber) {
                return;
            }
            if (!Array.isArray(slots)) {
                throw new Error(slots.error || "No se pudieron consultar los horarios.");
            }
            const availableSlots = slots.filter(function (slot) {
                return slot.disponible && !isPastSlot(date, slot.hora);
            });
            setSelectMessage(
                manualTime,
                availableSlots.length ? "Selecciona un horario..." : "No hay horarios disponibles"
            );
            availableSlots.forEach(function (slot) {
                const option = document.createElement("option");
                option.value = slot.hora;
                option.textContent = slot.hora.slice(0, 5);
                manualTime.appendChild(option);
            });
            manualTime.disabled = availableSlots.length === 0;
        } catch (error) {
            if (requestNumber === slotRequestNumber) {
                setSelectMessage(manualTime, "Error al consultar horarios");
                showMessage(manualAppointmentMessage, error.message, true);
            }
        }
    }

    function resetManualAppointmentForm() {
        manualAppointmentForm.reset();
        manualAppointmentForm.hidden = true;
        document.getElementById("newAppointmentButton").setAttribute("aria-expanded", "false");
        manualDate.min = localDateString();
        setSelectMessage(manualTime, "Elige servicio, barbero y fecha");
        manualTime.disabled = true;
        showMessage(manualAppointmentMessage, "", false);
        slotRequestNumber += 1;
    }

    function startAppointmentPolling() {
        window.clearInterval(appointmentPollTimer);
        appointmentPollTimer = window.setInterval(function () {
            if (!document.hidden && !dashboardPanel.hidden) {
                loadAppointments({ silent: true, notify: true });
            }
        }, 20000);
    }

    async function updateStatus(appointment, select, button) {
        button.disabled = true;
        button.classList.add("is-saving");
        button.textContent = "Guardando...";
        select.disabled = true;
        showMessage(dashboardMessage, "", false);
        try {
            await request("./api/citas_administrador.php", {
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
            const response = await fetch("./api/autenticacion_administrador.php", { credentials: "same-origin" });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || "No se pudo iniciar el panel.");
            }
            csrfToken = data.csrfToken;
            if (data.authenticated) {
                document.getElementById("welcomeMessage").textContent = `Sesión de ${data.username}.`;
                dashboardPanel.hidden = false;
                await loadAppointments();
                await loadManualCatalog();
                startAppointmentPolling();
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
            const data = await request("./api/autenticacion_administrador.php", {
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
            await loadManualCatalog();
            startAppointmentPolling();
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
            await request("./api/configurar_administrador.php", {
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
            const data = await request("./api/autenticacion_administrador.php", {
                method: "POST",
                body: JSON.stringify({ action: "logout" })
            });
            csrfToken = data.csrfToken;
            window.clearInterval(appointmentPollTimer);
            dashboardPanel.hidden = true;
            loginPanel.hidden = false;
            newAppointmentAlert.hidden = true;
            showMessage(loginMessage, "Sesión cerrada.", false);
        } catch (error) {
            showMessage(dashboardMessage, error.message, true);
        }
    });

    document.getElementById("refreshButton").addEventListener("click", function () {
        loadAppointments({ notify: true });
    });
    statusFilter.addEventListener("change", renderAppointments);
    document.getElementById("newAppointmentButton").addEventListener("click", async function () {
        const opening = manualAppointmentForm.hidden;
        manualAppointmentForm.hidden = !opening;
        this.setAttribute("aria-expanded", String(opening));
        if (opening) {
            await loadManualCatalog();
            manualDate.min = localDateString();
        }
    });
    document.getElementById("cancelManualAppointment").addEventListener("click", resetManualAppointmentForm);
    document.getElementById("dismissAppointmentAlert").addEventListener("click", function () {
        newAppointmentAlert.hidden = true;
    });
    manualService.addEventListener("change", loadManualSlots);
    manualBarber.addEventListener("change", loadManualSlots);
    manualDate.addEventListener("change", loadManualSlots);
    manualAppointmentForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const button = document.getElementById("saveManualAppointment");
        button.disabled = true;
        showMessage(manualAppointmentMessage, "", false);
        try {
            const data = await request("./api/citas_administrador.php", {
                method: "POST",
                body: JSON.stringify({
                    action: "create",
                    nombre_cliente: document.getElementById("manualClientName").value,
                    telefono_cliente: document.getElementById("manualClientPhone").value,
                    servicio_id: manualService.value,
                    barbero_id: manualBarber.value,
                    fecha: manualDate.value,
                    hora_inicio: manualTime.value
                })
            });
            resetManualAppointmentForm();
            showMessage(dashboardMessage, data.message, false);
            await loadAppointments({ silent: true });
        } catch (error) {
            showMessage(manualAppointmentMessage, error.message, true);
        } finally {
            button.disabled = false;
        }
    });
    document.addEventListener("visibilitychange", function () {
        if (!document.hidden && !dashboardPanel.hidden) {
            loadAppointments({ silent: true, notify: true });
        }
    });
    initialize();
}());
