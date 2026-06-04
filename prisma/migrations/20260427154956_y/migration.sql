DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'OrganizerProfile'
      AND column_name = 'organizerBadges'
  ) THEN
    ALTER TABLE "OrganizerProfile" ALTER COLUMN "organizerBadges" DROP DEFAULT;
  END IF;
END $$;
