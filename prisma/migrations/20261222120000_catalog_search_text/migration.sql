-- Arabic Collections Online's catalog is now kept in our database; its search
-- ignores hamza, ta marbuta, diacritics and Latin accents (lib/sources/search-text.ts).

-- AlterTable
ALTER TABLE "CatalogItem" ADD COLUMN "searchText" TEXT;
