<?php
// api/categories.php

require_once 'config.php';

require_auth(); // Protect this endpoint

$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : null;

try {
    switch ($method) {
        case 'GET':
            if ($id) {
                // Get a single category
                $stmt = $pdo->prepare("SELECT * FROM categories WHERE id = ?");
                $stmt->execute([$id]);
                $category = $stmt->fetch();
                if ($category) {
                    send_json_response(200, $category);
                } else {
                    send_json_response(404, ['message' => 'Category not found.']);
                }
            } else {
                // Get all categories
                $stmt = $pdo->query("SELECT * FROM categories ORDER BY name ASC");
                $categories = $stmt->fetchAll();
                send_json_response(200, $categories);
            }
            break;

        case 'POST':
            $data = json_decode(file_get_contents('php://input'));

            if (empty(trim($data->name ?? ''))) {
                send_json_response(400, ['message' => 'Category name is required.']);
            }

            $stmt = $pdo->prepare("INSERT INTO categories (name, description) VALUES (?, ?)");
            $stmt->execute([$data->name, $data->description ?? null]);

            send_json_response(201, ['message' => 'Category created successfully.', 'id' => $pdo->lastInsertId()]);
            break;

        case 'PUT':
            if (!$id) {
                send_json_response(400, ['message' => 'Category ID is required for update.']);
            }
            $data = json_decode(file_get_contents('php://input'), true); // true for associative array

            if (empty(trim($data['name'] ?? ''))) {
                send_json_response(400, ['message' => 'Category name is required.']);
            }

            $stmt = $pdo->prepare("UPDATE categories SET name = ?, description = ? WHERE id = ?");
            $stmt->execute([$data['name'], $data['description'] ?? null, $id]);

            if ($stmt->rowCount() > 0) {
                log_activity($pdo, 'Updated Category', "Category '{$data['name']}' (ID: $id) was updated.");
                send_json_response(200, ['message' => 'Category updated successfully.']);
            } else {
                send_json_response(200, ['message' => 'Category data is the same, no update performed.']);
            }
            break;

        case 'DELETE':
            if (!$id) {
                send_json_response(400, ['message' => 'Category ID is required for deletion.']);
            }

            // Get category name for logging
            $stmt = $pdo->prepare("SELECT name FROM categories WHERE id = ?");
            $stmt->execute([$id]);
            $categoryToDelete = $stmt->fetch();

            if (!$categoryToDelete) {
                send_json_response(404, ['message' => 'Category not found.']);
            }

            $stmt = $pdo->prepare("DELETE FROM categories WHERE id = ?");
            $stmt->execute([$id]);

            if ($stmt->rowCount() > 0) {
                log_activity($pdo, 'Deleted Category', "Category '{$categoryToDelete['name']}' (ID: $id) was deleted.");
                send_json_response(200, ['message' => 'Category deleted successfully.']);
            } else {
                send_json_response(404, ['message' => 'Category not found.']);
            }
            break;

        default:
            send_json_response(405, ['message' => 'Method Not Allowed']);
            break;
    }
} catch (PDOException $e) {
    send_json_response(500, ['message' => 'Database error.']);
}
?>