<?php

function bp_create_appointment(PDO $pdo, $prefix, array $data, $status)
{
    $name = isset($data["nombre_cliente"]) && is_string($data["nombre_cliente"])
        ? trim($data["nombre_cliente"])
        : "";
    $serviceId = isset($data["servicio_id"]) ? filter_var($data["servicio_id"], FILTER_VALIDATE_INT) : false;
    $barberId = isset($data["barbero_id"]) ? filter_var($data["barbero_id"], FILTER_VALIDATE_INT) : false;
    $date = isset($data["fecha"]) && is_string($data["fecha"]) ? $data["fecha"] : "";
    $time = isset($data["hora_inicio"]) && is_string($data["hora_inicio"])
        ? $data["hora_inicio"]
        : "";
    $phone = null;
    if (isset($data["telefono_cliente"])) {
        if (!is_string($data["telefono_cliente"])) {
            throw new InvalidArgumentException("El teléfono no es válido.");
        }
        $phoneText = trim($data["telefono_cliente"]);
        $digits = preg_replace('/\D+/', '', $data["telefono_cliente"]);
        if ($phoneText !== "" && $digits === "") {
            throw new InvalidArgumentException("El teléfono no es válido.");
        }
        $phone = $digits !== "" ? $digits : null;
    }

    $nameLength = preg_match_all('/./us', $name, $nameCharacters);
    if ($nameLength === false || $nameLength < 2 || $nameLength > 100) {
        throw new InvalidArgumentException("El nombre debe tener entre 2 y 100 caracteres.");
    }
    if (!$serviceId || !$barberId) {
        throw new InvalidArgumentException("Selecciona un servicio y un barbero válidos.");
    }
    if ($phone !== null && (strlen($phone) < 10 || strlen($phone) > 15)) {
        throw new InvalidArgumentException("El teléfono debe contener entre 10 y 15 dígitos.");
    }
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
        throw new InvalidArgumentException("Selecciona una fecha válida.");
    }
    if (!preg_match('/^(?:10|11|12|13|14|15|16|17|18|19):(00|30)(?::00)?$/', $time)) {
        throw new InvalidArgumentException("Selecciona un horario disponible.");
    }
    $time = substr($time, 0, 5);
    if (!in_array($status, ["pendiente", "confirmada"], true)) {
        throw new InvalidArgumentException("El estado de la cita no es válido.");
    }

    $timezone = new DateTimeZone("America/Matamoros");
    $dateValue = DateTimeImmutable::createFromFormat("!Y-m-d", $date, $timezone);
    $dateErrors = DateTimeImmutable::getLastErrors();
    if (!$dateValue || $dateValue->format("Y-m-d") !== $date ||
        ($dateErrors !== false && ($dateErrors["warning_count"] > 0 || $dateErrors["error_count"] > 0))) {
        throw new InvalidArgumentException("La fecha seleccionada no es válida.");
    }
    if ((int) $dateValue->format("w") === 0) {
        throw new InvalidArgumentException("La barbería descansa los domingos.");
    }

    $start = DateTimeImmutable::createFromFormat("!Y-m-d H:i", $date . " " . $time, $timezone);
    if (!$start || $start <= new DateTimeImmutable("now", $timezone)) {
        throw new InvalidArgumentException("La fecha y hora deben ser futuras.");
    }

    try {
        $pdo->beginTransaction();

        $barberQuery = $pdo->prepare(
            "SELECT id FROM {$prefix}barberos WHERE id = :id AND estado = 'activo' FOR UPDATE"
        );
        $barberQuery->execute([":id" => $barberId]);
        if (!$barberQuery->fetchColumn()) {
            throw new InvalidArgumentException("El barbero seleccionado no está disponible.");
        }

        $serviceQuery = $pdo->prepare(
            "SELECT duracion_minutos FROM {$prefix}servicios WHERE id = :id"
        );
        $serviceQuery->execute([":id" => $serviceId]);
        $duration = $serviceQuery->fetchColumn();
        if ($duration === false || (int) $duration < 1) {
            throw new InvalidArgumentException("El servicio seleccionado no está disponible.");
        }

        $end = $start->modify("+" . (int) $duration . " minutes");
        if ($end->format("Y-m-d") !== $date) {
            throw new InvalidArgumentException("La duración del servicio excede el horario permitido.");
        }

        $overlapQuery = $pdo->prepare(
            "SELECT id FROM {$prefix}citas " .
            "WHERE barbero_id = :barbero_id AND fecha = :fecha AND estado <> 'cancelada' " .
            "AND hora_inicio < :hora_fin AND hora_fin > :hora_inicio LIMIT 1"
        );
        $overlapQuery->execute([
            ":barbero_id" => $barberId,
            ":fecha" => $date,
            ":hora_fin" => $end->format("H:i:s"),
            ":hora_inicio" => $start->format("H:i:s")
        ]);
        if ($overlapQuery->fetchColumn()) {
            throw new InvalidArgumentException("Ese horario acaba de ocuparse. Actualiza los horarios y elige otro.");
        }

        $insert = $pdo->prepare(
            "INSERT INTO {$prefix}citas " .
            "(nombre_cliente, telefono_cliente, barbero_id, servicio_id, fecha, hora_inicio, hora_fin, estado) " .
            "VALUES (:nombre_cliente, :telefono_cliente, :barbero_id, :servicio_id, :fecha, :hora_inicio, :hora_fin, :estado)"
        );
        $insert->execute([
            ":nombre_cliente" => $name,
            ":telefono_cliente" => $phone,
            ":barbero_id" => $barberId,
            ":servicio_id" => $serviceId,
            ":fecha" => $date,
            ":hora_inicio" => $start->format("H:i:s"),
            ":hora_fin" => $end->format("H:i:s"),
            ":estado" => $status
        ]);

        $appointmentId = (int) $pdo->lastInsertId();
        $pdo->commit();
        return $appointmentId;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
}
