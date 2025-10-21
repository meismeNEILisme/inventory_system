<?php
// api/sales.php

require_once 'config.php';
require_auth();

$method = $_SERVER['REQUEST_METHOD'];

try {
    switch ($method) {
        case 'GET':
            // Get all sales records, joining with products to get the name
            $stmt = $pdo->query("
                SELECT s.id, s.quantity_sold, s.total_price, s.sale_date, p.name as product_name
                FROM sales s
                JOIN products p ON s.product_id = p.id
                ORDER BY s.sale_date DESC
            ");
            $sales = $stmt->fetchAll();
            send_json_response(200, $sales);
            break;

        case 'POST':
            $data = json_decode(file_get_contents('php://input'));

            if (!isset($data->product_id) || !isset($data->quantity_sold) || !is_numeric($data->quantity_sold) || $data->quantity_sold <= 0) {
                send_json_response(400, ['message' => 'Valid product ID and quantity are required.']);
            }

            $productId = (int)$data->product_id;
            $quantitySold = (int)$data->quantity_sold;

            // Use a transaction to ensure data integrity
            $pdo->beginTransaction();

            // 1. Get product price and check stock
            $stmt = $pdo->prepare("SELECT price, stock_quantity FROM products WHERE id = ? FOR UPDATE");
            $stmt->execute([$productId]);
            $product = $stmt->fetch();

            if (!$product) {
                $pdo->rollBack();
                send_json_response(404, ['message' => 'Product not found.']);
            }

            if ($product['stock_quantity'] < $quantitySold) {
                $pdo->rollBack();
                send_json_response(400, ['message' => 'Insufficient stock for this sale.']);
            }

            // 2. Update product stock
            $newStock = $product['stock_quantity'] - $quantitySold;
            $updateStmt = $pdo->prepare("UPDATE products SET stock_quantity = ? WHERE id = ?");
            $updateStmt->execute([$newStock, $productId]);

            // 3. Record the sale
            $totalPrice = $product['price'] * $quantitySold;
            $insertStmt = $pdo->prepare("INSERT INTO sales (product_id, quantity_sold, total_price) VALUES (?, ?, ?)");
            $insertStmt->execute([$productId, $quantitySold, $totalPrice]);

            // If all queries were successful, commit the transaction
            $pdo->commit();

            send_json_response(201, ['message' => 'Sale recorded successfully.']);
            break;

        default:
            send_json_response(405, ['message' => 'Method Not Allowed']);
            break;
    }
} catch (PDOException $e) {
    // If any part of the transaction fails, roll it back
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    send_json_response(500, ['message' => 'Database error during sale processing.']);
}
?>