/* ==========================================================================
   Lógica de Reservas de Citas - Barber Platinum
   ========================================================================== */

document.addEventListener('DOMContentLoaded', function() {
        
    // 1. Referencias al HTML
    const selectServicio = document.getElementById('selectServicio');
    const selectBarbero = document.getElementById('selectBarbero');
    const inputFecha = document.getElementById('fechaCita');
    const inputNombre = document.getElementById('nombreCliente');
    const contenedorHorarios = document.getElementById('contenedorHorarios');
    const btnConfirmarCita = document.getElementById('btnConfirmarCita');
    
    let horaSeleccionada = '';

    // 2. Configurar el Calendario (Bloquear días pasados)
    const hoy = new Date();
    const anioLocal = hoy.getFullYear();
    const mesLocal = String(hoy.getMonth() + 1).padStart(2, '0');
    const diaLocal = String(hoy.getDate()).padStart(2, '0');
    inputFecha.min = `${anioLocal}-${mesLocal}-${diaLocal}`;

    // 3. Funciones Ayudantes
    function formatearHora12(hora24) {
        let partes = hora24.split(':');
        let horas = parseInt(partes[0]);
        let minutos = partes[1];
        let ampm = horas >= 12 ? 'PM' : 'AM';
        horas = horas % 12 || 12;
        return `${horas}:${minutos} ${ampm}`;
    }

    function esHoraPasada(horaStr, fechaStr) {
        const ahora = new Date();
        let anio, mes, dia;
        if (fechaStr.includes('/')) {
            [dia, mes, anio] = fechaStr.split('/');
        } else {
            [anio, mes, dia] = fechaStr.split('-');
        }
        const [horas, minutos] = horaStr.split(':');
        const fechaBoton = new Date(anio, mes - 1, dia, horas, minutos);
        return fechaBoton <= ahora;
    }

    function actualizarSelect(select, mensaje) {
        select.innerHTML = '';
        const option = document.createElement('option');
        option.value = '';
        option.textContent = mensaje;
        select.appendChild(option);
        if (typeof $ !== 'undefined') {
            $(select).niceSelect('update');
        }
    }

    function mostrarMensajeHorarios(mensaje, tipo) {
        contenedorHorarios.innerHTML = '';
        const texto = document.createElement('p');
        texto.className = `${tipo || 'text-muted'} small`;
        texto.style.gridColumn = 'span 3';
        texto.style.whiteSpace = 'pre-line';
        texto.textContent = mensaje;
        contenedorHorarios.appendChild(texto);
    }

    // 4. Funciones de Carga (Servicios, Barberos, Horarios)
    function cargarServicios() {
        fetch('api/obtener_servicios.php')
            .then(function(response) {
                return response.json().then(function(data) {
                    if (!response.ok) {
                        throw new Error(data.error || 'No se pudieron cargar los servicios.');
                    }
                    window.dispatchEvent(new Event('pwa:online'));
                    return data;
                });
            })
            .then(data => {
                if (!Array.isArray(data)) {
                    throw new Error('La respuesta de servicios no es válida.');
                }
                selectServicio.innerHTML = '<option value="">Selecciona un servicio...</option>';
                data.forEach(s => {
                    const opt = document.createElement('option');
                    opt.value = s.id;
                    opt.textContent = `${s.nombre} - $${s.precio}`;
                    selectServicio.appendChild(opt);
                });
                if (typeof $!== 'undefined')$('#selectServicio').niceSelect('update');
            })
            .catch(function(error) {
                if (error instanceof TypeError) {
                    window.dispatchEvent(new Event('pwa:offline'));
                }
                console.error('Error cargando servicios:', error);
                actualizarSelect(selectServicio, 'No se pudieron cargar los servicios');
            });
    }

    function cargarBarberos() {
        fetch('api/obtener_barberos.php')
            .then(function(response) {
                return response.json().then(function(data) {
                    if (!response.ok) {
                        throw new Error(data.error || 'No se pudieron cargar los barberos.');
                    }
                    window.dispatchEvent(new Event('pwa:online'));
                    return data;
                });
            })
            .then(data => {
                if (!Array.isArray(data)) {
                    throw new Error('La respuesta de barberos no es válida.');
                }
                selectBarbero.innerHTML = '<option value="">Selecciona un barbero...</option>';
                data.forEach(b => {
                    const opt = document.createElement('option');
                    opt.value = b.id;
                    opt.textContent = `${b.nombre} - ${b.especialidad}`;
                    selectBarbero.appendChild(opt);
                });
                if (typeof $!== 'undefined')$('#selectBarbero').niceSelect('update');
            })
            .catch(function(error) {
                if (error instanceof TypeError) {
                    window.dispatchEvent(new Event('pwa:offline'));
                }
                console.error('Error cargando barberos:', error);
                actualizarSelect(selectBarbero, 'No se pudieron cargar los barberos');
            });
    }

    function cargarHorarios() {
        const idBarbero = selectBarbero.value;
        const fecha = inputFecha.value;

        if (idBarbero && fecha && selectServicio.value) {
            contenedorHorarios.innerHTML = '<p class="text-muted small" style="grid-column: span 3;">Buscando horarios...</p>';
            horaSeleccionada = ''; 

            const parametros = new URLSearchParams({
                barbero: idBarbero,
                fecha: fecha,
                servicio: selectServicio.value
            });
            fetch(`api/obtener_horarios.php?${parametros.toString()}`)
                .then(function(response) {
                    return response.json().then(function(data) {
                        if (!response.ok) {
                            throw new Error(data.error || 'No se pudieron consultar los horarios.');
                        }
                        window.dispatchEvent(new Event('pwa:online'));
                        return data;
                    });
                })
                .then(data => {
                    contenedorHorarios.innerHTML = ''; 
                    if (data.error) {
                        mostrarMensajeHorarios(data.error, 'text-danger');
                        return;
                    }
                    if (!Array.isArray(data)) {
                        throw new Error('La respuesta de horarios no es válida.');
                    }
                    if (data.length > 0) {
                        data.forEach(item => {
                            const btn = document.createElement('button');
                            btn.type = 'button';
                            btn.className = 'btn-horario'; 
                            btn.textContent = formatearHora12(item.hora); 

                            if (esHoraPasada(item.hora, fecha) || !item.disponible) {
                                btn.disabled = true;
                            } else {
                                btn.addEventListener('click', function() {
                                    document.querySelectorAll('#contenedorHorarios .btn-horario').forEach(b => b.classList.remove('seleccionado'));
                                    this.classList.add('seleccionado');
                                    horaSeleccionada = item.hora; 
                                });
                            }
                            contenedorHorarios.appendChild(btn);
                        });
                    } else {
                        mostrarMensajeHorarios('No hay horarios configurados.', 'text-danger');
                    }
                })
                .catch(function(error) {
                    if (error instanceof TypeError) {
                        window.dispatchEvent(new Event('pwa:offline'));
                    }
                    console.error('Error cargando horarios:', error);
                    mostrarMensajeHorarios(
                        'No se pudieron consultar los horarios. Revisa tu conexión e intenta de nuevo.',
                        'text-danger'
                    );
                });
        } else {
            mostrarMensajeHorarios('Atención de lunes a viernes, de 10 a.m. a 8 p.m.\ny sábados de 10 a.m. a 7 p.m. Domingo cerrado.\nSelecciona un servicio, barbero y fecha\npara ver los horarios.');
        }
    }

    // 5. Inicializar datos al cargar la página
    cargarServicios();
    cargarBarberos();

    window.addEventListener('online', function() {
        cargarServicios();
        cargarBarberos();
        if (selectBarbero.value && inputFecha.value) {
            cargarHorarios();
        }
    });

    // 6. Escuchar cuando el usuario cambia algo
    inputFecha.addEventListener('change', function() {
        if (this.value) {
            const fechaObj = new Date(this.value + 'T12:00:00');
            if (fechaObj.getDay() === 0) { 
                alert("¡Día de descanso! Los domingos la barbería está cerrada.");
                this.value = ''; 
                mostrarMensajeHorarios('Atención de lunes a viernes, de 10 a.m. a 8 p.m.\ny sábados de 10 a.m. a 7 p.m. Domingo cerrado.\nSelecciona un servicio, barbero y fecha\npara ver los horarios.');
                return; 
            }
        }
        cargarHorarios();
    });

    if (typeof $!== 'undefined') {$('#selectBarbero').on('change', cargarHorarios);
    } else {
        selectBarbero.addEventListener('change', cargarHorarios);
    }
    selectServicio.addEventListener('change', cargarHorarios);

    // 7. Click en Confirmar Cita
    btnConfirmarCita.addEventListener('click', function() {
        const nombre = inputNombre.value;
        const idServicio = selectServicio.value;
        const idBarbero = selectBarbero.value;
        const fecha = inputFecha.value;

        if (!navigator.onLine ||
            (window.pwaConnectionIsAvailable && !window.pwaConnectionIsAvailable())) {
            alert("Necesitas conexión a internet para confirmar tu cita.");
            return;
        }

        // Validación inicial
        if (!nombre || !idServicio || !idBarbero || !fecha || !horaSeleccionada) {
            alert("Por favor, ingresa tu nombre, completa todos los pasos y selecciona una hora.");
            return;
        }

        const datosCita = {
            nombre_cliente: nombre,
            id_servicio: idServicio,
            id_barbero: idBarbero,
            fecha: fecha,
            hora: horaSeleccionada
        };

        btnConfirmarCita.disabled = true;
        btnConfirmarCita.dataset.saving = "true";
        btnConfirmarCita.textContent = "GUARDANDO...";

        fetch('api/guardar_cita.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(datosCita)
        })
        .then(function(response) {
            return response.json().then(function(data) {
                if (!response.ok) {
                    throw new Error(data.error || "No se pudo registrar la cita.");
                }
                window.dispatchEvent(new Event('pwa:online'));
                return data;
            });
        })
        .then(data => {
            if (data.error) {
                alert("Ocurrió un problema:\n" + data.error);
            } else {
                alert("¡Excelente! Tu cita ha sido agendada correctamente.");
                
                // Limpiar todo después del éxito
                document.getElementById('formReserva').reset();
                horaSeleccionada = '';
                mostrarMensajeHorarios('Atención de lunes a viernes, de 10 a.m. a 8 p.m.\ny sábados de 10 a.m. a 7 p.m. Domingo cerrado.\nSelecciona un servicio, barbero y fecha\npara ver los horarios.');
                
                if (typeof $!== 'undefined') {$('#selectServicio').niceSelect('update');
                    $('#selectBarbero').niceSelect('update');
                    $('#modalReserva').modal('hide'); // Cierra el modal
                }
            }
        })
        .catch(error => {
            if (error instanceof TypeError) {
                window.dispatchEvent(new Event('pwa:offline'));
            }
            console.error('No se pudo guardar la cita:', error);
            alert(error.message || "Error de conexión. Revisa tu internet e intenta de nuevo.");
        })
        .finally(function() {
            delete btnConfirmarCita.dataset.saving;
            btnConfirmarCita.disabled = window.pwaConnectionIsAvailable
                ? !window.pwaConnectionIsAvailable()
                : !navigator.onLine;
            btnConfirmarCita.textContent = "CONFIRMAR CITA";
        });
    });

});