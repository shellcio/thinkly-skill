# 01. Системная Архитектура и Проектирование

Этот документ определяет архитектурные стандарты разработки систем в thinkly-v2 на основе принципов Эрика Эванса (Domain-Driven Design), Роберта Мартина (Clean Architecture) и Мартина Фаулера (Patterns of Enterprise Application Architecture), а также системного мышления и DevOps.

---

## 1. Domain-Driven Design (DDD)

### 1.1. Стратегическое проектирование: Bounded Contexts и Ubiquitous Language
Единый язык (Ubiquitous Language) - это терминология, согласованная между разработчиками и бизнес-экспертами. Он исключает двусмысленность и используется в названиях классов, баз данных, API и в общении.
Ограниченный контекст (Bounded Context) задает границы применимости Единого языка. Внутри конкретного контекста каждый термин имеет уникальное значение. Например, в контексте "Оформление заказов" понятие "Пользователь" (User) имеет платежные реквизиты, а в контексте "Аутентификация" - только логин и пароль.

### 1.2. Карты контекстов (Context Mapping)
Связи между ограниченными контекстами описываются с помощью шаблонов интеграции. В этих отношениях один контекст выступает в роли поставщика (Upstream, U), а другой - в роли потребителя (Downstream, D):
1. **Предохранительный слой (Anti-Corruption Layer, ACL)**: Транслятор на стороне Downstream, защищающий домен от спагетти-кода внешних интеграций.
   - *Бизнес-сценарий*: Современная биллинговая система (D) получает данные о клиентах из старой ERP-системы (U). ACL на стороне биллинга переводит плоские SQL-записи в чистые Value Objects.
2. **Открытая служба узла (Open Host Service, OHS)**: Предоставляет стабильный API (REST, gRPC) для доступа к функционалу контекста.
   - *Бизнес-сценарий*: Сервис доставки (U) предоставляет API для отслеживания посылок другим внутренним сервисам (D).
3. **Общий язык (Published Language, PL)**: Общий формат обмена данными (JSON-схемы, Protobuf, XML).
   - *Бизнес-сценарий*: Использование Protobuf-файлов для gRPC-контрактов между заказами и оплатой.
4. **Конформист (Conformist)**: Downstream-контекст полностью принимает модель данных Upstream-контекста без преобразований.
   - *Бизнес-сценарий*: Использование API авторизации внешнего провайдера (Auth0) напрямую в наших доменных структурах.
5. **Общее ядро (Shared Kernel)**: Разделяемое подмножество доменной модели, совместно используемое двумя командами. Увеличивает зацепление (coupling).
   - *Бизнес-сценарий*: Общая библиотека типов данных или общие таблицы для пользователей в монолите.
6. **Клиент-Поставщик (Customer-Supplier)**: Отношения зависимости, где требования Downstream-команды являются приоритетом для Upstream-команды.
   - *Бизнес-сценарий*: Команда корзины (D) просит команду каталога товаров (U) добавить новое поле со скидками.
7. **Раздельные пути (Separate Ways)**: Осознанное решение отказаться от интеграции контекстов из-за высокой стоимости.
   - *Бизнес-сценарий*: Создание изолированных систем логирования для двух филиалов компании.

### 1.3. Тактическое проектирование (Tactical DDD)
* **Сущности (Entities)**: Объекты домена, обладающие уникальным идентификатором (ID). Сравнение производится строго по ID. Сущности содержат изменяемые свойства и инкапсулируют бизнес-правила.
* **Объекты-значения (Value Objects)**: Объекты без уникального идентификатора, описывающие свойства сущностей. Они полностью определяются своими свойствами и являются неизменяемыми (immutable). Валидация выполняется в конструкторе.
* **Агрегаты и Границы консистентности (Aggregates)**: Группа сущностей и объектов-значений, сгруппированных вокруг Корня Агрегата (Aggregate Root). Корень агрегата - единственная сущность, доступная извне. Ссылки между агрегатами допускаются только по ID. Агрегат гарантирует инварианты в рамках транзакции.
* **Доменные события (Domain Events)**: Запись о произошедшем бизнес-действии (например, OrderPaid). Используются для асинхронной связи между агрегатами.
* **Саги и Процесс-менеджеры (Sagas)**: Управляют распределенными транзакциями, реализуя итоговую согласованность (eventual consistency) путем вызова компенсирующих действий в случае сбоя.
* **Репозитории (Repositories)**: Интерфейс для поиска, сохранения и удаления агрегатов как если бы они находились в коллекции в оперативной памяти.
* **Фабрики (Factories)**: Инкапсулируют логику создания сложных доменных объектов.
* **Спецификации (Specifications)**: Паттерн для инкапсуляции правил бизнес-логики в отдельные переиспользуемые классы.

#### Пример реализации тактических паттернов на Python
```python
from dataclasses import dataclass
import uuid

@dataclass(frozen=True)
class Money:
    amount: float
    currency: str
    def __post_init__(self):
        if self.amount < 0: raise ValueError("Сумма не может быть отрицательной")

@dataclass(frozen=True)
class OrderCreatedEvent:
    event_id: uuid.UUID
    order_id: uuid.UUID
    total_amount: float

class Order:
    def __init__(self, order_id: uuid.UUID, customer_id: uuid.UUID, total: Money):
        self.id = order_id
        self.customer_id = customer_id
        self.total = total
        self.status = "CREATED"
        self.events = [OrderCreatedEvent(uuid.uuid4(), self.id, self.total.amount)]

    def cancel(self):
        if self.status in ["SHIPPED", "COMPLETED"]:
            raise ValueError("Невозможно отменить отправленный заказ")
        self.status = "CANCELLED"

class LargeOrderSpecification:
    def __init__(self, limit: float):
        self.limit = limit
    def is_satisfied_by(self, order: Order) -> bool:
        return order.total.amount >= self.limit
```

---

## 2. Чистая Архитектура (Clean Architecture)

### 2.1. Четыре слоя архитектуры
1. **Entities (Доменные сущности)**: Бизнес-правила предприятия. Не зависит от фреймворков, СУБД, UI и библиотек.
2. **Use Cases (Сценарии использования)**: Бизнес-правила приложения. Координируют поток данных от и к сущностям домена. Не зависят от UI и баз данных.
3. **Interface Adapters (Адаптеры интерфейсов)**: Преобразуют данные из формата сценариев во внешние форматы (контроллеры, презентеры, шлюзы репозиториев).
4. **Frameworks & Drivers (Внешние системы)**: Базы данных, веб-фреймворки, брокеры сообщений.

### 2.2. Правило зависимостей (The Dependency Rule)
Зависимости исходного кода могут быть направлены только внутрь - от внешних слоев к внутренним. Внутренние слои ничего не знают о внешних. Для вызова внешних систем применяется принцип инверсии зависимостей (DIP) через интерфейсы (порты), объявленные во внутреннем слое.

### 2.3. Взаимодействие Use Case: Interactors, Presenters, Gateways
Пример прохождения запроса:
1. HTTP-запрос от пользователя поступает в контроллер (слой Presentation).
2. Контроллер преобразует данные в Input DTO и вызывает Interactor (Use Case).
3. Interactor считывает/записывает состояние агрегатов через Gateway (порт репозитория).
4. Реализация репозитория (в слое Infrastructure) работает с БД.
5. Interactor формирует Output DTO и передает его в Presenter (порт отображения).
6. Presenter форматирует данные (например, в JSON) и возвращает ответ.

### 2.4. SOLID принципы на уровне архитектуры
* **SRP**: Разделение компонентов, обслуживающих разных акторов (например, бухгалтерию и HR).
* **OCP**: Плагинная структура архитектуры: база данных, веб-сервер и UI являются плагинами к ядру.
* **LSP**: Архитектурные компоненты взаимодействуют через стабильные контракты (интерфейсы).
* **ISP**: Клиентские классы зависят только от используемых методов (разделение репозиториев на чтение/запись).
* **DIP**: Высокоуровневые сценарии зависят от абстракций, детали реализации зависят от абстракций.

#### Пример реализации Use Case в концепции Clean Architecture
```python
from abc import ABC, abstractmethod
from typing import Dict, Any, Optional

class User:
    def __init__(self, user_id: int, email: str, status: str):
        self.id = user_id
        self.email = email
        self.status = status
    def activate(self):
        self.status = "ACTIVE"

class RegisterUserInputData:
    def __init__(self, email: str):
        self.email = email

class RegisterUserOutputData:
    def __init__(self, user_id: int, email: str, status: str):
        self.user_id = user_id
        self.email = email
        self.status = status

class RegisterUserOutputBoundary(ABC):
    @abstractmethod
    def present(self, output: RegisterUserOutputData) -> Dict[str, Any]: pass

class UserRepositoryPort(ABC):
    @abstractmethod
    def save(self, user: User) -> User: pass
    @abstractmethod
    def find_by_email(self, email: str) -> Optional[User]: pass

class RegisterUserInteractor:
    def __init__(self, repository: UserRepositoryPort, presenter: RegisterUserOutputBoundary):
        self.repository = repository
        self.presenter = presenter

    def execute(self, input_data: RegisterUserInputData) -> Dict[str, Any]:
        existing = self.repository.find_by_email(input_data.email)
        if existing: raise ValueError("Email уже занят")
        user = User(0, input_data.email, "PENDING")
        user.activate()
        saved = self.repository.save(user)
        return self.presenter.present(RegisterUserOutputData(saved.id, saved.email, saved.status))
```

---

## 3. Шаблоны архитектуры корпоративных приложений (PEAA)

### 3.1. Паттерны бизнес-логики
* **Transaction Script (Транзакционный скрипт)**: Бизнес-логика организована как единый последовательный процедурный сценарий, выполняемый за один запрос к базе данных.
* **Domain Model (Доменная модель)**: Объектно-ориентированная модель домена, содержащая данные и бизнес-поведение.
* **Table Module (Табличный модуль)**: Класс, инкапсулирующий бизнес-логику для всех записей таблицы БД. Работает напрямую с наборами данных.
* **Service Layer (Слой сервисов)**: Определяет границу приложения и координирует транзакции.

### 3.2. Паттерны доступа к данным
* **Active Record (Активная запись)**: Объект, представляющий строку в таблице БД, объединяющий данные и логику работы с БД (методы save, update, delete).
* **Data Mapper (Преобразователь данных)**: Слой маппинга, полностью изолирующий доменные сущности от механизмов доступа к БД.
* **Table Data Gateway (Шлюз к табличным данным)**: Объект, инкапсулирующий SQL-запросы для работы со всей таблицей БД (возвращает RecordSet).
* **Row Data Gateway (Шлюз к строке данных)**: Объект, представляющий собой одну строку в БД с методами CRUD, без бизнес-поведения.

### 3.3. Паттерны управления состоянием
* **Unit of Work (Единица работы)**: Отслеживает все изменения объектов в рамках одной транзакции и фиксирует их в БД одним пакетом.
* **Identity Map (Карта идентичности)**: Гарантирует, что в рамках одного сеанса для одной строки БД будет создан ровно один экземпляр объекта в памяти.
* **Lazy Load (Отложенная загрузка)**: Откладывает загрузку связанных данных из БД до момента непосредственного обращения к ним.

#### Сравнение Data Mapper и Active Record
 Критерий  Active Record  Data Mapper 
---------
 Связанность с БД  Очень высокая (домен зависит от БД)  Отсутствует (домен полностью изолирован) 
 Поддержка SRP  Низкая (бизнес-логика + SQL в одном классе)  Высокая (разделение обязанностей) 
 Тестируемость  Требует мока БД  Легко тестируется юнит-тестами 

#### Пример реализации Unit of Work и Data Mapper на Python
```python
from typing import List, Any

class Product:
    def __init__(self, product_id: int, name: str, price: float):
        self.id, self.name, self.price = product_id, name, price

class ProductMapper:
    def __init__(self, db_connection):
        self.db = db_connection
    def insert(self, p: Product):
        self.db.execute("INSERT INTO products VALUES (?, ?, ?)", (p.id, p.name, p.price))
    def update(self, p: Product):
        self.db.execute("UPDATE products SET name = ?, price = ? WHERE id = ?", (p.name, p.price, p.id))
    def delete(self, p: Product):
        self.db.execute("DELETE FROM products WHERE id = ?", (p.id,))

class UnitOfWork:
    def __init__(self, db_connection):
        self.db = db_connection
        self.new_objects, self.dirty_objects, self.removed_objects = [], [], []
        self.product_mapper = ProductMapper(db_connection)

    def register_new(self, obj): self.new_objects.append(obj)
    def register_dirty(self, obj):
        if obj not in self.dirty_objects and obj not in self.new_objects:
            self.dirty_objects.append(obj)
    def register_removed(self, obj):
        if obj in self.new_objects: self.new_objects.remove(obj); return
        if obj in self.dirty_objects: self.dirty_objects.remove(obj)
        self.removed_objects.append(obj)

    def commit(self):
        try:
            for obj in self.new_objects: self.product_mapper.insert(obj)
            for obj in self.dirty_objects: self.product_mapper.update(obj)
            for obj in self.removed_objects: self.product_mapper.delete(obj)
            self.db.commit(); self.clear()
        except Exception as e:
            self.db.rollback(); self.clear(); raise e
    def clear(self):
        self.new_objects.clear(); self.dirty_objects.clear(); self.removed_objects.clear()
```

---

## 4. Системное мышление и DevOps (The Phoenix Project, The Unicorn Project, Thinking in Systems)

### 4.1. Теория ограничений (TOC)
Теория ограничений Элияху Голдратта (Theory of Constraints) гласит, что производительность любой системы определяется ее самым слабым звеном (ограничением).
Алгоритм 5 фокусирующих шагов:
1. Идентифицировать ограничение (например, ручное тестирование релиза).
2. Максимально использовать ограничение (убрать некритичные задачи с тестировщиков).
3. Подчинить всю остальную систему ограничению (разработчики пишут код со скоростью работы тестировщиков).
4. Расширить ограничение (автоматизировать тесты).
5. Вернуться к шагу 1 (если ограничение сместилось, не допуская инерции).

### 4.2. Три Пути DevOps
* **Первый Путь: Увеличение потока (Flow)**: Лимиты на незавершенную работу (WIP limits), уменьшение размера батчей изменений, автоматизация deployment pipeline.
* **Второй Путь: Усиление обратной связи (Feedback)**: Сокращение времени получения фидбека (Shift-Left testing), использование принципа Андон (Andon Cord) для остановки сборочной линии при дефектах, сбор телеметрии.
* **Третий Путь: Культура непрерывного обучения (Continuous Learning)**: Разборы инцидентов без поиска виновных (blameless postmortems), выделение времени на рефакторинг, проведение Chaos Engineering.

### 4.3. Пять идеалов (The Unicorn Project)
1. **Локальность и простота (Locality and Simplicity)**: Внесение изменений в одну часть системы без влияния на другие.
2. **Фокус, поток и радость (Focus, Flow, and Joy)**: Фокус разработчика на создании ценности без отвлечения на бюрократию.
3. **Улучшение повседневной работы (Improvement of Daily Work)**: Приоритет устранения технического долга над созданием фич.
4. **Психологическая безопасность (Psychological Safety)**: Культура открытого обсуждения ошибок.
5. **Клиентоориентированность (Customer Focus)**: Оценка действий по их полезности конечному клиенту.

### 4.4. Системное мышление (Thinking in Systems)
Система - это совокупность взаимосвязанных элементов, организованных для достижения определенной цели.
* **Запасы (Stocks)**: Накопления ресурсов в системе (технический долг, пул нерешенных задач).
* **Потоки (Flows)**: Скорость изменения запасов (скорость написания кода, скорость исправления багов).
* **Петли обратной связи (Feedback Loops)**:
  - Балансирующие петли (отрицательная связь): стремятся поддерживать запас на стабильном уровне (автомасштабирование).
  - Усиливающие петли (положительная связь): приводят к экспоненциальному росту (рост техдолга снижает скорость разработки, порождая еще больше техдолга).
* **Точки воздействия (Leverage Points)**: Места в системе, где минимальные усилия приводят к максимальным изменениям (изменение KPI команды).

---

## 5. Матрица принятия решений (Decision Matrix)

Для выбора подходящей архитектурной парадигмы используйте следующую матрицу:

 Критерий  CRUD / Active Record  Transaction Script  Domain-Driven Design (DDD) 
------------
 **Сложность предметной области**  Крайне низкая (отображение 1:1)  Низкая/Средняя  Высокая (связанные бизнес-правила) 
 **Жизненный цикл проекта**  Менее 6-12 месяцев (MVP)  Среднесрочный (1-2 года)  Долгосрочный (3-5+ лет) 
 **Частота изменения бизнес-правил**  Низкая  Средняя  Высокая 
 **Квалификация команды**  Любой уровень (Junior+)  Middle+  Senior+ 
 **Покрываемость тестами**  Интеграционные и E2E тесты  Юнит-тесты на скрипты  Глубокие юнит-тесты доменной логики 
 **Связанность с базой данных**  Максимальная (модели ORM)  Средняя (SQL в скриптах)  Отсутствует (домен изолирован) 

### Рекомендуемые пороговые значения сложности
* **Сложность домена <= 3 (шкала 1-10)**: Используйте CRUD / Active Record.
* **Сложность домена 4-6**: Используйте Transaction Script с выделением слоя сервисов (Service Layer).
* **Сложность домена >= 7**: Используйте DDD и Clean Architecture.

---

## 6. Пример структуры каталогов (Feature-Based Modular Layout)

Рекомендуется структурировать проект по бизнес-фичам (features) вместо технических слоев.

```text
src/
 config/                     # Конфигурация приложения
 shared/                     # Общий код (базовые Entity, ValueObject, логгеры)
 modules/                    # Модули (Ограниченные контексты)
     ordering/               # Контекст оформления заказов
        domain/             # Доменный слой
           models/         # Сущности (Order, OrderItem)
           value_objects/  # Объекты-значения (Money)
           events/         # Доменные события (OrderCreated)
           repositories/   # Интерфейсы репозиториев (OrderRepositoryPort)
        application/        # Прикладной слой
           use_cases/      # Сценарии (CreateOrderInteractor)
           dtos/           # Схемы запросов и ответов (CreateOrderDTO)
           ports/          # Выходные порты (NotificationPort)
        infrastructure/     # Инфраструктурный слой
           persistence/    # Реализация репозиториев (PostgresOrderRepository)
           db_models/      # Схемы ORM таблиц базы данных
           adapters/       # Реализация внешних сервисов
        presentation/       # Слой представления (API контроллеры)
     billing/                # Контекст биллинга
```

### Чек-лист проверки кодовой базы на соответствие архитектуре
1. **Отсутствие импорта инфраструктуры в домен**: Доменный слой не должен содержать импортов из слоев `application`, `infrastructure` или `presentation` (включая фреймворки и ORM).
2. **Использование интерфейсов**: Вызов внешних систем в сценариях использования должен происходить строго через интерфейсы (порты), объявленные в слоях `domain` или `application`.
3. **Неизменяемость Value Objects**: Все объекты-значения должны быть объявлены как неизменяемые (например, `@dataclass(frozen=True)` в Python) и проходить валидацию в конструкторе.
4. **Граница транзакции**: Одна транзакция в базе данных должна изменять только один агрегат. Для обновления нескольких агрегатов используйте доменные события и асинхронную обработку.
5. **Чистота зависимостей**: Направление зависимостей должно строго соблюдаться: от слоя отображения к сценариям, и от сценариев к домену. Инфраструктура зависит от домена и прикладного слоя для реализации их интерфейсов.


---

---

## 7. Классические шаблоны проектирования GoF (Gang of Four)

Шаблоны проектирования Gang of Four (GoF) представляют собой проверенные микроархитектурные решения. В концепции Чистой Архитектуры и DDD они используются как тактические строительные блоки внутри отдельных слоев.

### 7.1. Сопоставление шаблонов GoF со слоями Чистой Архитектуры

Правильное распределение шаблонов по слоям предотвращает загрязнение бизнес-логики деталями реализации.

 Шаблон GoF  Слой в Чистой Архитектуре  Роль и применение 
---------
 Singleton  Infrastructure / Frameworks  Доступ к разделяемым ресурсам (пулы БД, клиенты очередей). 
 Factory Method  Use Cases / Infrastructure  Создание доменных сущностей или адаптеров без раскрытия классов. 
 Abstract Factory  Use Cases / Infrastructure  Создание семейств связанных объектов для внешних платформ. 
 Builder  Domain / Use Cases  Пошаговая сборка сложных агрегатов домена с валидацией инвариантов. 
 Prototype  Domain / Use Cases  Копирование доменных сущностей для безопасной модификации. 
 Adapter  Interface Adapters  Реализация интерфейсов портов репозиториев и внешних систем. 
 Bridge  Domain / Infrastructure  Отделение бизнес-логики домена от технических платформ. 
 Composite  Domain / Use Cases  Унифицированный обход древовидных иерархических структур. 
 Decorator  Use Cases / Infrastructure  Динамическое добавление сквозной логики (логирование, кэширование). 
 Facade  Interface Adapters / Infrastructure  Упрощенный интерфейс к сложным внешним библиотекам или API. 
 Flyweight  Domain / Infrastructure  Оптимизация памяти при работе с миллионами разделяемых объектов. 
 Proxy  Interface Adapters / Infrastructure  Заместитель для ленивой загрузки, контроля доступа или кэширования. 
 Observer  Use Cases / Domain  Межмодульное и внутримодульное асинхронное взаимодействие. 
 Strategy  Domain / Use Cases  Динамически сменяемые алгоритмы расчетов (скидки, налоги). 
 Command  Use Cases / Presentation  Инкапсуляция пользовательских запросов в виде объектов (CQRS, Undo). 
 State  Domain  Моделирование жизненных циклов и переходов состояний агрегатов. 
 Template Method  Domain / Use Cases  Определение скелета алгоритма с переопределением шагов в наследниках. 
 Iterator  Domain / Use Cases  Обход коллекций домена без раскрытия их внутреннего устройства. 
 Mediator  Use Cases  Координация взаимодействия независимых интеракторов. 
 Memento  Domain / Use Cases  Сохранение и восстановление состояния объектов без утечки инкапсуляции. 
 Chain of Responsibility  Use Cases / Interface Adapters  Конвейерная обработка (Middleware, последовательная валидация DTO). 
 Visitor  Domain  Добавление новых операций к объектам без изменения их классов. 
 Interpreter  Domain / Use Cases  Вычисление динамических правил скидок и поисковых выражений. 

---

### 7.2. Порождающие шаблоны (Creational Patterns)

#### 7.2.1. Singleton (Одиночка)
* **Решаемая проблема**: Гарантирует наличие одного экземпляра класса и предоставляет к нему глобальный доступ.
* **Когда использовать**: Для пулов соединений, клиентов кэша и конфигураций. Размещается строго в слое инфраструктуры.
* **Реализация (Python Double-Checked Locking)**:
```python
import threading
class DBConnection:
    _instance, _lock = None, threading.Lock()
    def __new__(cls):
        if not cls._instance:
            with cls._lock:
                if not cls._instance:
                    cls._instance = super().__new__(cls)
        return cls._instance
```
* **Реализация (Go sync.Once)**:
```go
package db
import "sync"
type Conn struct{}
var instance *Conn
var once sync.Once
func GetInstance() *Conn {
    once.Do(func() { instance = &Conn{} })
    return instance
}
```

#### 7.2.2. Factory Method (Фабричный метод)
* **Решаемая проблема**: Определяет интерфейс создания объектов, делегируя выбор конкретного типа подклассам.
* **Когда использовать**: Когда точный тип создаваемого объекта должен определяться конфигурацией во время выполнения.
* **Пример (TypeScript)**:
```typescript
interface Logger { log(m: string): void; }
class ConsoleLogger implements Logger { log(m: string) { console.log(m); } }
abstract class LoggerCreator {
    abstract create(): Logger;
    logMessage(m: string) { this.create().log(m); }
}
class ConsoleLoggerCreator extends LoggerCreator {
    create(): Logger { return new ConsoleLogger(); }
}
```

#### 7.2.3. Abstract Factory (Абстрактная фабрика)
* **Решаемая проблема**: Создание семейств связанных объектов без привязки к их конкретным классам.
* **Когда использовать**: Работа с различными СУБД (Postgres, Oracle) или платежными провайдерами.
* **Пример (Python)**:
```python
from abc import ABC, abstractmethod
class DBConnection(ABC): pass
class DBTransaction(ABC): pass
class DatabaseFactory(ABC):
    @abstractmethod
    def create_conn(self) -> DBConnection: pass
    @abstractmethod
    def create_tx(self) -> DBTransaction: pass
```

#### 7.2.4. Builder (Строитель)
* **Решаемая проблема**: Пошаговое конструирование сложного объекта с валидацией инвариантов.
* **Когда использовать**: Создание сложных агрегатов домена с большим количеством опциональных параметров.
* **Пример (TypeScript)**:
```typescript
class Order { constructor(public id: string, public items: string[]) {} }
class OrderBuilder {
    private items: string[] = [];
    constructor(private id: string) {}
    public addItem(item: string): this { this.items.push(item); return this; }
    public build(): Order {
        if (!this.items.length) throw new Error("Заказ пуст");
        return new Order(this.id, this.items);
    }
}
```

#### 7.2.5. Prototype (Прототип)
* **Решаемая проблема**: Клонирование объектов без привязки к их конкретным классам.
* **Когда использовать**: Копирование состояния агрегатов для безопасных транзакций или компенсационной логики.
* **Пример (Python)**:
```python
import copy
class OrderState:
    def __init__(self, data): self.data = data
    def clone(self): return copy.deepcopy(self)
```

---

### 7.3. Структурные шаблоны (Structural Patterns)

#### 7.3.1. Adapter (Адаптер)
* **Решаемая проблема**: Преобразует интерфейс класса к ожидаемому интерфейсу порта.
* **Когда использовать**: Интеграция внешних SDK или библиотек (Infrastructure) с кодом ядра (Use Cases).
* **Пример (TypeScript)**:
```typescript
interface SmsPort { send(to: string, text: string): void; }
class ThirdPartySmsSDK { sendSms(phone: string, body: string) {} }
class SmsAdapter implements SmsPort {
    constructor(private sdk: ThirdPartySmsSDK) {}
    send(to: string, text: string) { this.sdk.sendSms(to, text); }
}
```

#### 7.3.2. Bridge (Мост)
* **Решаемая проблема**: Разделяет абстракцию и реализацию, позволяя им изменяться независимо.
* **Когда использовать**: Отделение логики отправки уведомлений от технических каналов доставки.
* **Пример (Python)**:
```python
class Sender: send = lambda self, msg: None
class EmailSender(Sender): send = lambda self, msg: print(f"Email: {msg}")
class Notification:
    def __init__(self, sender: Sender): self.sender = sender
    def notify(self, msg): self.sender.send(msg)
```

#### 7.3.3. Composite (Компоновщик)
* **Решаемая проблема**: Группировка объектов в древовидные структуры и работа с ними через общий интерфейс.
* **Когда использовать**: Представление иерархий типа категория-продукт или дерево прав доступа.
* **Пример (TypeScript)**:
```typescript
interface Component { getPrice(): number; }
class Product implements Component { constructor(public price: number) {} getPrice() { return this.price; } }
class Box implements Component {
    private items: Component[] = [];
    add(item: Component) { this.items.push(item); }
    getPrice() { return this.items.reduce((acc, i) => acc + i.getPrice(), 0); }
}
```

#### 7.3.4. Decorator (Декоратор)
* **Решаемая проблема**: Динамическое расширение обязанностей объекта без наследования.
* **Когда использовать**: Добавление логирования, кэширования или метрик к репозиториям или Use Cases.
* **Сравнение с декораторами Python**: GoF Decorator оборачивает объект с сохранением его интерфейса через полиморфизм. Декораторы Python (`@decorator`) представляют собой функции высшего порядка для динамической обертки функций или классов без обязательного следования строгому интерфейсу.
* **Пример (Python)**:
```python
class Task:
    def execute(self): return "Запуск задачи"
class LogDecorator:
    def __init__(self, task: Task): self._task = task
    def execute(self): return f"Лог: {self._task.execute()}"
```

#### 7.3.5. Facade (Фасад)
* **Решаемая проблема**: Простой интерфейс к сложной подсистеме.
* **Когда использовать**: Обертка над сложным сторонним API или набором внутренних сервисов.
* **Пример (TypeScript)**:
```typescript
class OrderFacade {
    constructor(private db: any, private payment: any) {}
    createOrder(id: string, amount: number) {
        this.payment.charge(amount);
        this.db.save(id);
    }
}
```

#### 7.3.6. Flyweight (Приспособленец)
* **Решаемая проблема**: Разделение общего состояния для минимизации расхода памяти.
* **Когда использовать**: Работа с миллионами объектов, имеющих одинаковые неизменяемые свойства.
* **Пример (Python)**:
```python
class Currency:
    def __init__(self, code: str): self.code = code
class CurrencyFactory:
    _cache = {}
    @classmethod
    def get(cls, code: str):
        return cls._cache.setdefault(code, Currency(code))
```

#### 7.3.7. Proxy (Заместитель)
* **Решаемая проблема**: Объект-заместитель для контроля доступа или ленивой инициализации.
* **Когда использовать**: Ленивая загрузка связей из БД, контроль прав доступа, кэширование.
* **Пример (TypeScript)**:
```typescript
interface Service { request(): string; }
class RealService implements Service { request() { return "data"; } }
class ProxyService implements Service {
    private real?: RealService;
    request() { return (this.real ??= new RealService()).request(); }
}
```

---

### 7.4. Поведенческие шаблоны (Behavioral Patterns)

#### 7.4.1. Observer (Наблюдатель)
* **Решаемая проблема**: Оповещение зависимых объектов об изменении состояния наблюдаемого объекта.
* **Когда использовать**: Реализация доменных событий для ослабления связности между модулями.
* **Пример (Python)**:
```python
class EventBus:
    def __init__(self): self._listeners = []
    def subscribe(self, listener): self._listeners.append(listener)
    def publish(self, event):
        for listener in self._listeners: listener(event)
```

#### 7.4.2. Strategy (Стратегия)
* **Решаемая проблема**: Инкапсуляция семейства алгоритмов для динамической смены во время выполнения.
* **Когда использовать**: Замена условных операторов при расчете стоимости доставки, налогов или скидок.
* **Пример (TypeScript)**:
```typescript
interface Tax { calc(sum: number): number; }
class StandardTax implements Tax { calc(sum: number) { return sum * 0.13; } }
class TaxCalculator {
    constructor(private tax: Tax) {}
    calc(sum: number) { return this.tax.calc(sum); }
}
```

#### 7.4.3. Command (Команда)
* **Решаемая проблема**: Превращает запросы в отдельные объекты, поддерживая очереди и логирование.
* **Когда использовать**: Реализация CQRS-команд в прикладном слое и поддержка отката операций (Undo).
* **Пример (Python)**:
```python
class Command:
    def execute(self): raise NotImplementedError
    def undo(self): raise NotImplementedError
```

#### 7.4.4. State (Состояние)
* **Решаемая проблема**: Изменение поведения объекта при изменении его внутреннего состояния.
* **Когда использовать**: Реализация конечного автомата жизненного цикла доменных сущностей (заказы, транзакции).
* **Пример конечного автомата заказа (TypeScript)**:
```typescript
interface State { pay(o: Order): void; }
class Order {
    constructor(public state: State) {}
    pay() { this.state.pay(this); }
}
class CreatedState implements State {
    pay(o: Order) { o.state = new PaidState(); }
}
class PaidState implements State {
    pay(o: Order) { throw new Error("Заказ уже оплачен"); }
}
```

#### 7.4.5. Template Method (Шаблонный метод)
* **Решаемая проблема**: Шаблон структуры алгоритма с возможностью переопределения шагов в подклассах.
* **Когда использовать**: Стандартизация процессов с сохранением гибкости отдельных шагов (например, парсинг данных).
* **Пример (Python)**:
```python
class FileParser:
    def run(self, path):
        data = self._read(path)
        self._save(data)
    def _read(self, path): raise NotImplementedError
    def _save(self, data): print("Сохранено в базу")
```

#### 7.4.6. Iterator (Итератор)
* **Решаемая проблема**: Обход элементов коллекции без раскрытия деталей ее внутренней структуры.
* **Когда использовать**: Для последовательного чтения элементов сложных доменных агрегатов.
* **Пример (TypeScript)**:
```typescript
interface Iterator<T> { hasNext(): boolean; next(): T; }
```

#### 7.4.7. Mediator (Посредник)
* **Решаемая проблема**: Ослабление связности между классами за счет организации общения через посредника.
* **Когда использовать**: Координация сложных сценариев взаимодействия между Use Cases или UI-компонентами.
* **Пример (Python)**:
```python
class Mediator:
    def __init__(self, a, b): self.a, self.b = a, b
    def notify(self, sender, event):
        if event == "click": self.b.enable()
```

#### 7.4.8. Memento (Хранитель)
* **Решаемая проблема**: Фиксация и восстановление состояния объекта без нарушения инкапсуляции.
* **Когда использовать**: Создание резервных копий сущностей перед проведением рискованных операций.
* **Пример (TypeScript)**:
```typescript
class Snapshot { constructor(public readonly state: string) {} }
class Originator {
    private state!: string;
    save() { return new Snapshot(this.state); }
    restore(s: Snapshot) { this.state = s.state; }
}
```

#### 7.4.9. Chain of Responsibility (Цепочка обязанностей)
* **Решаемая проблема**: Передача запроса по цепочке потенциальных обработчиков.
* **Когда использовать**: Конвейерная обработка (Middleware, фильтрация запросов, цепочки валидации).
* **Пример (Python)**:
```python
class Handler:
    def __init__(self, next_handler=None): self.next = next_handler
    def handle(self, req):
        if self.next: return self.next.handle(req)
        return True
```

#### 7.4.10. Visitor (Посетитель)
* **Решаемая проблема**: Добавление операций к классам объектов без изменения самих классов.
* **Когда использовать**: Экспорт дерева объектов в XML, JSON или генерация отчетов.
* **Пример (TypeScript)**:
```typescript
interface Visitor { visit(p: Product): void; }
interface Element { accept(v: Visitor): void; }
class Product implements Element {
    constructor(public name: string) {}
    accept(v: Visitor) { v.visit(this); }
}
```

#### 7.4.11. Interpreter (Интерпретатор)
* **Решаемая проблема**: Вычисление предложений грамматики для специализированных языков.
* **Когда использовать**: Парсинг динамических правил скидок, условий акций или поисковых фильтров.
* **Пример (Python)**:
```python
class Expr:
    def interpret(self, ctx: dict) -> bool: raise NotImplementedError
```

---

### 7.5. Чек-лист применения шаблонов GoF

1. **Изоляция домена**: Одиночки (Singleton) и конкретные Фабрики не должны импортироваться в доменный слой из инфраструктуры.
2. **Использование портов**: Адаптеры (Adapter) должны строго реализовывать интерфейсы портов, объявленные во внутренних слоях.
3. **Безопасность параллелизма**: Инфраструктурные одиночки должны быть строго потокобезопасными.
4. **Принцип KISS**: Не усложняйте код шаблонами вроде Bridge или Interpreter без реальной необходимости (только при угрозе сильного дублирования).

## 8. Архитектурные характеристики и стили (Fundamentals of Software Architecture)

### 8.1. Архитектурные характеристики (-ilities)
Характеристики задают эксплуатационные требования к системе («как» она работает):
* **Scalability (Масштабируемость)** - обработка роста нагрузки путем горизонтального или вертикального расширения.
* **Elasticity (Эластичность)** - динамическое автомасштабирование ресурсов под колеблющуюся нагрузку для оптимизации затрат.
* **Availability (Доступность)** - процент времени полной работоспособности системы (измеряется в «девятках», например, 99.9%).
* **Reliability (Надежность)** - способность работать без сбоев (MTBF) и переносить отказы инфраструктуры без потери данных.
* **Security (Безопасность)** - защита данных при передаче и хранении, ролевой доступ (RBAC) и защищенный аудит.
* **Deployability (Развертываемость)** - скорость и безопасность релизов (поддержка Canary и Blue-Green обновлений, быстрый откат).
* **Testability (Тестируемость)** - простота покрытия системы тестами благодаря слабой связанности компонентов.

### 8.2. Архитектурные стили
1. **Микроядерный (Microkernel / Plug-in)** - минимальное ядро и подключаемые плагины. *Применение*: IDE, расширяемые правила импорта.
2. **Конвейерный (Pipeline / Pipes & Filters)** - последовательная обработка через фильтры, соединенные каналами. *Применение*: ETL, Middleware.
3. **Сервисный (Service-Based)** - крупные доменные сервисы с возможностью использования общей БД. *Применение*: средние проекты, миграция монолита.
4. **Событийный (Event-Driven)** - асинхронное взаимодействие через брокер. Топологии: Broker (децентрализованно) или Mediator (оркестрация). *Применение*: высоконагруженные асинхронные системы.
5. **Микросервисы (Microservices)** - слабосвязанные сервисы с изолированными БД (Database per Service) и API. *Применение*: большие домены и команды.

## 9. Сложные компромиссы и распределенные данные (Software Architecture: The Hard Parts)

### 9.1. Связанность (Coupling) и созависимость (Connascence)
* **Статическая связанность (Static)** - зависимости кода и схем данных во время сборки (библиотеки, общие базы данных).
* **Динамическая связанность (Dynamic)** - зависимости во время работы. Синхронные вызовы (HTTP, gRPC) создают жесткую временную связь, асинхронные (очереди) - ослабляют ее.
* **Созависимость (Connascence)** - метрика силы связи (изменение А требует изменения Б). Виды: статическая (по имени, типу, позиции, алгоритму) и динамическая (по порядку выполнения, времени, значениям, идентичности).

### 9.2. Транзакционные границы и распределенные саги
Распределенные данные требуют перехода от ACID к BASE (итоговая согласованность). Паттерн Сага координирует распределенные транзакции с помощью компенсирующих действий:
* **Оркестрация (Orchestration)** - центральный сервис управляет шагами саги. *Плюсы*: прозрачность процесса. *Минусы*: оркестратор может стать «божественным объектом» и точкой отказа.
* **Хореография (Choreography)** - сервисы реагируют на события друг друга децентрализованно. *Плюсы*: высокая производительность. *Минусы*: сложность мониторинга состояния.

#### Оркестратор Саги на Python
```python
from abc import ABC, abstractmethod

class SagaStep(ABC):
    @abstractmethod
    def execute(self, payload: dict) -> bool: pass
    @abstractmethod
    def compensate(self, payload: dict) -> None: pass

class OrderSagaOrchestrator:
    def __init__(self, steps: list[SagaStep]):
        self.steps = steps

    def run(self, payload: dict) -> bool:
        executed = []
        for step in self.steps:
            if not step.execute(payload):
                self._compensate(executed, payload)
                return False
            executed.append(step)
        return True

    def _compensate(self, executed: list[SagaStep], payload: dict):
        for step in reversed(executed):
            step.compensate(payload)
```

### 9.3. Двойная запись (Dual Writes) и паттерн Transactional Outbox
Запись в БД и отправка сообщения в очередь должны быть атомарными. Паттерн Transactional Outbox решает проблему двойной записи: в одной ACID-транзакции обновляются бизнес-таблицы и пишется событие в таблицу `outbox`. Фоновый релей считывает его и публикует в брокер.

#### Transactional Outbox на Python
```python
import sqlite3, json

def create_order(conn: sqlite3.Connection, order_id: str, amount: float):
    cursor = conn.cursor()
    try:
        cursor.execute("BEGIN TRANSACTION;")
        cursor.execute("INSERT INTO orders VALUES (?, ?, 'CREATED');", (order_id, amount))
        payload = json.dumps({"order_id": order_id, "amount": amount})
        cursor.execute("INSERT INTO outbox VALUES (?, 'OrderCreated', ?, 0);", (order_id, payload))
        conn.commit()
    except Exception as e:
        conn.rollback()
        raise e
```

### 9.4. Декомпозиция данных и компромиссы
* **Database per Service** - изоляция данных, доступ только через API.
* **API Composition** - сборка ответа шлюзом через параллельные запросы.
* **CQRS** - разделение моделей записи (Commands) и оптимизированного чтения (Queries).
Компромиссы документируются в ADR (Architecture Decision Records) и контролируются функциями соответствия (Fitness Functions) - автотестами архитектуры.

## 10. Прагматичные подходы к проектированию и коду (The Pragmatic Programmer)

### 10.1. Ортогональный дизайн
Проект ортогонален, если изменения в одном модуле не влияют на другие:
* Изолируйте внешние зависимости и СУБД за интерфейсами (порты/адаптеры).
* Избегайте глобального изменяемого состояния, внедряйте зависимости (DI).
* Соблюдайте Закон Деметры: общайтесь только с непосредственными соседями.

### 10.2. Трассирующие снаряды (Tracer Bullets)
* **Трассирующий снаряд** - сквозной, рабочий вертикальный срез системы от UI до БД в реальной среде. Он не выбрасывается, а дорабатывается.
* *Отличие от прототипа*: Прототип - временный макет для исследований (выбрасываемый код), а трассирующий снаряд - основа промышленной системы.

### 10.3. Доменные языки (DSL)
* **Внутренние DSL** - Fluent API на базовом языке программирования.
* **Внешние DSL** - языки со своим синтаксисом и парсером (SQL, YAML-схемы).

### 10.4. Оборонительное программирование (Defensive Programming)
* **Падать быстро (Crash Early)** - завершать работу при первом некорректном состоянии, не допуская порчи данных в БД.
* **Assertions (Утверждения)** - проверка инвариантов для выявления ошибок разработчика, а не валидации ввода.
* **Управление ресурсами** - освобождение сокетов и файлов в блоках `with` / `defer` в порядке, обратном их открытию.

### 10.5. Безопасный рефакторинг
* **Принцип двух шляп** - разделяйте добавление фич и рефакторинг во времени.
* **Покрытие тестами** - рефакторите только при наличии зеленых автотестов.
* **Микрошаги** - изменяйте код мелкими порциями, запуская тесты после каждой.
* **Устранение запахов** - боритесь с дублированием, длинными методами и Shotgun Surgery.


## 11. Управление программными проектами и методологии разработки (Brooks & Beck)

### 11.1. Классический системный инжиниринг по Фредерику Бруксу (Мифический человеко-месяц)

#### 11.1.1. Закон Брукса (Brooks' Law)
- **Формулировка**: Добавление новых разработчиков в проект, который не укладывается в сроки, делает его завершение еще более поздним.
- **Причины сбоя линейного масштабирования**:
  1. *Время на обучение (Onboarding)*: Новоприбывшие специалисты требуют отвлечения опытных разработчиков для передачи контекста и обучения кодовой базе.
  2. *Коммуникационный взрыв*: Количество каналов связи в команде растет по формуле N * (N - 1) / 2, где N - количество человек. При росте команды затраты времени на совещания, согласования и синхронизацию начинают превышать полезное время кодирования.
- **Практические выводы для архитектора**:
  - Декомпозируйте систему на слабосвязанные модули с четкими интерфейсами (API, контракты). Это позволяет параллельно вести разработку изолированным мини-группам без постоянной синхронизации.
  - Используйте строгое версионирование внутренних пакетов и API.

#### 11.1.2. Концептуальная целостность (Conceptual Integrity)
- **Суть**: Простота и согласованность дизайна системы важнее, чем обилие разрозненных функций. В системе должен четко прослеживаться единый архитектурный замысел.
- **Разделение ролей**: Архитектура (что должно происходить на концептуальном уровне) должна быть отделена от реализации (конкретного кода). Архитектуру должны определять один или максимум два человека для сохранения целостности. Реализацией занимается вся команда.
- **Эффект второй системы (Second-System Effect)**:
  - *Суть*: Вторая разработанная архитектором система является самой перегруженной и сложной, так как в нее пытаются включить все идеи, от которых пришлось отказаться в первой системе из-за нехватки времени или жестких лимитов.
  - *Решение*: Архитектор должен сознательно проявлять минимализм и жесткий самоконтроль. Каждая функция должна проходить строгий отбор на соответствие концептуальному ядру.

#### 11.1.3. Организационная структура «Хирургическая бригада» (Surgical Team)
- **Проблема**: Коммуникационный взрыв при росте команды снижает производительность.
- **Решение**: Вместо плоской команды из N программистов, пишущих код параллельно, создается компактная группа, организованная вокруг одного ведущего разработчика (хирурга):
  1. *Хирург (Chief Programmer)*: Пишет весь основной код системы, проектирует логику.
  2. *Соведущий / Ассистент (Co-pilot)*: Проводит ревью, страхует хирурга, готов заменить его при необходимости.
  3. *Архитектор (System Architect)*: Проектирует концептуальную модель и интерфейсы.
  4. *Инструментальщик (Tools Specialist)*: Обеспечивает команду скриптами автоматизации, CI/CD, средами тестирования.
  5. *Тестировщик (QA)*: Пишет тесты, проверяет крайние сценарии.
  6. *Редактор/Документатор (Technical Writer)*: Описывает API, ведет техническую документацию.
- **Вывод**: Это минимизирует количество связей. Внешние команды общаются только с хирургом или архитектором, исключая лишний шум.

#### 11.1.4. Принцип «Построй одну версию, чтобы выбросить» (Build One to Throw Away)
- **Суть**: Первую пилотную версию сложного программного обеспечения (прототип) всегда приходится выбрасывать и переписывать заново. Только в процессе создания первой версии команда начинает понимать реальные требования, архитектурные ограничения и подводные камни предметной области.
- **Применение**: Использовать Tracer Bullets (трассирующие снаряды) для проверки гипотез на ранних стадиях, не пытаясь сразу строить финальную архитектуру вокруг непроверенных предположений.

#### 11.1.5. Отсутствие серебряных пуль (No Silver Bullet)
- **Классификация сложности ПО**:
  1. *Сущностная сложность (Essence)*: Трудность, имманентно присущая самой предметной области (бизнес-логика, сложные взаимосвязи сущностей, математические алгоритмы). Она не может быть устранена никаким инструментом или языком программирования.
  2. *Случайная сложность (Accident)*: Сложность, вызванная несовершенством текущих технологий программирования (ручное управление памятью, отсутствие библиотек, неудобный синтаксис, ручная сборка).
- **Вывод**: Развитие технологий (IDE, языки высокого уровня, AI-помощники) снижает только случайную сложность. Для победы над сущностной сложностью архитектор должен проектировать чистые концептуальные модели предметной области (DDD).

### 11.2. Экстремальное программирование по Кенту Беку (Extreme Programming - XP)

#### 11.2.1. 12 базовых практик XP

1. **Игра в планирование (Planning Game)**:
   - Бизнес-заказчик определяет приоритеты и бизнес-требования в виде пользовательских историй (User Stories).
   - Техническая команда оценивает трудоемкость и определяет технические риски.
   - Планирование ведется небольшими итерациями.

2. **Короткие релизы (Small Releases)**:
   - Доставка ценности пользователям происходит как можно чаще (каждые 1-2 недели).
   - Каждый релиз должен представлять собой завершенную рабочую систему, приносящую пользу.

3. **Системная метафора (System Metaphor)**:
   - Вся команда (включая заказчика) разделяет единую, понятную аналогию архитектуры системы. Метафора задает правила именования классов, модулей и методов (Ubiquitous Language в DDD).

4. **Простой дизайн (Simple Design)**:
   - Код должен решать исключительно текущие задачи текущей итерации.
   - Запрещено проектирование на будущее про запас (принцип YAGNI - You Aren't Gonna Need It). Дизайн должен проходить 4 критерия простоты Бека:
     1. Прохождение всех тестов.
     2. Отсутствие дублирования кода.
     3. Выражение намерений автора (читаемость кода).
     4. Минимальное количество классов и методов.

5. **Тестирование (Testing)**:
   - Написание автоматических тестов перед написанием кода (TDD - Test-Driven Development).
   - Непрерывный запуск тестов при каждом изменении. Если тесты не прошли, код не считается рабочим.

6. **Постоянный рефакторинг (Refactoring)**:
   - Регулярное улучшение внутренней структуры кода без изменения внешнего поведения.
   - Проводится постоянно мелкими шагами для борьбы с энтропией и поддержания простоты дизайна.

7. **Парное программирование (Pair Programming)**:
   - Весь продуктовый код пишется двумя разработчиками за одним рабочим местом.
   - *Роли*:
     - Ведущий (Driver): Фокусируется непосредственно на написании кода (тактический уровень).
     - Штурман (Navigator): Анализирует общую картину, ищет ошибки проектирования, проверяет крайние сценарии и планирует следующие шаги (стратегический уровень).
   - В паре снижается количество ошибок и ускоряется обмен знаниями.

8. **Коллективное владение кодом (Collective Ownership)**:
   - Любой разработчик имеет право и обязан изменять любую часть кодовой базы для исправления багов или рефакторинга.
   - Исключается появление «бутылочных горлышек», когда только один человек знает устройство конкретного модуля.

9. **Непрерывная интеграция (Continuous Integration)**:
   - Разработчики интегрируют свои изменения в основную ветку (trunk) несколько раз в день.
   - Каждая интеграция автоматически собирается и проходит полный цикл тестирования.

10. **40-часовая рабочая неделя (40-Hour Week)**:
    - Запрет на постоянные сверхурочные работы (overtime). Уставшие разработчики пишут некачественный код, порождая скрытые дефекты и снижая общую скорость команды в долгосрочной перспективе.

11. **Заказчик в команде (On-Site Customer)**:
    - Представитель бизнеса постоянно присутствует в рабочей зоне команды разработчиков для оперативного ответа на вопросы и валидации требований.

12. **Стандарты кодирования (Coding Standards)**:
    - Вся кодовая база оформляется по единым строгим правилам, согласованным всей командой. Это необходимо для обеспечения возможности коллективного владения кодом и его легкого чтения.

### 11.3. Принципы эффективной коммуникации и кодинга для ИИ-агентов

1. **Код как средство общения (Code as Communication)**:
   - Написание чистого, самодокументированного кода важнее написания обширных внешних комментариев.
   - Переменные и методы должны иметь четкие говорящие имена, соответствующие системной метафоре (DDD Ubiquitous Language).
2. **Итеративная разработка и обратная связь (Continuous Feedback)**:
   - Вместо создания больших кусков функционала за один раз, разделяйте задачи на мелкие шаги с демонстрацией промежуточных результатов.
3. **Бескомпромиссная простота (Simplicity First)**:
   - Руководствоваться правилом YAGNI при получении запроса. Не додумывать функционал, не описанный пользователем в явном виде.
