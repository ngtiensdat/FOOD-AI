CREATE TABLE "pos_payments" (
    "code" INTEGER NOT NULL PRIMARY KEY,
    "requestId" TEXT NOT NULL UNIQUE,
    "activeTableId" INTEGER UNIQUE,
    "userId" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "link" JSONB,
    "status" TEXT NOT NULL DEFAULT 'CREATING',
    "orderId" INTEGER UNIQUE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nextCheck" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "pos_payments_status_nextCheck_idx" ON "pos_payments" ("status","nextCheck");
