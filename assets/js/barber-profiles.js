(function () {
    const container = document.getElementById("barberProfiles");
    if (!container) {
        return;
    }

    function showMessage(message, isError) {
        container.replaceChildren();
        const paragraph = document.createElement("p");
        paragraph.className = `barber-profiles-message${isError ? " is-error" : ""}`;
        paragraph.textContent = message;
        container.appendChild(paragraph);
    }

    function createProfile(barber) {
        const column = document.createElement("div");
        column.className = "col-xl-4 col-lg-4 col-md-6 barber-profile-column";

        const card = document.createElement("article");
        card.className = "barber-profile-card";

        const portrait = document.createElement("div");
        portrait.className = "barber-profile-portrait";
        const name = typeof barber.nombre === "string" ? barber.nombre.trim() : "";
        const barberId = Number(barber.id);
        if (Number.isSafeInteger(barberId) && barberId > 0) {
            const image = document.createElement("img");
            image.src = `./assets/img/gallery/barbero-${barberId}.jpg`;
            image.alt = `Fotografía de ${name}`;
            image.loading = "lazy";
            image.addEventListener("error", function () {
                portrait.replaceChildren(createInitial(name));
            }, { once: true });
            portrait.appendChild(image);
        } else {
            portrait.appendChild(createInitial(name));
        }

        const details = document.createElement("div");
        details.className = "barber-profile-details";
        const specialty = document.createElement("span");
        specialty.textContent = typeof barber.especialidad === "string" && barber.especialidad.trim()
            ? barber.especialidad.trim()
            : "Equipo Barber Platinum";
        const heading = document.createElement("h3");
        heading.textContent = name;
        details.append(specialty, heading);

        card.append(portrait, details);
        column.appendChild(card);
        return column;
    }

    function createInitial(name) {
        const initial = document.createElement("span");
        initial.className = "barber-profile-initial";
        initial.setAttribute("aria-hidden", "true");
        initial.textContent = name ? Array.from(name)[0].toLocaleUpperCase() : "?";
        return initial;
    }

    fetch("./api/obtener_barberos.php")
        .then(function (response) {
            return response.json().then(function (data) {
                if (!response.ok) {
                    throw new Error(data.error || "No se pudo cargar el equipo.");
                }
                return data;
            });
        })
        .then(function (barbers) {
            if (!Array.isArray(barbers)) {
                throw new Error("La respuesta del equipo no es válida.");
            }
            if (!barbers.length) {
                showMessage("El equipo se actualizará pronto.", false);
                return;
            }
            container.replaceChildren();
            barbers.forEach(function (barber) {
                container.appendChild(createProfile(barber));
            });
        })
        .catch(function (error) {
            console.error("No se pudieron cargar los perfiles de barberos:", error);
            showMessage("No se pudo cargar el equipo. Intenta de nuevo más tarde.", true);
        });
}());
