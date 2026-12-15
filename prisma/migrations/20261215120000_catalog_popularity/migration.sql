-- Gutenberg's catalog is now kept in our database (Gutendex was unreliable);
-- popularity orders its search results and shelves.

-- AlterTable
ALTER TABLE "CatalogItem" ADD COLUMN "popularity" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "CatalogItem_source_popularity_idx" ON "CatalogItem"("source", "popularity");
