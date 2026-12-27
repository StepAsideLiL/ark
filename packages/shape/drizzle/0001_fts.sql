CREATE VIRTUAL TABLE `notes_fts` USING fts5(
	`note_id` UNINDEXED,
	`title`,
	`body`,
	`field_text`,
	tokenize = 'unicode61'
);
