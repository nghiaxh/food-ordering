-- Migration: mot khach chi duoc danh gia mot mon; loc ban ghi trung co san truoc khi dat unique.
DELETE FROM reviews a USING reviews b
WHERE a.id > b.id AND a.user_id = b.user_id AND a.food_id = b.food_id;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "reviews_user_id_food_id_key" ON "reviews" USING btree ("user_id","food_id");
