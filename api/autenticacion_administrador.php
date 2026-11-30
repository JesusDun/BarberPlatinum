<?php
require_once __DIR__ . "/funciones_administrador.php";

try {
    if ($_SERVER["REQUEST_METHOD"] === "GET") {
        $userCount = (int) $pdo->query("SELECT COUNT(*) FROM {$prefix}usuarios")->fetchColumn();
        admin_json_response([
            "authenticated" => !empty($_SESSION["admin_user_id"]),
            "username" => isset($_SESSION["admin_username"]) ? $_SESSION["admin_username"] : null,
            "csrfToken" => $_SESSION["admin_csrf"],
            "setupRequired" => $userCount === 0,
            "setupAvailable" => $userCount === 0 && (
                admin_is_local_request() ||
                (getenv("BP_ADMIN_SETUP_KEY") !== false && getenv("BP_ADMIN_SETUP_KEY") !== "")
            )
        ]);
    }

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        admin_json_response(["error" => "Método no permitido."], 405);
    }

    admin_require_csrf();
    $data = json_decode(file_get_contents("php://input"), true);
    if (!is_array($data)) {
        admin_json_response(["error" => "La solicitud no es válida."], 400);
    }

    $action = isset($data["action"]) ? $data["action"] : "login";
    if ($action === "logout") {
        admin_require_login();
        $_SESSION = [];
        session_regenerate_id(true);
        $_SESSION["admin_csrf"] = bin2hex(random_bytes(32));
        admin_json_response(["message" => "Sesión cerrada.", "csrfToken" => $_SESSION["admin_csrf"]]);
    }

    if ($action !== "login") {
        admin_json_response(["error" => "La acción solicitada no es válida."], 400);
    }

    $login = isset($data["login"]) && is_string($data["login"]) ? trim($data["login"]) : "";
    $password = isset($data["password"]) && is_string($data["password"]) ? $data["password"] : "";
    if ($login === "" || $password === "" || strlen($login) > 190 || strlen($password) > 4096) {
        admin_json_response(["error" => "Escribe tu usuario o correo y contraseña."], 400);
    }

    $stmt = $pdo->prepare(
        "SELECT id, usuario, password_hash FROM {$prefix}usuarios " .
        "WHERE usuario = :username OR correo = :email LIMIT 1"
    );
    $stmt->execute([":username" => $login, ":email" => $login]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user || !password_verify($password, $user["password_hash"])) {
        admin_json_response(["error" => "Usuario o contraseña incorrectos."], 401);
    }

    session_regenerate_id(true);
    $_SESSION["admin_user_id"] = (int) $user["id"];
    $_SESSION["admin_username"] = $user["usuario"];
    $_SESSION["admin_csrf"] = bin2hex(random_bytes(32));
    admin_json_response([
        "authenticated" => true,
        "username" => $user["usuario"],
        "csrfToken" => $_SESSION["admin_csrf"]
    ]);
} catch (PDOException $error) {
    error_log("Error en autenticación del panel: " . $error->getMessage());
    admin_json_response(["error" => "No se pudo consultar la cuenta. Verifica que la tabla bp_usuarios esté creada."], 503);
}
