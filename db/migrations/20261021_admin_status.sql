UPDATE bp_citas
SET estado = 'pendiente'
WHERE estado IS NULL OR estado = '';

ALTER TABLE bp_citas
MODIFY estado ENUM('pendiente', 'confirmada', 'completada', 'cancelada')
NOT NULL DEFAULT 'pendiente';
