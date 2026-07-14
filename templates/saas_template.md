# Шаблон SaaS Платформы (templates/saas_template.md)

Спецификация интеграции платежей, авторизации и балансов в SaaS-решениях.

## 1. Схема базы данных биллинга (PostgreSQL)

```sql
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS subscriptions (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    stripe_customer_id VARCHAR(255),
    plan_type VARCHAR(64) NOT NULL, -- pro, enterprise
    status VARCHAR(64) NOT NULL, -- active, canceled, unpaid
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payments (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) REFERENCES users(id),
    amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    gateway VARCHAR(64) NOT NULL, -- stripe (https://stripe.com), cryptobot (https://help.send.tg/en/articles/10279948-crypto-pay-api), anore.cc/platega (https://platega.io)
    gateway_payment_id VARCHAR(255) UNIQUE,
    status VARCHAR(64) NOT NULL, -- success, pending, failed
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
```
