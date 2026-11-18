-- Check constraints and partial unique indexes from Technical Specification

ALTER TABLE "projects"
  ADD CONSTRAINT "projects_goal_amount_check"
  CHECK ("goal_amount" >= 1000 AND "goal_amount" <= 100000000);

ALTER TABLE "pledges"
  ADD CONSTRAINT "pledges_amount_check"
  CHECK ("amount" >= 50 AND "amount" <= 10000000);

ALTER TABLE "pledges"
  ADD CONSTRAINT "pledges_participant_check"
  CHECK ("user_id" IS NOT NULL OR "guest_email" IS NOT NULL);

ALTER TABLE "reward_items"
  ADD CONSTRAINT "reward_items_price_check"
  CHECK ("price" > 0);

ALTER TABLE "reward_items"
  ADD CONSTRAINT "reward_items_quantity_limit_check"
  CHECK ("quantity_limit" IS NULL OR "quantity_limit" >= 1);

ALTER TABLE "reward_orders"
  ADD CONSTRAINT "reward_orders_quantity_check"
  CHECK ("quantity" > 0);

ALTER TABLE "reward_orders"
  ADD CONSTRAINT "reward_orders_total_amount_check"
  CHECK ("total_amount" = "unit_price" * "quantity");

ALTER TABLE "user_follows"
  ADD CONSTRAINT "user_follows_no_self_follow"
  CHECK ("follower_id" <> "followed_id");

CREATE UNIQUE INDEX "blog_posts_one_pinned_per_project"
  ON "blog_posts" ("project_id")
  WHERE "is_pinned" = true;

ALTER TABLE "reports"
  ADD CONSTRAINT "reports_single_target_check"
  CHECK (
    (CASE WHEN "project_id" IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN "reported_user_id" IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN "comment_id" IS NOT NULL THEN 1 ELSE 0 END) = 1
  );

CREATE UNIQUE INDEX "reports_active_project_unique"
  ON "reports" ("reporter_id", "project_id")
  WHERE "project_id" IS NOT NULL AND "status" IN ('new', 'in_review');

CREATE UNIQUE INDEX "reports_active_user_unique"
  ON "reports" ("reporter_id", "reported_user_id")
  WHERE "reported_user_id" IS NOT NULL AND "status" IN ('new', 'in_review');

CREATE UNIQUE INDEX "reports_active_comment_unique"
  ON "reports" ("reporter_id", "comment_id")
  WHERE "comment_id" IS NOT NULL AND "status" IN ('new', 'in_review');
