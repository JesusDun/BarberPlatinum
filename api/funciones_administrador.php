<?php
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, private");
header("X-Content-Type-Options: nosniff");

session_name("bp_admin_session");
ini_set("session.use_strict_mode", "1");
session_set_cookie_params([
    "httponly" => true,
    "secure" => !empty($_SERVER["HTTPS"]) && $_SERVER["HTTPS"] !== "off",
    "samesite" => "Strict",
    "path" => "/"
]);
if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}

require_once __DIR__ . "/conexion_bd.php";

if (empty($_SESSION["admin_csrf"])) {
    $_SESSION["admin_csrf"] = bin2hex(random_bytes(32));
}

function admin_json_response($data, $status = 200)
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function admin_require_login()
{
    if (empty($_SESSION["admin_user_id"])) {
        admin_json_response(["error" => "Inicia sesión para continuar."], 401);
    }
}

function admin_require_csrf()
{
    $provided = isset($_SERVER["HTTP_X_CSRF_TOKEN"]) ? $_SERVER["HTTP_X_CSRF_TOKEN"] : "";
    if (!is_string($provided) || !hash_equals($_SESSION["admin_csrf"], $provided)) {
        admin_json_response(["error" => "La sesión expiró. Recarga la página e inténtalo de nuevo."], 403);
    }
}

function admin_is_local_request()
{
    $remoteAddress = isset($_SERVER["REMOTE_ADDR"]) ? $_SERVER["REMOTE_ADDR"] : "";
    return in_array($remoteAddress, ["127.0.0.1", "::1"], true);
}

function admin_setup_is_allowed($providedKey = "")
{
    $setupKey = getenv("BP_ADMIN_SETUP_KEY");
    if ($setupKey !== false && $setupKey !== "") {
        return is_string($providedKey) && hash_equals($setupKey, $providedKey);
    }
    return admin_is_local_request();
}
