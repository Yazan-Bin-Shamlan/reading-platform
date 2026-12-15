-- Readers pick their reading interests; suggested books follow them.

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN "interests" TEXT[] DEFAULT ARRAY[]::TEXT[];
