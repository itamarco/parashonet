-- Activities are now three kids' games instead of talk / draw / game.
-- replace() changes only the original wording, so prompts an admin rewrote stay as they are.
UPDATE "prompt_settings"
SET "value" = replace("value",
	'- פעילויות: בדיוק שלוש — שיחה (talk), יצירה (draw) ומשחק (game). פשוטות לביצוע בבית ובלי ציוד מיוחד.',
	'- פעילויות: בדיוק שלושה משחקים לילדים שקשורים לסיפור. פשוטים לביצוע בבית ובלי ציוד מיוחד.'),
	"updated_at" = now()
WHERE "key" = 'system';
--> statement-breakpoint
UPDATE "prompt_settings"
SET "value" = replace("value", 'כתוב סיפור קצר לילדים ושלוש פעילויות.', 'כתוב סיפור קצר לילדים ושלושה משחקים.'),
	"updated_at" = now()
WHERE "key" = 'story';
