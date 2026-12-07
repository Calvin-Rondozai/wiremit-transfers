CREATE TABLE customers (
    id    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name  TEXT NOT NULL
);

CREATE TABLE recipients (
    id           INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id  INT NOT NULL REFERENCES customers(id),
    name         TEXT NOT NULL,
    UNIQUE (id, customer_id)
);

CREATE TABLE transfers (
    id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id   INT NOT NULL REFERENCES customers(id),
    recipient_id  INT NOT NULL,
    amount        NUMERIC(10,2) NOT NULL CHECK (amount BETWEEN 10 AND 1000),
    fee           NUMERIC(10,2) NOT NULL CHECK (fee >= 2),
    total         NUMERIC(10,2) NOT NULL CHECK (total = amount + fee),
    status        TEXT NOT NULL DEFAULT 'PENDING'
                  CHECK (status IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- the recipient must belong to this customer
    FOREIGN KEY (recipient_id, customer_id) REFERENCES recipients (id, customer_id)
);

INSERT INTO customers (name) VALUES
('Tendai Moyo'), ('Chipo Dube'), ('Farai Ncube'), ('Rudo Sibanda');

INSERT INTO recipients (customer_id, name) VALUES
(1, 'Mary Moyo'), (1, 'John Moyo'), (2, 'Grace Dube'), (3, 'Peter Ncube');

INSERT INTO transfers (customer_id, recipient_id, amount, fee, total, status, created_at) VALUES
(1, 1,  100,  3.00,  103.00, 'PENDING',   NOW() - INTERVAL '3 hours'),
(1, 2,   50,  2.00,   52.00, 'PAID',      NOW() - INTERVAL '2 days'),
(1, 1,  200,  6.00,  206.00, 'PAID',      NOW() - INTERVAL '40 days'),
(2, 3,  500, 15.00,  515.00, 'PENDING',   NOW() - INTERVAL '10 minutes'),
(2, 3, 1000, 30.00, 1030.00, 'PAID',      NOW() - INTERVAL '5 hours'),
(2, 3,   80,  2.40,   82.40, 'FAILED',    NOW() - INTERVAL '1 day'),
(3, 4,  150,  4.50,  154.50, 'CANCELLED', NOW() - INTERVAL '3 days'),
(3, 4,  300,  9.00,  309.00, 'PENDING',   NOW() - INTERVAL '2 days'),
(3, 4,   10,  2.00,   12.00, 'PAID',      NOW() - INTERVAL '1 hour'),
(3, 4,   75,  2.25,   77.25, 'PAID',      NOW() - INTERVAL '35 days');