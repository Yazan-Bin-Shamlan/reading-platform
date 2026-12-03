-- People and places no longer come from Wikidata/Wikipedia (see
-- app/api/assist/entity): their lookup cache goes.

-- DropForeignKey
ALTER TABLE "EntityLookup" DROP CONSTRAINT "EntityLookup_entityId_fkey";

-- DropTable
DROP TABLE "Entity";

-- DropTable
DROP TABLE "EntityLookup";
