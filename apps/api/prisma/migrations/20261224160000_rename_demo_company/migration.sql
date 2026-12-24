-- The demo company carries the product name. A company renamed in Settings is left alone.
UPDATE "tenants" SET "name" = 'Talentrix', "updatedAt" = CURRENT_TIMESTAMP WHERE "slug" = 'acme' AND "name" = 'Acme Corp';
