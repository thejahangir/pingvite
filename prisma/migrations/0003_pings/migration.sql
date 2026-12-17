-- CreateTable
CREATE TABLE "pings" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "host_name" TEXT NOT NULL,
    "event_ids" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ping_votes" (
    "id" TEXT NOT NULL,
    "ping_id" TEXT NOT NULL,
    "voter_key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "event_ids" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ping_votes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pings_slug_key" ON "pings"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "ping_votes_ping_id_voter_key_key" ON "ping_votes"("ping_id", "voter_key");

-- AddForeignKey
ALTER TABLE "ping_votes" ADD CONSTRAINT "ping_votes_ping_id_fkey" FOREIGN KEY ("ping_id") REFERENCES "pings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep both tables out of Supabase's public Data API (see 0002_enable_rls).
ALTER TABLE "pings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ping_votes" ENABLE ROW LEVEL SECURITY;
