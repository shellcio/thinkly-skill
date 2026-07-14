# Практика DevOps и обеспечение отказоустойчивости систем

Настоящий документ содержит систематизированное руководство по методологиям Site Reliability Engineering (SRE), культуре DevOps, метрикам DORA, практикам непрерывной доставки (Continuous Delivery), администрированию Linux, контейнеризации с помощью Docker, оркестрации с помощью Kubernetes, постронию пайплайнов CI/CD и наблюдаемости (Observability).

Ссылки на разделы:
- [1. Принципы SRE и организационная культура](#1-принципы-sre-и-организационная-культура)
- [2. Метрики DORA и непрерывная доставка (Continuous Delivery)](#2-метрики-dora-и-непрерывная-доставка-continuous-delivery)
- [3. Контейнеризация с Docker](#3-контейнеризация-с-docker)
- [4. Оркестрация с Kubernetes](#4-оркестрация-с-kubernetes)
- [5. Системное администрирование Linux](#5-системное-администрирование-linux)
- [6. Методологии CI/CD и GitOps](#6-методологии-cicd-и-gitops)
- [7. Наблюдаемость (Observability) и архитектура телеметрии](#7-наблюдаемость-observability-и-архитектура-телеметрии)
- [8. Сетевое взаимодействие](#8-сетевое-взаимодействие)
- [9. Чек-лист DevOps](#9-чек-лист-devops)

---

## 1. Принципы SRE и организационная культура

Методология SRE (Site Reliability Engineering) фокусируется на применении подходов разработки к задачам администрирования.

### SLI, SLO, SLA и Error Budget
1. **SLI (Service Level Indicator - Индикатор уровня обслуживания)**:
   - Метрика работы системы в реальном времени.
   - *Формула*: SLI = (Успешные события / Всего событий) * 100%
   - *Пример*: Доля HTTP-запросов со статусом < 500, завершившихся быстрее 200 мс.
2. **SLO (Service Level Objective - Целевой показатель)**:
   - Согласованное внутри команды целевое значение SLI.
   - *Пример*: Доступность не менее 99.9% за скользящие 30 дней.
3. **SLA (Service Level Agreement - Соглашение об уровне обслуживания)**:
   - Юридическое обязательство перед клиентами. Нарушение ведет к штрафам. SLO всегда жестче, чем SLA.
4. **Error Budget (Бюджет ошибок)**:
   - Допустимый объем отказов: 100% - SLO. При SLO = 99.9% бюджет равен 0.1% (не более 43 минут простоя в месяц).
   - *Политика исчерпания*: При исчерпании бюджета блокируются релизы новых функций. Ресурс команды направляется только на задачи стабильности.

### Сокращение рутины (Toil Reduction)
- **Рутина (Toil)**: Повторяющаяся ручная работа, не приносящая долгосрочной ценности.
- **Правило 50%**: В соответствии с практиками Google SRE, не менее 50% времени инженера должно тратиться на инженерную работу (автоматизацию, улучшение архитектуры), и не более 50% - на дежурство (on-call) и разбор инцидентов.

### Безупречные постмортемы (Blameless Postmortems)
Постмортем пишется после каждого крупного инцидента без поиска виновных лиц. Проблема рассматривается как системный недостаток.
#### Структура отчета:
1. **Краткая сводка (Summary)**: Масштаб сбоя, влияние на пользователей, длительность.
2. **Хронология (Timeline)**: Запись событий от возникновения триггера до полного устранения.
3. **Анализ первопричин (Root Cause Analysis)**: Выявление причин по методу 5 Почему.
4. **План действий (Action Items)**: Задачи по устранению уязвимостей с дедлайнами и ответственными.

### Организационная культура по Веструму (Westrum Organizational Culture)
Рон Веструм установил, что культура компании определяется тем, как в ней циркулирует информация. Он выделил три типа культур:

| Характеристика | Патологическая (ориентированная на власть) | Бюрократическая (ориентированная на правила) | Генеративная (ориентированная на результат) |
| :--- | :--- | :--- | :--- |
| **Сотрудничество** | Низкое. Борьба за влияние и защита своей территории. | Умеренное. Происходит строго в рамках должностных инструкций. | Высокое. Совместная работа ради достижения общих целей. |
| **Реакция на плохие новости** | Наказание. Информацию скрывают, вестников беды наказывают. | Игнорирование. Сведения застревают в инстанциях и согласованиях. | Обучение. Сбои рассматриваются как возможность улучшить систему. |
| **Ответственность** | Уклонение. Поиск виновных при возникновении сбоев. | Узкая специализация. Забота только о своей зоне ответственности. | Разделение рисков. Ответственность за надежность лежит на всех. |
| **Межкомандные связи** | Пресекаются. Общение только через руководство. | Допускаются, но сильно забюрократизированы. | Поощряются. Прямое горизонтальное взаимодействие команд. |
| **Реакция на сбои** | Наказание и порицание виновных лиц. | Оправдание регламентами (главное, что правила не нарушены). | Анализ системных причин и изменение процессов (postmortem). |
| **Отношение к новому** | Подавление. Изменения воспринимаются как угроза власти. | Подозрение. Новые идеи нарушают регламенты. | Принятие. Инновационные подходы активно внедряются. |

Генеративная культура напрямую влияет на производительность разработки ПО и снижает уровень выгорания сотрудников. За счет высокого уровня доверия команды быстрее адаптируются к изменениям и эффективнее устраняют технические проблемы.

### Психологическая безопасность и боль от развертывания (Deployment Pain)
- **Психологическая безопасность**: Состояние, в котором сотрудники уверены, что их не осудят за ошибки. Это фундамент для генеративной культуры.
- **Боль от развертывания (Deployment Pain)**: Уровень стресса и усилий, испытываемый командой при деплое. Она является опережающим индикатором архитектурного долга. Высокая боль от развертывания коррелирует со снижением частоты релизов и накоплением крупных батчей кода, что ведет к росту аварийности.
- **Как измерять боль**:
  - Анонимные опросы разработчиков по шкале 1-5:
    1. Насколько процесс деплоя в продакшен вызывает у вас стресс или тревогу?
    2. Требует ли деплой работы во внеурочное время или по выходным?
    3. Насколько вы уверены, что деплой не приведет к сбою в продакшене?
    4. Приходится ли вам вручную выполнять рутинные действия при деплое?
  - Объективные метрики: Доля деплоев во внеурочное время, количество ручных шагов в чек-листе деплоя, время ручной проверки после выпуска.
- **Снижение боли**: Разделение деплоя (установка кода) и релиза (активация функций для клиентов) через Feature Flags и канареечные выпуски.

---

## 2. Метрики DORA и непрерывная доставка (Continuous Delivery)

Исследования DORA выделили четыре метрики для измерения эффективности разработки. Эти метрики работают как сбалансированная система показателей: скорость доставки (DF и LTFC) уравновешивается стабильностью (MTTR и CFR), что предотвращает оптимизацию скорости за счет снижения качества.

### Четыре метрики DORA
1. **Deployment Frequency (DF - Частота развертывания)**: Частота успешных выпусков в продакшен.
   - *Elite*: Несколько раз в день. *High*: 1 день - 1 неделя. *Medium*: 1 неделя - 1 месяц. *Low*: Реже 1 раза в месяц.
2. **Lead Time for Changes (LTFC - Время изменений)**: Время от первого коммита до продакшена.
   - *Elite*: < 1 часа. *High*: 1 час - 1 день. *Medium*: 1 день - 1 неделя. *Low*: > 1 недели.
3. **Mean Time to Restore (MTTR - Время восстановления)**: Время от обнаружения инцидента до восстановления работы.
   - *Elite*: < 1 часа. *High*: < 1 дня. *Medium*: 1 день - 1 неделя. *Low*: > 1 недели.
4. **Change Failure Rate (CFR - Доля неудачных изменений)**: Процент деплоев, приведших к сбоям.
   - *Elite & High*: 0-15%. *Medium*: 16-30%. *Low*: 31-45%.

### Измерение метрик DORA
События CI/CD и Git интегрируются с базой данных логов развертываний и мониторинга инцидентов.

#### Пример схемы базы данных:
```sql
CREATE TABLE git_commits (
    commit_sha VARCHAR(40) PRIMARY KEY,
    author VARCHAR(100) NOT NULL,
    committed_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE deployments (
    id SERIAL PRIMARY KEY,
    environment VARCHAR(50) NOT NULL,
    service_name VARCHAR(100) NOT NULL,
    commit_sha VARCHAR(40) NOT NULL,
    deployed_at TIMESTAMP WITH TIME ZONE NOT NULL,
    status VARCHAR(20) NOT NULL -- 'success', 'failed'
);

CREATE TABLE production_incidents (
    id SERIAL PRIMARY KEY,
    deployment_id INTEGER REFERENCES deployments(id),
    service_name VARCHAR(100) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    resolved_at TIMESTAMP WITH TIME ZONE
);
```

#### SQL-запросы (за последние 30 дней):
- **Deployment Frequency**:
```sql
SELECT DATE_TRUNC('week', deployed_at) AS deploy_week, COUNT(*) AS successful_deploys
FROM deployments WHERE environment = 'production' AND status = 'success' AND deployed_at >= NOW() - INTERVAL '30 days'
GROUP BY deploy_week ORDER BY deploy_week DESC;
```
- **Lead Time for Changes (в часах)**:
```sql
SELECT d.service_name, AVG(EXTRACT(EPOCH FROM (d.deployed_at - c.committed_at)) / 3600) AS avg_lead_time_hours
FROM deployments d JOIN git_commits c ON d.commit_sha = c.commit_sha
WHERE d.environment = 'production' AND d.status = 'success' AND d.deployed_at >= NOW() - INTERVAL '30 days'
GROUP BY d.service_name;
```
- **Mean Time to Restore (в часах)**:
```sql
SELECT service_name, AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600) AS avg_mttr_hours
FROM production_incidents WHERE resolved_at IS NOT NULL AND created_at >= NOW() - INTERVAL '30 days'
GROUP BY service_name;
```
- **Change Failure Rate (в %)**:
```sql
SELECT d.service_name,
  (COUNT(DISTINCT pi.id)::DECIMAL / NULLIF(COUNT(DISTINCT d.id), 0)) * 100 AS change_failure_rate_percent
FROM deployments d LEFT JOIN production_incidents pi ON d.id = pi.deployment_id
WHERE d.environment = 'production' AND d.deployed_at >= NOW() - INTERVAL '30 days'
GROUP BY d.service_name;
```

### Возможности непрерывной доставки (Continuous Delivery Capabilities)
1. **Управление версиями всех ресурсов**: В Git хранится код, конфигурации, инфраструктурные манифесты (IaC) и миграции БД.
2. **Автоматизация развертывания**: Деплой запускается автоматически без ручных действий.
3. **Непрерывная интеграция**: Разработчики сливают код в основную ветку ежедневно. Каждый коммит запускает автоматическую сборку и тестирование. Пайплайн выполняется менее 10 минут.
4. **Trunk-Based Development (TBD) vs GitFlow**:
   - *TBD*: Все разработчики коммитят в `main`/`trunk` (или короткоживущие ветки < 24 часов). Внедряются Feature Flags. Для реализации сложных изменений применяется практика Branch by Abstraction (проектирование временного абстрактного слоя, позволяющего параллельно использовать старый и новый код).
   - *GitFlow*: Использование долгоживущих веток (`develop`, `release`). Приводит к задержкам и сложным слияниям.

| Критерий | Trunk-Based Development | GitFlow |
| :--- | :--- | :--- |
| **Ветки** | Короткий цикл (менее 24 часов). | Длинный (дни, недели или месяцы). |
| **Интеграция** | Ежедневное слияние в основную ветку. | Слияние через цепочку веток. |
| **Конфликты** | Минимальный риск. | Высокий риск при слиянии веток. |
| **Feature Flags** | Обязательно. | Опционально. |

5. **Автоматизация тестирования**: Пирамида тестов (юнит, интеграционные, контрактные). Ошибки тестов блокируют деплой.
6. **Сдвиг безопасности влево (Shift-Left)**: Автоматические сканеры (SAST, SCA, контейнеры) встроены в CI пайплайны. Инструменты (Trivy, OWASP Dependency-Check) интегрируются на этапе pull request.

---

## 3. Контейнеризация с Docker

Контейнеризация требует минимизации размера образов, оптимизации кэширования слоев и обеспечения безопасности.

### Многоэтапные сборки (Multi-stage Builds)
Позволяют разделить компиляцию приложения и его выполнение, исключая инструменты сборки из финального образа.

#### Пример Dockerfile для Go-приложения:
```dockerfile
FROM golang:1.22-alpine AS builder
RUN apk add --no-cache git ca-certificates
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-w -s" -o main .

FROM scratch
COPY --from=builder /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=builder /app/main /main
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["/main"]
```

### Оптимизация кэширования слоев
Каждая инструкция в Dockerfile создает слой.
- **Антипаттерн**:
  ```dockerfile
  COPY . .
  RUN pip install -r requirements.txt
  ```
- **Паттерн**:
  ```dockerfile
  COPY requirements.txt .
  RUN pip install -r requirements.txt
  COPY . .
  ```

### Использование `.dockerignore`
Исключает копирование ненужных файлов (`.git`, `node_modules`, логи) в контекст сборки.
*Пример*:
```
.git
node_modules
*.log
Dockerfile
```

### Настройки Healthcheck и ограничения ресурсов
- **Healthcheck**:
  ```dockerfile
  HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3     CMD wget --no-verbose --tries=1 --spider http://localhost:8080/health || exit 1
  ```
- **Ограничения ресурсов (Compose)**:
  ```yaml
  deploy:
    resources:
      limits:
        cpus: '0.50'
        memory: 512M
      reservations:
        cpus: '0.25'
        memory: 256M
  ```

---

## 4. Оркестрация с Kubernetes

Kubernetes обеспечивает декларативное управление контейнеризированными приложениями.

### Жизненный цикл Pod (Pod Lifecycle)
1. `Pending`: Контейнеры еще не созданы (скачивается образ).
2. `Running`: Pod привязан к узлу, контейнеры запущены.
3. `Succeeded`: Контейнеры успешно завершили работу и не будут перезапускаться.
4. `Failed`: Контейнеры завершили работу с ошибкой (код выхода не равен 0).
5. `Unknown`: Состояние Pod не может быть получено.

### Различия сущностей: Deployments, StatefulSets, DaemonSets
- **Deployment**: Для приложений без сохранения состояния (stateless). Поддерживает RollingUpdate.
- **StatefulSet**: Для приложений с сохранением состояния (stateful: СУБД, кэши). Гарантирует стабильные сетевые ID и диски.
- **DaemonSet**: Запускает по одной копии Pod на всех узлах (сбор логов, мониторинг).

### Сервисы (Services) и Ingress
- `ClusterIP`: Доступ внутри кластера (дефолтный тип).
- `NodePort`: Открывает порт на каждом узле кластера.
- `LoadBalancer`: Создает внешний облачный балансировщик.
- `Ingress`: Управляет внешним доступом (L7 маршрутизация, TLS).

### Пробы Liveness, Readiness и Startup
- **Startup Probe**: Проверяет запуск приложения. Отключает другие пробы до успешного прохождения.
- **Readiness Probe**: Определяет готовность принимать трафик. При сбое IP пода удаляется из эндпоинтов сервиса.
- **Liveness Probe**: Проверяет работоспособность. При сбое Kubernetes перезапускает контейнер.

```yaml
startupProbe:
  httpGet:
    path: /healthz
    port: 8080
  failureThreshold: 30
  periodSeconds: 10
readinessProbe:
  httpGet:
    path: /ready
    port: 8080
  initialDelaySeconds: 5
  periodSeconds: 5
livenessProbe:
  httpGet:
    path: /healthz
    port: 8080
  initialDelaySeconds: 15
  periodSeconds: 10
```

### Запросы и лимиты ресурсов
- **Requests**: Ресурсы, гарантированные контейнеру на узле. Используются планировщиком.
- **Limits**: Максимальный объем ресурсов. Превышение лимита памяти ведет к OOMKilled, превышение CPU ведет к троттлингу.

---

## 5. Системное администрирование Linux

### Управление процессами и Systemd
#### Шаблон Systemd Service (`/etc/systemd/system/myapp.service`):
```ini
[Unit]
Description=My Web Application
After=network.target

[Service]
Type=simple
User=webapp
Group=webapp
WorkingDirectory=/var/www/myapp
ExecStart=/var/www/myapp/main
Restart=always
RestartSec=5
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
```

### Иерархия файловой системы (FHS)
- `/etc`: Конфигурационные файлы системы.
- `/var`: Логи (`/var/log`), базы данных, кэш.
- `/usr`: Пользовательские утилиты и исполняемые файлы.
- `/proc` и `/sys`: Виртуальные файловые системы для доступа к данным ядра и устройств.

### Сеть и брандмауэр (iptables / nftables)
*Пример nftables* для блокировки входящих портов, кроме SSH (22) и HTTP/HTTPS (80/443):
```bash
nft add table inet filter
nft add chain inet filter input { type filter hook input priority 0 \; policy drop \; }
nft add rule inet filter input ct state established,related accept
nft add rule inet filter input iif lo accept
nft add rule inet filter input tcp dport 22 accept
nft add rule inet filter input tcp dport { 80, 443 } accept
```

### Логирование (journald, logrotate)
- **journald**: Просмотр логов: `journalctl -u myapp.service -n 100 -f`.
- **logrotate**: Автоматическая ротация и сжатие логов.
  *Конфигурация* (`/etc/logrotate.d/myapp`):
  ```
  /var/log/myapp/*.log {
      daily
      rotate 7
      compress
      delaycompress
      missingok
      notifempty
      create 0640 webapp webapp
  }
  ```

### Инструменты мониторинга производительности
- `htop`: Загрузка CPU, памяти и процессы.
- `iostat`: Анализ производительности дисков и IOPS.
- `ss`: Мониторинг сетевых соединений (`ss -tulpn` показывает слушающие порты с ID процессов).
- `strace`: Трассировка системных вызовов процесса (`strace -p <PID>`).

---

## 6. Методологии CI/CD и GitOps

### GitHub Actions Workflow (Сборка, тест, сканирование)
```yaml
name: CI/CD Pipeline
on:
  push:
    branches: [ main ]
jobs:
  build-and-test:
    runs-on: ubuntu-latest
    steps:
    - name: Checkout code
      uses: actions/checkout@v4
    - name: Set up Go
      uses: actions/setup-go@v5
      with:
        go-version: '1.22'
    - name: Run Tests
      run: go test -v ./...
    - name: Security Scan (Trivy)
      uses: aquasecurity/trivy-action@master
      with:
        image-ref: 'myapp:${{ github.sha }}'
        format: 'table'
        exit-code: '1'
        severity: 'CRITICAL,HIGH'
```

### Подходы GitOps и ArgoCD
- **ArgoCD**: Инструмент доставки для Kubernetes. Отслеживает соответствие состояния кластера манифестам в Git. При расхождении (Drift) ArgoCD синхронизирует ресурсы.

### Стратегии развертывания и разделение релизов
1. **Blue-Green**: Создаются две идентичные среды: Blue (текущая стабильная) и Green (новая). Балансировщик переключает 100% трафика на Green после проверок.
2. **Canary**: Новая версия развертывается на малом проценте серверов. Трафик увеличивается постепенно.
   *Пример NGINX Ingress с канареечным весом в K8s*:
   ```yaml
   apiVersion: networking.k8s.io/v1
   kind: Ingress
   metadata:
     name: myapp-canary
     annotations:
       nginx.ingress.kubernetes.github.io/canary: "true"
       nginx.ingress.kubernetes.github.io/canary-weight: "10"
   spec:
     rules:
     - host: api.example.com
       http:
         paths:
         - path: /
           pathType: Prefix
           backend:
             service:
               name: myapp-canary-service
               port:
                 number: 80
   ```

3. **Feature Flags**: Развертывание кода в продакшене без его активации.
   *Реализация Feature Flag на Python*:
   ```python
   import hashlib

   class FeatureFlagController:
       def __init__(self, config=None):
           self.config = config or {
               "new_payment_gateway": 0.10,  # 10% пользователей
               "maintenance_mode": False
           }

       def is_enabled(self, flag_name: str, user_id: str = None) -> bool:
           flag_val = self.config.get(flag_name, False)
           if isinstance(flag_val, bool):
               return flag_val
           if isinstance(flag_val, float) and user_id is not None:
               hash_bytes = hashlib.md5(f"{user_id}:{flag_name}".encode()).digest()
               hash_val = int.from_bytes(hash_bytes[:4], byteorder="big")
               user_percent = (hash_val % 100) / 100.0
               return user_percent < flag_val
           return False
   ```

---

## 7. Наблюдаемость (Observability) и архитектура телеметрии

### Метрики: Prometheus и Grafana
Prometheus собирает числовые метрики методом опроса (Pull model).
- **Типы метрик**: `Counter` (счетчик), `Gauge` (текущее значение), `Histogram` (распределение).
- **PromQL**: `sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m])) * 100`

### Логирование и трассировка: Loki, Promtail, OpenTelemetry, Jaeger
Loki индексирует только лейблы логов. OpenTelemetry предоставляет стандарты сбора трасс (Span), Jaeger визуализирует распределенные трассировки.

### Архитектура телеметрии и проектирование обратной связи
- **Петли обратной связи**: Сбор данных -> Передача (Vector) -> Хранение (Loki) -> Анализ аномалий -> Оповещение/Автоматический откат.
- **Обнаружение аномалий на PromQL**:
  1. Выявление всплеска трафика (Z-score за 1 час):
     `abs(rate(http_requests_total[5m]) - avg_over_time(rate(http_requests_total[5m])[1h])) / stddev_over_time(rate(http_requests_total[5m])[1h]) > 3`
  2. Сравнение с прошлым днем:
     `abs(rate(http_requests_total[5m]) - rate(http_requests_total[5m] offset 1d)) / rate(http_requests_total[5m] offset 1d) > 0.3`
  3. Прогнозирование нехватки диска (линейный прогноз на 24 часа по тренду 4 часов):
     `predict_linear(node_filesystem_free_bytes{mountpoint="/"}[4h], 86400) < 0`

### Распределенная трассировка и Correlation ID
Для связывания логов разных микросервисов используется сквозной Correlation ID (Trace ID), передаваемый по стандарту W3C Trace Context (заголовок `traceparent`).
Формат заголовка `traceparent` представляет собой строку, разделенную дефисами: `00-[trace_id]-[parent_id]-[flags]`.
- `version` (2 символа): Текущая версия стандарта (всегда `00`).
- `trace_id` (32 символа): Уникальный идентификатор распределенной транзакции.
- `parent_id` (16 символов): Идентификатор текущего сегмента работы (span_id).
- `flags` (2 символа): Опции трассировки (например, `01` означает, что трассировка активна и данные записаны).

*Пример middleware для FastAPI на Python*:
```python
import contextvars
import uuid
import httpx
from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

correlation_id_ctx = contextvars.ContextVar("correlation_id", default="")

class CorrelationIdMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        corr_id = request.headers.get("X-Correlation-ID") or request.headers.get("traceparent")
        if not corr_id:
            corr_id = str(uuid.uuid4())
        
        token = correlation_id_ctx.set(corr_id)
        try:
            response: Response = await call_next(request)
            response.headers["X-Correlation-ID"] = corr_id
            return response
        finally:
            correlation_id_ctx.reset(token)

import logging
class StructuredLogger(logging.Formatter):
    def format(self, record):
        record.correlation_id = correlation_id_ctx.get()
        return super().format(record)

async def call_downstream_service(url: str) -> httpx.Response:
    corr_id = correlation_id_ctx.get()
    headers = {"X-Correlation-ID": corr_id}
    async with httpx.AsyncClient() as client:
        return await client.get(url, headers=headers)
```

---

## 8. Сетевое взаимодействие

### Сетевое рукопожатие TCP (3-Way Handshake)
1. **SYN**: Клиент отправляет пакет с флагом SYN и ISN (x).
2. **SYN-ACK**: Сервер отвечает пакетом с флагами SYN и ACK. Номер подтверждения x+1, ISN (y).
3. **ACK**: Клиент отвечает пакетом с флагом ACK и подтверждением y+1. Установлено соединение `ESTABLISHED`.

### Рукопожатие TLS 1.3
TLS 1.3 требует одну итерацию (1-RTT Key Exchange):
1. **Client Hello**: Клиент отправляет поддерживаемые шифры и генерирует Key Share (секрет Диффи-Хеллмана).
2. **Server Hello**: Сервер выбирает шифр, генерирует свою часть секрета, вычисляет сессионный ключ и отправляет зашифрованный сертификат с цифровой подписью.
3. Данные шифруются.

### Различия HTTP/2 и HTTP/3 (QUIC)
- **HTTP/2**: Использует TCP. Поддерживает мультиплексирование. Страдает от Head-of-Line Blocking при потере пакетов.
- **HTTP/3**: Использует QUIC поверх UDP. Мультиплексирование на уровне независимых потоков предотвращает Head-of-Line Blocking. Ускоряет установку соединений.

### DNS-цепочка разрешения имен
1. Запрос в локальном кэше или у локального резолвера.
2. Резолвер опрашивает Корневые серверы (`.`) для поиска зоны TLD.
3. Резолвер запрашивает TLD-серверы о серверах домена.
4. Запрос к Authoritative DNS-серверу о записи типа A.
5. Резолвер кэширует IP на время TTL и возвращает его клиенту.

---

## 9. Чек-лист DevOps

- [ ] Настроены SLO по доступности (Availability) и задержкам ответов (Latency).
- [ ] Отработана процедура отслеживания бюджета ошибок (Error Budget Policy), блокирующая релизы.
- [ ] Проводятся регулярные опросы команды для измерения боли от развертывания (Deployment Pain).
- [ ] Настроена автоматическая отправка метрик DORA (Deployment Frequency, Lead Time, MTTR, CFR) из CI/CD.
- [ ] Проекты разрабатываются на основе Trunk-Based Development с использованием Feature Flags.
- [ ] Проверки безопасности (SAST/SCA) внедрены на ранних стадиях сборки в CI (Shift-Left).
- [ ] Финальные Docker-образы не содержат инструментов сборки и запускаются не от root.
- [ ] Для всех контейнеров в Kubernetes выставлены лимиты и запросы ресурсов (requests/limits).
- [ ] Настроены пробы Startup, Readiness и Liveness для подов в Kubernetes.
- [ ] Системные логи приложений ротируются и отправляются в централизованное хранилище.
- [ ] Настроено обнаружение аномалий в PromQL по среднеквадратичному отклонению (Z-score).
- [ ] Все логи микросервисов коррелируют друг с другом благодаря Correlation ID (traceparent) в заголовках.
- [ ] Сетевой стек оптимизирован: настроены политики keep-alive и используется TLS 1.3.
