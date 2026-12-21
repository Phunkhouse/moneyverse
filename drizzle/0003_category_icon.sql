ALTER TABLE `category` ADD `icon` text DEFAULT 'tag' NOT NULL;--> statement-breakpoint
-- Icons for existing rows (hand-added): income gets cash, common Czech names a fitting icon, the rest keep the tag.
UPDATE `category` SET `icon` = CASE
  WHEN `kind` = 'income' THEN 'cash'
  WHEN `name` LIKE '%potravin%' OR `name` LIKE '%jídlo%' OR `name` LIKE '%supermarket%' THEN 'cart'
  WHEN `name` LIKE '%restaurac%' OR `name` LIKE '%kavár%' OR `name` LIKE '%obědy%' THEN 'cup'
  WHEN `name` LIKE '%obleč%' OR `name` LIKE '%nákup%' OR `name` LIKE '%drogeri%' THEN 'bag'
  WHEN `name` LIKE '%bydlen%' OR `name` LIKE '%nájem%' OR `name` LIKE '%hypoték%' OR `name` LIKE '%domácnost%' THEN 'home'
  WHEN `name` LIKE '%energi%' OR `name` LIKE '%elektřin%' THEN 'bolt'
  WHEN `name` LIKE '%doprav%' OR `name` LIKE '%auto%' OR `name` LIKE '%benzín%' THEN 'train'
  WHEN `name` LIKE '%cestov%' OR `name` LIKE '%dovolen%' OR `name` LIKE '%cesty%' THEN 'globe'
  WHEN `name` LIKE '%zábav%' OR `name` LIKE '%kultur%' OR `name` LIKE '%kino%' THEN 'ticket'
  WHEN `name` LIKE '%zdrav%' OR `name` LIKE '%lékár%' OR `name` LIKE '%lékař%' THEN 'heart'
  WHEN `name` LIKE '%předplat%' OR `name` LIKE '%internet%' OR `name` LIKE '%telefon%' THEN 'repeat'
  WHEN `name` LIKE '%pojiš%' THEN 'shield'
  ELSE 'tag'
END;
