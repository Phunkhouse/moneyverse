ALTER TABLE `money_account` ADD `icon` text DEFAULT 'wallet' NOT NULL;--> statement-breakpoint
ALTER TABLE `money_account` ADD `color` text DEFAULT 'ochre' NOT NULL;--> statement-breakpoint
-- The look existing accounts had by their type (hand-added), as defaultAccountLook in types.ts.
UPDATE `money_account` SET
  `icon` = CASE
    WHEN `type` = 'checking' AND `currency` = 'EUR' THEN 'euro'
    WHEN `type` = 'credit_card' THEN 'card'
    WHEN `type` = 'savings' THEN 'piggy'
    WHEN `type` = 'brokerage' THEN 'trend'
    WHEN `type` = 'crypto' THEN 'coin'
    WHEN `type` = 'managed_fund' THEN 'pie'
    WHEN `type` = 'retirement' THEN 'umbrella'
    ELSE 'wallet'
  END,
  `color` = CASE
    WHEN `type` = 'checking' AND `currency` = 'EUR' THEN 'plum'
    WHEN `type` = 'credit_card' THEN 'terra'
    WHEN `type` IN ('savings', 'managed_fund') THEN 'sage'
    WHEN `type` = 'brokerage' THEN 'slate'
    WHEN `type` = 'retirement' THEN 'plum'
    ELSE 'ochre'
  END;
