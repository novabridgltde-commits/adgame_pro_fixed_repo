-- Analytics: ContentPlayback, BoxDailyStats, PartnerDailyStats

CREATE TABLE IF NOT EXISTS "content_playbacks" (
  "id"           TEXT PRIMARY KEY,
  "boxId"        INTEGER NOT NULL REFERENCES "boxes"("id") ON DELETE CASCADE,
  "partnerId"    INTEGER,
  "contentUrl"   TEXT NOT NULL,
  "contentLabel" TEXT,
  "startedAt"    TIMESTAMP(3) NOT NULL,
  "endedAt"      TIMESTAMP(3),
  "duration"     INTEGER,
  "cityId"       INTEGER REFERENCES "cities"("id") ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS "content_playbacks_boxId_startedAt_idx"     ON "content_playbacks"("boxId", "startedAt");
CREATE INDEX IF NOT EXISTS "content_playbacks_partnerId_startedAt_idx" ON "content_playbacks"("partnerId", "startedAt");
CREATE INDEX IF NOT EXISTS "content_playbacks_cityId_startedAt_idx"    ON "content_playbacks"("cityId", "startedAt");

CREATE TABLE IF NOT EXISTS "box_daily_stats" (
  "id"          TEXT PRIMARY KEY,
  "boxId"       INTEGER NOT NULL REFERENCES "boxes"("id") ON DELETE CASCADE,
  "date"        TIMESTAMP(3) NOT NULL,
  "uptimeSec"   INTEGER NOT NULL DEFAULT 0,
  "playbackSec" INTEGER NOT NULL DEFAULT 0,
  "offlineSec"  INTEGER NOT NULL DEFAULT 0,
  "pingCount"   INTEGER NOT NULL DEFAULT 0,
  "fluxChanges" INTEGER NOT NULL DEFAULT 0,
  UNIQUE("boxId", "date")
);
CREATE INDEX IF NOT EXISTS "box_daily_stats_boxId_idx" ON "box_daily_stats"("boxId");
CREATE INDEX IF NOT EXISTS "box_daily_stats_date_idx"  ON "box_daily_stats"("date");

CREATE TABLE IF NOT EXISTS "partner_daily_stats" (
  "id"             TEXT PRIMARY KEY,
  "partnerId"      INTEGER NOT NULL,
  "date"           TIMESTAMP(3) NOT NULL,
  "totalDisplays"  INTEGER NOT NULL DEFAULT 0,
  "totalDuration"  INTEGER NOT NULL DEFAULT 0,
  "uniqueBoxes"    INTEGER NOT NULL DEFAULT 0,
  "uniqueCities"   INTEGER NOT NULL DEFAULT 0,
  UNIQUE("partnerId", "date")
);
CREATE INDEX IF NOT EXISTS "partner_daily_stats_partnerId_idx" ON "partner_daily_stats"("partnerId");
CREATE INDEX IF NOT EXISTS "partner_daily_stats_date_idx"      ON "partner_daily_stats"("date");
