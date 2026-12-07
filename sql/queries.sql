-- (a) PENDING transfers older than 1 hour
SELECT t.id, c.name AS customer, r.name AS recipient, t.amount, t.created_at
FROM transfers t
JOIN customers c ON c.id = t.customer_id
JOIN recipients r ON r.id = t.recipient_id
WHERE t.status = 'PENDING' AND t.created_at < NOW() - INTERVAL '1 hour';

-- (b) This month's totals per customer, highest first
SELECT c.name, SUM(t.amount) AS total_amount, SUM(t.fee) AS total_fees
FROM transfers t
JOIN customers c ON c.id = t.customer_id
WHERE t.created_at >= date_trunc('month', NOW(), 'Africa/Harare')
  AND t.status IN ('PENDING', 'PAID')
GROUP BY c.id, c.name
ORDER BY total_amount DESC;

-- (c) Customers who have never sent a transfer
SELECT c.id, c.name
FROM customers c
LEFT JOIN transfers t ON t.customer_id = c.id
WHERE t.id IS NULL;