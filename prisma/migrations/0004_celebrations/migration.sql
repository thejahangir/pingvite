-- CreateTable
CREATE TABLE "celebrations" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "manage_token_hash" TEXT NOT NULL,
    "occasion" TEXT NOT NULL,
    "design" JSONB NOT NULL,
    "kicker" TEXT NOT NULL DEFAULT '',
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL DEFAULT '',
    "host_name" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3),
    "time_zone" TEXT NOT NULL,
    "is_online" BOOLEAN NOT NULL DEFAULT false,
    "venue" TEXT NOT NULL DEFAULT '',
    "map_url" TEXT,
    "online_url" TEXT,
    "dress_code" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "rsvp_by" TIMESTAMP(3),
    "plus_ones" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "celebrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "celebration_rsvps" (
    "id" TEXT NOT NULL,
    "celebration_id" TEXT NOT NULL,
    "guest_key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "response" TEXT NOT NULL,
    "guests" INTEGER NOT NULL DEFAULT 1,
    "note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "celebration_rsvps_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "celebrations_slug_key" ON "celebrations"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "celebration_rsvps_celebration_id_guest_key_key" ON "celebration_rsvps"("celebration_id", "guest_key");

-- AddForeignKey
ALTER TABLE "celebration_rsvps" ADD CONSTRAINT "celebration_rsvps_celebration_id_fkey" FOREIGN KEY ("celebration_id") REFERENCES "celebrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;



-- Keep both tables out of Supabase's public Data API (see 0002_enable_rls).
ALTER TABLE "celebrations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "celebration_rsvps" ENABLE ROW LEVEL SECURITY;
