CREATE TABLE IF NOT EXISTS "showcase_configs" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "slides" JSONB NOT NULL DEFAULT '[]',
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "showcase_configs_pkey" PRIMARY KEY ("id")
);
