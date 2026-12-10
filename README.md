# Wiremit Transfers

A first version of a money transfer service: Flask API, PostgreSQL and a simple web page.

Fee: 3% of the amount, minimum USD 2.00. Amounts: USD 10 to USD 1,000.

## Start the service

You need Git and Docker Desktop (running).

    git clone https://github.com/Calvin-Rondozai/wiremit-transfers.git
    cd wiremit-transfers
    cp .env.example .env
    docker compose up -d --build

Open http://localhost:5000. The schema and sample data load automatically on the first start.

## Run the tests

    docker compose run --rm --build api python -m pytest -v

GitHub Actions also runs them on every push.

## Run the three queries

    docker compose exec db psql -U wiremit -d wiremit -f /queries.sql

## Stop or reset

    docker compose down      # stop
    docker compose down -v   # stop and erase the data

## Endpoints

| Endpoint                              | Purpose                                                    |
| ------------------------------------- | ---------------------------------------------------------- |
| GET /health                           | Check the API and database                                 |
| POST /transfers                       | Create a transfer (customerId, recipientId, amount)        |
| GET /transfers/{id}                   | View one transfer                                          |
| PATCH /transfers/{id}/cancel          | Cancel a PENDING transfer                                  |
| GET /customers/{id}/transfers?status= | A customer's transfers, newest first                       |
| GET /customers                        | Used by the web page                                       |
| GET /customers/{id}/recipients        | Used by the web page                                       |
| GET /fees?amount=                     | Preview the fee and total                                  |
| GET /transfers?status=&search=        | All transfers (would need an admin login in a real system) |

## Fee calculation fix

The original function had these problems:

| Problem                                | Effect                            | Fix                       |
| -------------------------------------- | --------------------------------- | ------------------------- |
| Multiplied by 0.3                      | Charged 30% instead of 3%         | Use 0.03                  |
| `fee == 2` compares instead of assigns | The minimum fee was never applied | `fee = MINIMUM_FEE`       |
| `round(fee)` rounds to whole dollars   | Cents were lost                   | Round to 2 decimal places |

I also switched to `Decimal`, because floats can cause small errors with money. The five cases from the brief are tested in `tests/test_fees.py`.

## Where I focused and why

I chose backend development because I enjoy working on the logic and problem-solving that make applications work reliably. I am particularly interested in how APIs, databases and business rules work together, especially in systems that handle money, where accuracy and data integrity are essential. I saw this practical as an opportunity to apply my skills in these areas while building a service that is reliable, well-tested and easy to maintain. I added a simple web page so the service is easy to use and demonstrate.

## Assumptions

- Money uses Decimal and NUMERIC so calculations are exact.
- Fees are rounded half up to the nearest cent.
- Amounts have at most 2 decimal places.
- Monthly totals count PENDING and PAID only, using Harare time.
- amount must be a JSON number, not text.
- An unknown customer gives 400 when creating a transfer and 404 when listing.
- The status filter must be in capitals, for example PENDING.

## Not finished

All the required coding tasks are in place. Outside the brief's scope, there is no login, no way to add recipients, and no payment provider to mark transfers PAID or FAILED.

## What I would do next

- Add login, so customers only see their own transfers.
- Prevent duplicate transfers with an idempotency key.
- Use a separate test database, as tests currently add transfers to the local one.
- Run the API with a production server such as Gunicorn.
- Return a clear JSON error on every endpoint if the database is down (only /health does now).
