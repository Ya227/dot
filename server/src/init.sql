-- Таблица пользователей
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    avatar_url TEXT,
    subscription_status VARCHAR(50) DEFAULT 'free',
    ai_requests_count INT DEFAULT 0,
    free_ai_dream_id UUID,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS free_ai_dream_id UUID;

-- Browser refresh sessions; only SHA-256 hashes of refresh tokens are stored.
CREATE TABLE IF NOT EXISTS auth_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_expiry ON auth_sessions (expires_at);

-- Таблица мечт
CREATE TABLE IF NOT EXISTS dreams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    image_url TEXT,
    target_date DATE,
    is_ai_generated BOOLEAN DEFAULT FALSE,
    dream_status VARCHAR(50) DEFAULT 'active',
    plan_status VARCHAR(50) DEFAULT 'draft',
    progress INT DEFAULT 0,
    dream_board_saved BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE dreams ADD COLUMN IF NOT EXISTS dream_board_saved BOOLEAN NOT NULL DEFAULT FALSE;

-- Карточки доски мечты. Фото хранятся сжатым data URL в content.
CREATE TABLE IF NOT EXISTS dream_board_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dream_id UUID NOT NULL REFERENCES dreams(id) ON DELETE CASCADE,
    item_key VARCHAR(100) NOT NULL,
    item_order INT NOT NULL,
    item_type VARCHAR(20) NOT NULL CHECK (item_type IN ('photo', 'sticker', 'link')),
    content TEXT NOT NULL,
    title TEXT,
    x DOUBLE PRECISION NOT NULL,
    y DOUBLE PRECISION NOT NULL,
    width DOUBLE PRECISION NOT NULL,
    height DOUBLE PRECISION NOT NULL,
    color VARCHAR(100),
    text_color VARCHAR(100),
    shape VARCHAR(20),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (dream_id, item_key)
);

CREATE INDEX IF NOT EXISTS idx_dream_board_items_order
    ON dream_board_items (dream_id, item_order);

-- Таблица этапов плана
CREATE TABLE IF NOT EXISTS plan_stages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dream_id UUID REFERENCES dreams(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    stage_order INT NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    progress INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Таблица задач
CREATE TABLE IF NOT EXISTS plan_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stage_id UUID REFERENCES plan_stages(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    is_completed BOOLEAN DEFAULT FALSE,
    is_ai_generated BOOLEAN DEFAULT FALSE,
    deadline DATE,
    task_order INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Временные предложения AI-корректировки; в основной план попадают только после подтверждения.
CREATE TABLE IF NOT EXISTS plan_ai_proposals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dream_id UUID NOT NULL REFERENCES dreams(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    draft JSONB NOT NULL CHECK (jsonb_typeof(draft) = 'object'),
    source_plan_fingerprint TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_plan_ai_proposals_expiry
    ON plan_ai_proposals (expires_at);

-- История диалога о мечте; черновики хранятся вместе с сообщениями.
CREATE TABLE IF NOT EXISTS dream_chat_messages (
    id BIGSERIAL PRIMARY KEY,
    dream_id UUID NOT NULL REFERENCES dreams(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    text TEXT NOT NULL,
    plan JSONB,
    proposal_id UUID,
    confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_dream_chat_messages_history
    ON dream_chat_messages (dream_id, user_id, id);

-- Таблица привычек
CREATE TABLE IF NOT EXISTS habits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    dream_id UUID REFERENCES dreams(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    frequency VARCHAR(50) DEFAULT 'daily',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE habits ADD COLUMN IF NOT EXISTS is_ai_generated BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS habit_completions (
    habit_id UUID NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
    completed_on DATE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT habit_completions_habit_date_unique UNIQUE (habit_id, completed_on)
);

CREATE INDEX IF NOT EXISTS idx_habit_completions_completed_on
    ON habit_completions (completed_on, habit_id);

-- История активности. В habits даты создания и изменения хранятся в UTC.
CREATE TABLE IF NOT EXISTS habit_activity_periods (
    habit_id UUID NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    CHECK (ended_at IS NULL OR ended_at >= started_at)
);

CREATE UNIQUE INDEX IF NOT EXISTS habit_one_open_period
    ON habit_activity_periods (habit_id) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS habit_periods_by_start
    ON habit_activity_periods (habit_id, started_at);

CREATE OR REPLACE FUNCTION record_habit_activity_period() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.is_active IS NOT DISTINCT FROM NEW.is_active THEN
        RETURN NEW;
    END IF;
    IF NEW.is_active THEN
        INSERT INTO habit_activity_periods (habit_id, started_at)
        VALUES (NEW.id, CASE WHEN TG_OP = 'INSERT'
            THEN COALESCE(NEW.created_at AT TIME ZONE 'UTC', clock_timestamp())
            ELSE clock_timestamp() END);
    ELSE
        UPDATE habit_activity_periods SET ended_at = clock_timestamp()
        WHERE habit_id = NEW.id AND ended_at IS NULL;
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER track_habit_activity
AFTER INSERT OR UPDATE OF is_active ON habits
FOR EACH ROW EXECUTE FUNCTION record_habit_activity_period();

INSERT INTO habit_activity_periods (habit_id, started_at, ended_at)
SELECT h.id, h.created_at AT TIME ZONE 'UTC',
       CASE WHEN NOT h.is_active THEN h.updated_at AT TIME ZONE 'UTC' END
FROM habits h
WHERE NOT EXISTS (SELECT 1 FROM habit_activity_periods p WHERE p.habit_id = h.id)
ON CONFLICT DO NOTHING;
