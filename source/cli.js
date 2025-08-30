#!/usr/bin/env node
import React from 'react';
import {render} from 'ink';
import meow from 'meow';
import App from './app.js';
import {executeLsDirect} from './commands/ls.js';
import {executeDiffDirect} from './commands/diff.js';
import {executeInitDirect} from './commands/init.js';

const cli = meow(
	`
		Usage
		  $ paul                        Interactive mode
		  $ paul ls                     Direct scan with copy & content
		  $ paul diff                   Git diff of current changes
		  $ paul diff <commit>          Show changes from specific commit
		  $ paul diff <commit> --since  Show all changes from commit to now
		  $ paul init                   Create .paulignore file

		Options (for paul diff of current changes):
		  --staged              Show only staged changes (default)
		  --unstaged            Show only unstaged changes
		  -a, --all             Show both staged and unstaged changes
		  --since               With commit: show all changes since then
		
		Options (general):
		  -o, --output <file>   Save to file (auto name if no file specified)
		  -y, --copy            Copy to clipboard (default: true)
		  --no-tree             Exclude project tree from output
		  --no-content          Structure only, no file contents

		Examples
		  $ paul
		  $ paul ls
		  $ paul ls -o                     # Save to auto-named file
		  $ paul ls -o report.md            # Save to specific file
		  $ paul diff                       # Current staged changes
		  $ paul diff --all                 # Current staged + unstaged
		  $ paul diff abc123                # Changes from commit abc123
		  $ paul diff abc123 --since        # All changes since abc123 to now
		  $ paul diff HEAD~3 --since -y     # Copy all changes from 3 commits ago
		  $ paul init
	`,
	{
		importMeta: import.meta,
		flags: {
			output: {
				type: 'string',
				shortFlag: 'o',
			},
			copy: {
				type: 'boolean',
				shortFlag: 'y',
				default: true,
			},
			tree: {
				type: 'boolean',
				default: true,
			},
			content: {
				type: 'boolean',
				default: true,
			},
			staged: {
				type: 'boolean',
				default: false,
			},
			unstaged: {
				type: 'boolean',
				default: false,
			},
			all: {
				type: 'boolean',
				shortFlag: 'a',
				default: false,
			},
			since: {
				type: 'boolean',
				default: false,
			},
		},
	},
);

const command = cli.input[0];

if (command === 'init') {
	executeInitDirect();
} else if (command === 'ls') {
	executeLsDirect(cli.flags);
} else if (command === 'diff') {
	const commitArg = cli.input[1];
	executeDiffDirect({...cli.flags, _: commitArg ? [commitArg] : []});
} else {
	render(<App />);
}
