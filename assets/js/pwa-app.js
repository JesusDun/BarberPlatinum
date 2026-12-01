function asset(file) {
    return `./${file || ""}`;
}

let connectionAvailable = false;

function updateConnectionStatus() {
    const status = document.getElementById("pwaConnectionStatus");
    const confirmButton = document.getElementById("btnConfirmarCita");

    if (status) {
        status.hidden = connectionAvailable;
    }
    if (confirmButton && !confirmButton.dataset.saving) {
        confirmButton.disabled = !connectionAvailable;
    }
}

function setConnectionAvailable(available) {
    connectionAvailable = available;
    updateConnectionStatus();
}

window.pwaConnectionIsAvailable = function() {
    return connectionAvailable;
};

async function checkConnection() {
    if (!navigator.onLine) {
        setConnectionAvailable(false);
        return;
    }

    try {
        const response = await fetch(asset("ping.php"), { cache: "no-store" });
        setConnectionAvailable(response.ok);
    } catch (error) {
        setConnectionAvailable(false);
    }
}

window.addEventListener("online", checkConnection);
window.addEventListener("offline", function() {
    setConnectionAvailable(false);
});
window.addEventListener("pwa:offline", function() {
    setConnectionAvailable(false);
});
window.addEventListener("pwa:online", function() {
    setConnectionAvailable(true);
});
updateConnectionStatus();
checkConnection();

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register(asset("pwa-sw.js"))
        .then(function (registration) {
            console.info("Service Worker registrado.", registration.scope);
        })
        .catch(function (error) {
            console.error("No se pudo registrar el Service Worker:", error);
        });
}

let installPrompt = null;
const installButton = document.getElementById("btnInstalarApp");
const standalone = window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;
const userAgent = navigator.userAgent || "";
const appleMobile = /iPhone|iPad|iPod/i.test(userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const mobileDevice = (navigator.userAgentData && navigator.userAgentData.mobile) ||
    appleMobile || /Android/i.test(userAgent);

if (installButton && mobileDevice && !standalone) {
    installButton.hidden = false;
}

if (installButton && window.jQuery) {
    window.jQuery("#modalReserva")
        .on("show.bs.modal", function () {
            installButton.hidden = true;
        })
        .on("hidden.bs.modal", function () {
            installButton.hidden = standalone || !(mobileDevice || installPrompt);
        });
}

window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    installPrompt = event;
    if (installButton && !standalone && !document.body.classList.contains("modal-open")) {
        installButton.hidden = false;
    }
});

if (installButton) {
    installButton.addEventListener("click", async function () {
        if (!installPrompt) {
            const instructions = appleMobile
                ? "Para instalar Barber Platinum,\ntoca Compartir y selecciona\n“Agregar a pantalla de inicio”."
                : "Abre el menú de tu navegador\ny selecciona “Instalar aplicación”\no “Agregar a pantalla de inicio”.";
            window.alert(instructions);
            return;
        }

        installButton.disabled = true;
        try {
            await installPrompt.prompt();
            const result = await installPrompt.userChoice;
            if (result.outcome === "accepted") {
                installButton.hidden = true;
            }
            installPrompt = null;
        } catch (error) {
            console.error("No se pudo iniciar la instalación de la PWA:", error);
        } finally {
            installButton.disabled = false;
        }
    });
}

window.addEventListener("appinstalled", function () {
    installPrompt = null;
    if (installButton) {
        installButton.hidden = true;
    }
});
